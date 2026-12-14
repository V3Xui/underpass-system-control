import { defineStore } from 'pinia'
import { underpassApi } from '../services/api'

export const useUnderpassStore = defineStore('underpass', {
  // STATE: Shared reactive telemetry & status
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
    loading: false,
    error: '',
  }),

  // GETTERS: Computed UI labels & Bootstrap colors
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
  },

  // ACTIONS: Talk to Express API first, then update state
  actions: {
    async fetchTelemetry() {
      this.loading = true
      try {
        const res = await underpassApi.getTelemetry()
        this.deviceStatus = res.status || 'offline'
        if (res.data) {
          this.telemetry = res.data
          this.error = ''
        } else {
          this.error = 'Waiting for ESP32 telemetry packet...'
        }
      } catch (err) {
        this.error = 'Cannot reach Underpass API: ' + err.message
      } finally {
        this.loading = false
      }
    },

    async updateControl(commandPayload) {
      try {
        await underpassApi.sendCommand(commandPayload)
        // Optimistically update local UI immediately while ESP32 applies command
        Object.assign(this.telemetry, commandPayload)
        setTimeout(() => this.fetchTelemetry(), 600)
      } catch (err) {
        this.error = 'Command failed: ' + err.message
      }
    },
  },
})