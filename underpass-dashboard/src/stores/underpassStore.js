import { defineStore } from 'pinia'
import { underpassApi } from '../services/api'
import { computePredictions } from '../utils/predictor'

const STORAGE_KEY = 'underpass_history_v1'
const MAX_HISTORY = 60 // ~2 minutes at 2s polling (raise if you want longer logs)

function loadHistory() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : []
  } catch {
    return []
  }
}

function saveHistory(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list))
  } catch {
    // Ignore storage quota errors
  }
}

export const useUnderpassStore = defineStore('underpass', {
  state: () => ({
    deviceStatus: 'unknown',
    telemetry: {
      distanceCm: -1,
      waterLevel: 0,
      gatesClosed: false,
      manualGateClosed: false,
      ldrValue: 0,
      lightsOn: false,
      manualLightsOn: false,
      manualWaterDemo: 0,
      updatedAt: null,
    },
    history: loadHistory(),
    autoAssistEnabled: false,
    lastAutoCommandAt: 0,
    loading: false,
    error: '',
  }),

  getters: {
    isOnline: (state) => state.deviceStatus === 'online',

    waterLevelInfo: (state) => {
      const levels = [
        { label: 'LEVEL 0 - DRY (>= 12 cm)', badge: 'text-bg-primary' },
        { label: 'LEVEL 1 - LOW WATER (11 cm)', badge: 'text-bg-success' },
        { label: 'LEVEL 2 - PASS WITH CAUTION (10 cm)', badge: 'text-bg-warning' },
        { label: 'LEVEL 3 - CRITICAL FLOOD (<= 9 cm)', badge: 'text-bg-danger' },
      ]
      return levels[state.telemetry.waterLevel] || levels[0]
    },

    formattedDistance: (state) =>
      state.telemetry.distanceCm >= 0 ? `${state.telemetry.distanceCm} cm` : 'Out of range',

    analyticsSummary: (state) => {
      const total = state.history.length
      if (total === 0) {
        return {
          total: 0,
          avgDist: null,
          minDist: null,
          maxDist: null,
          avgLdr: 0,
          gateClosedPct: 0,
          lightsOnPct: 0,
        }
      }
      const validDists = state.history.filter((s) => s.distanceCm >= 0).map((s) => s.distanceCm)
      const avgDist =
        validDists.length > 0
          ? (validDists.reduce((a, b) => a + b, 0) / validDists.length).toFixed(1)
          : null
      const minDist = validDists.length > 0 ? Math.min(...validDists) : null
      const maxDist = validDists.length > 0 ? Math.max(...validDists) : null
      const avgLdr = Math.round(state.history.reduce((a, b) => a + b.ldrValue, 0) / total)
      const gateClosedPct = Math.round(
        (state.history.filter((s) => s.gatesClosed).length / total) * 100,
      )
      const lightsOnPct = Math.round(
        (state.history.filter((s) => s.lightsOn).length / total) * 100,
      )
      return { total, avgDist, minDist, maxDist, avgLdr, gateClosedPct, lightsOnPct }
    },

    predictions: (state) => computePredictions(state.history, state.telemetry),
  },

  actions: {
    recordSample(data) {
      const last = this.history[this.history.length - 1]
      // Skip duplicate cached reads when local MQTT timestamp hasn't changed
      if (last && data.updatedAt && last.updatedAt === data.updatedAt) {
        return false
      }
      const parsedTs = data.updatedAt ? Date.parse(data.updatedAt) : Date.now()
      this.history.push({
        ts: Number.isNaN(parsedTs) ? Date.now() : parsedTs,
        updatedAt: data.updatedAt || null,
        distanceCm: Number(data.distanceCm ?? -1),
        waterLevel: Number(data.waterLevel ?? 0),
        gatesClosed: Boolean(data.gatesClosed),
        manualGateClosed: Boolean(data.manualGateClosed),
        ldrValue: Number(data.ldrValue ?? 0),
        lightsOn: Boolean(data.lightsOn),
        manualLightsOn: Boolean(data.manualLightsOn),
        manualWaterDemo: Number(data.manualWaterDemo ?? 0),
      })
      if (this.history.length > MAX_HISTORY) {
        this.history.splice(0, this.history.length - MAX_HISTORY)
      }
      saveHistory(this.history)
      return true
    },

    clearHistory() {
      this.history = []
      saveHistory([])
    },

    async fetchTelemetry() {
      this.loading = true
      try {
        const res = await underpassApi.getTelemetry()
        this.deviceStatus = res.status || 'offline'
        if (res.data) {
          this.telemetry = res.data
          this.error = ''
          const added = this.recordSample(res.data)
          if (added && this.autoAssistEnabled && res.data.manualWaterDemo === 0) {
            await this.runAutoAssist()
          }
        } else {
          this.error = 'Waiting for ESP32 telemetry packet...'
        }
      } catch (err) {
        this.error = 'Cannot reach Underpass API: ' + err.message
      } finally {
        this.loading = false
      }
    },

    async runAutoAssist() {
      const now = Date.now()
      if (now - this.lastAutoCommandAt < 10000) return // 10s cooldown prevents MQTT spam
      const nextAction = this.predictions.recommendations.find((r) => r.autoApply && r.command)
      if (!nextAction) return
      this.lastAutoCommandAt = now
      await this.updateControl(nextAction.command)
    },

    async updateControl(commandPayload) {
      try {
        await underpassApi.sendCommand(commandPayload)
        Object.assign(this.telemetry, commandPayload)
        setTimeout(() => this.fetchTelemetry(), 600)
      } catch (err) {
        this.error = 'Command failed: ' + err.message
      }
    },
  },
})