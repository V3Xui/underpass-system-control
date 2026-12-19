<script setup>
import { computed } from 'vue'
import { useUnderpassStore } from '../stores/underpassStore'
import { THRESHOLDS } from '../utils/predictor'

const store = useUnderpassStore()
const summary = computed(() => store.analyticsSummary)
const pred = computed(() => store.predictions)

const SVG_W = 600
const SVG_H = 190
const PAD = { left: 42, right: 20, top: 16, bottom: 26 }
const FORECAST_PX = 64

function buildChart(samples, valueFn, minBound, maxBound, forecastValue) {
  const innerW = SVG_W - PAD.left - PAD.right - FORECAST_PX
  const innerH = SVG_H - PAD.top - PAD.bottom
  const vals = samples.map(valueFn)
  if (forecastValue !== null && forecastValue >= 0) vals.push(forecastValue)

  const lo = Math.min(minBound, ...(vals.length ? vals : [minBound]))
  const hi = Math.max(maxBound, ...(vals.length ? vals : [maxBound]))
  const range = Math.max(hi - lo, 1)

  const yPos = (v) => PAD.top + innerH - ((v - lo) / range) * innerH
  const xPos = (i) =>
    samples.length <= 1
      ? PAD.left + innerW / 2
      : PAD.left + (i / (samples.length - 1)) * innerW

  const pts = samples.map((s, i) => ({ x: xPos(i), y: yPos(valueFn(s)) }))
  const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const lastPt = pts[pts.length - 1] || null
  const forecastPt =
    lastPt && forecastValue !== null && forecastValue >= 0
      ? { x: PAD.left + innerW + FORECAST_PX, y: yPos(forecastValue) }
      : null

  return { lo, hi, yPos, pts, polyline, lastPt, forecastPt, nowX: PAD.left + innerW }
}

const distSamples = computed(() => store.history.slice(-30).filter((s) => s.distanceCm >= 0))
const distChart = computed(() =>
  buildChart(
    distSamples.value,
    (s) => s.distanceCm,
    6,
    15,
    pred.value.ready ? pred.value.predictedDist60s : null,
  ),
)

const ldrSamples = computed(() => store.history.slice(-30))
const ldrChart = computed(() =>
  buildChart(
    ldrSamples.value,
    (s) => s.ldrValue,
    0,
    4095,
    pred.value.ready ? pred.value.predictedLdr60s : null,
  ),
)

const recentRows = computed(() => store.history.slice(-10).reverse())

const iconByCategory = {
  Sensors: '',
  LEDs: '',
  Servos: '',
}

function borderClass(sev) {
  if (sev === 'danger') return 'border-danger'
  if (sev === 'warning') return 'border-warning'
  if (sev === 'info') return 'border-primary'
  if (sev === 'secondary') return 'border-secondary'
  return 'border-success'
}

function badgeClass(sev) {
  if (sev === 'danger') return 'text-bg-danger'
  if (sev === 'warning') return 'text-bg-warning'
  if (sev === 'info') return 'text-bg-primary'
  if (sev === 'secondary') return 'text-bg-secondary'
  return 'text-bg-success'
}

function btnClass(sev) {
  if (sev === 'danger') return 'btn-danger'
  if (sev === 'warning') return 'btn-warning'
  return 'btn-primary'
}

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour12: false })
}

function exportCsv() {
  const header = 'timestamp,distanceCm,waterLevel,gatesClosed,ldrValue,lightsOn,manualWaterDemo\n'
  const lines = store.history.map((r) =>
    [
      new Date(r.ts).toISOString(),
      r.distanceCm,
      r.waterLevel,
      r.gatesClosed,
      r.ldrValue,
      r.lightsOn,
      r.manualWaterDemo,
    ].join(','),
  )
  const blob = new Blob([header + lines.join('\n')], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'underpass-analytics.csv'
  a.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="d-flex flex-column gap-4">
    <!-- Demo Warning -->
    <div v-if="store.telemetry.manualWaterDemo > 0" class="alert alert-warning mb-0">
      <i class="bi bi-exclamation-triangle-fill me-2"></i>
      <strong>Demo Mode Active (Level {{ store.telemetry.manualWaterDemo }}):</strong>
      Predictions reflect physical sensor readings; auto-apply is paused until Water Mode returns to
      <strong>Auto Sensor</strong>.
    </div>

    <!-- Summary KPI Row -->
    <div class="row g-3">
      <div class="col-6 col-md-3">
        <div class="card shadow-sm h-100">
          <div class="card-body">
            <small class="text-muted d-block">Avg Distance (Min–Max)</small>
            <div class="fs-4 fw-bold">
              {{ summary.avgDist !== null ? `${summary.avgDist} cm` : '--' }}
            </div>
            <small class="text-muted">
              {{
                summary.minDist !== null ? `${summary.minDist} – ${summary.maxDist} cm` : 'No pings'
              }}
            </small>
          </div>
        </div>
      </div>

      <div class="col-6 col-md-3">
        <div class="card shadow-sm h-100">
          <div class="card-body">
            <small class="text-muted d-block">Water Trend (60s Forecast)</small>
            <div
              class="fs-4 fw-bold"
              :class="pred.waterRatePerMin > 0.3 ? 'text-danger' : 'text-success'"
            >
              {{ pred.ready ? `${pred.waterRatePerMin >= 0 ? '+' : ''}${pred.waterRatePerMin.toFixed(1)} cm/m` : '--' }}
            </div>
            <small class="text-muted">
              {{
                pred.ready && pred.predictedDist60s >= 0
                  ? `Proj: ${pred.predictedDist60s} cm (Lvl ${pred.predictedLevel60s})`
                  : 'Collecting...'
              }}
            </small>
          </div>
        </div>
      </div>

      <div class="col-6 col-md-3">
        <div class="card shadow-sm h-100">
          <div class="card-body">
            <small class="text-muted d-block">Avg Ambient Light (LDR)</small>
            <div class="fs-4 fw-bold">{{ summary.avgLdr }}</div>
            <small class="text-muted">
              {{
                pred.ready
                  ? `Proj 60s: ${pred.predictedLdr60s} (${pred.ldrRatePerMin >= 0 ? '+' : ''}${pred.ldrRatePerMin.toFixed(0)}/m)`
                  : 'Collecting...'
              }}
            </small>
          </div>
        </div>
      </div>

      <div class="col-6 col-md-3">
        <div class="card shadow-sm h-100">
          <div class="card-body">
            <small class="text-muted d-block">Actuator Duty ({{ summary.total }} pts)</small>
            <div class="fs-5 fw-bold">Gates Closed: {{ summary.gateClosedPct }}%</div>
            <small class="text-muted">Lights ON: {{ summary.lightsOnPct }}%</small>
          </div>
        </div>
      </div>
    </div>

    <!-- Prediction & Control Recommendations -->
    <div class="card shadow-sm">
      <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span class="fw-bold">
          Predictive Control Recommendations (Linear Regression, +60s Horizon)
        </span>

        <div class="form-check form-switch mb-0">
          <input
            id="autoAssistSwitch"
            v-model="store.autoAssistEnabled"
            class="form-check-input"
            type="checkbox"
            role="switch"
          />
          <label class="form-check-label small fw-semibold" for="autoAssistSwitch">
            Auto-Apply Predictions (10s cooldown)
          </label>
        </div>
      </div>

      <div class="card-body">
        <div class="row g-3">
          <div v-for="rec in pred.recommendations" :key="rec.category" class="col-md-4">
            <div class="card h-100 border-2" :class="borderClass(rec.severity)">
              <div class="card-body d-flex flex-column justify-content-between gap-2">
                <div>
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <span class="fw-bold">
                      <i class="bi me-1" :class="iconByCategory[rec.category]"></i>
                      {{ rec.category }}
                    </span>
                    <span class="badge" :class="badgeClass(rec.severity)">
                      {{ rec.severity.toUpperCase() }}
                    </span>
                  </div>
                  <h6 class="fw-bold mb-1">{{ rec.title }}</h6>
                  <p class="small text-muted mb-0">{{ rec.reason }}</p>
                </div>

                <button
                  v-if="rec.command"
                  type="button"
                  class="btn btn-sm w-100 mt-2"
                  :class="btnClass(rec.severity)"
                  @click="store.updateControl(rec.command)"
                >
                  <i class="bi bi-check-circle me-1"></i>{{ rec.actionLabel }}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Trend Charts Row -->
    <div class="row g-3">
      <!-- Ultrasonic Distance Chart -->
      <div class="col-lg-6">
        <div class="card shadow-sm h-100">
          <div class="card-header fw-bold d-flex justify-content-between align-items-center">
            <span>Ultrasonic Distance Trend (cm)</span>
            <span class="small text-muted">Fit R² = {{ pred.distR2.toFixed(2) }}</span>
          </div>
          <div class="card-body">
            <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="w-100" style="max-height: 210px">
              <!-- Threshold Lines -->
              <line
                :x1="PAD.left"
                :x2="SVG_W - PAD.right"
                :y1="distChart.yPos(THRESHOLDS.LEVEL_1_CM)"
                :y2="distChart.yPos(THRESHOLDS.LEVEL_1_CM)"
                stroke="#198754"
                stroke-dasharray="4 4"
                stroke-width="1"
              />
              <line
                :x1="PAD.left"
                :x2="SVG_W - PAD.right"
                :y1="distChart.yPos(THRESHOLDS.LEVEL_2_CM)"
                :y2="distChart.yPos(THRESHOLDS.LEVEL_2_CM)"
                stroke="#ffc107"
                stroke-dasharray="4 4"
                stroke-width="1"
              />
              <line
                :x1="PAD.left"
                :x2="SVG_W - PAD.right"
                :y1="distChart.yPos(THRESHOLDS.LEVEL_3_CM)"
                :y2="distChart.yPos(THRESHOLDS.LEVEL_3_CM)"
                stroke="#dc3545"
                stroke-dasharray="4 4"
                stroke-width="1.5"
              />
              <text
                :x="PAD.left - 6"
                :y="distChart.yPos(THRESHOLDS.LEVEL_3_CM) + 4"
                text-anchor="end"
                font-size="10"
                fill="#dc3545"
              >9cm</text>
              <text
                :x="PAD.left - 6"
                :y="distChart.yPos(distChart.hi) + 4"
                text-anchor="end"
                font-size="10"
                fill="#6c757d"
              >{{ distChart.hi.toFixed(0) }}</text>
              <text
                :x="PAD.left - 6"
                :y="distChart.yPos(distChart.lo) + 4"
                text-anchor="end"
                font-size="10"
                fill="#6c757d"
              >{{ distChart.lo.toFixed(0) }}</text>

              <!-- Now divider -->
              <line
                :x1="distChart.nowX"
                :x2="distChart.nowX"
                :y1="PAD.top"
                :y2="SVG_H - PAD.bottom"
                stroke="#adb5bd"
                stroke-dasharray="2 3"
              />
              <text :x="distChart.nowX" :y="SVG_H - 8" text-anchor="middle" font-size="10" fill="#6c757d">Now</text>
              <text :x="SVG_W - PAD.right" :y="SVG_H - 8" text-anchor="end" font-size="10" fill="#0d6efd">+60s</text>

              <!-- History & Forecast -->
              <polyline
                v-if="distChart.pts.length > 1"
                :points="distChart.polyline"
                fill="none"
                stroke="#0d6efd"
                stroke-width="2.5"
              />
              <circle
                v-if="distChart.lastPt"
                :cx="distChart.lastPt.x"
                :cy="distChart.lastPt.y"
                r="4"
                fill="#0d6efd"
              />
              <line
                v-if="distChart.lastPt && distChart.forecastPt"
                :x1="distChart.lastPt.x"
                :y1="distChart.lastPt.y"
                :x2="distChart.forecastPt.x"
                :y2="distChart.forecastPt.y"
                stroke="#0d6efd"
                stroke-width="2"
                stroke-dasharray="5 4"
              />
              <circle
                v-if="distChart.forecastPt"
                :cx="distChart.forecastPt.x"
                :cy="distChart.forecastPt.y"
                r="4"
                fill="#fff"
                stroke="#0d6efd"
                stroke-width="2"
              />
            </svg>
            <small class="text-muted">
              Lower distance = higher water level. Dashed red line = 9 cm critical flood gate trigger.
            </small>
          </div>
        </div>
      </div>

      <!-- LDR Ambient Light Chart -->
      <div class="col-lg-6">
        <div class="card shadow-sm h-100">
          <div class="card-header fw-bold d-flex justify-content-between align-items-center">
            <span>LDR Light Trend (0–4095)</span>
            <span class="small text-muted">Fit R² = {{ pred.ldrR2.toFixed(2) }}</span>
          </div>
          <div class="card-body">
            <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="w-100" style="max-height: 210px">
              <line
                :x1="PAD.left"
                :x2="SVG_W - PAD.right"
                :y1="ldrChart.yPos(THRESHOLDS.LDR_DARK)"
                :y2="ldrChart.yPos(THRESHOLDS.LDR_DARK)"
                stroke="#fd7e14"
                stroke-dasharray="4 4"
                stroke-width="1.5"
              />
              <text
                :x="PAD.left - 6"
                :y="ldrChart.yPos(THRESHOLDS.LDR_DARK) + 4"
                text-anchor="end"
                font-size="10"
                fill="#fd7e14"
              >1500</text>
              <text
                :x="PAD.left - 6"
                :y="ldrChart.yPos(ldrChart.hi) + 4"
                text-anchor="end"
                font-size="10"
                fill="#6c757d"
              >4095</text>
              <text
                :x="PAD.left - 6"
                :y="ldrChart.yPos(ldrChart.lo) + 4"
                text-anchor="end"
                font-size="10"
                fill="#6c757d"
              >0</text>

              <line
                :x1="ldrChart.nowX"
                :x2="ldrChart.nowX"
                :y1="PAD.top"
                :y2="SVG_H - PAD.bottom"
                stroke="#adb5bd"
                stroke-dasharray="2 3"
              />
              <text :x="ldrChart.nowX" :y="SVG_H - 8" text-anchor="middle" font-size="10" fill="#6c757d">Now</text>
              <text :x="SVG_W - PAD.right" :y="SVG_H - 8" text-anchor="end" font-size="10" fill="#fd7e14">+60s</text>

              <polyline
                v-if="ldrChart.pts.length > 1"
                :points="ldrChart.polyline"
                fill="none"
                stroke="#fd7e14"
                stroke-width="2.5"
              />
              <circle
                v-if="ldrChart.lastPt"
                :cx="ldrChart.lastPt.x"
                :cy="ldrChart.lastPt.y"
                r="4"
                fill="#fd7e14"
              />
              <line
                v-if="ldrChart.lastPt && ldrChart.forecastPt"
                :x1="ldrChart.lastPt.x"
                :y1="ldrChart.lastPt.y"
                :x2="ldrChart.forecastPt.x"
                :y2="ldrChart.forecastPt.y"
                stroke="#fd7e14"
                stroke-width="2"
                stroke-dasharray="5 4"
              />
              <circle
                v-if="ldrChart.forecastPt"
                :cx="ldrChart.forecastPt.x"
                :cy="ldrChart.forecastPt.y"
                r="4"
                fill="#fff"
                stroke="#fd7e14"
                stroke-width="2"
              />
            </svg>
            <small class="text-muted">
              Values below 1500 trigger interior tunnel lights (GPIO 22 & 23).
            </small>
          </div>
        </div>
      </div>
    </div>

    <!-- Recent Readings Log -->
    <div class="card shadow-sm">
      <div class="card-header d-flex flex-wrap justify-content-between align-items-center gap-2">
        <span class="fw-bold"><i class="bi bi-clock-history me-2"></i>Recent Telemetry Log</span>
        <div class="d-flex gap-2">
          <button
            class="btn btn-sm btn-outline-primary"
            :disabled="store.history.length === 0"
            @click="exportCsv"
          >
            <i class="bi bi-download me-1"></i>Export CSV
          </button>
          <button
            class="btn btn-sm btn-outline-danger"
            :disabled="store.history.length === 0"
            @click="store.clearHistory()"
          >
            <i class="bi bi-trash me-1"></i>Clear
          </button>
        </div>
      </div>
      <div class="table-responsive">
        <table class="table table-sm table-hover align-middle mb-0">
          <thead class="table-light">
            <tr>
              <th>Time</th>
              <th>Distance</th>
              <th>Water Lvl</th>
              <th>Gates</th>
              <th>LDR</th>
              <th>Lights</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="(row, i) in recentRows" :key="`${row.ts}-${i}`">
              <td>{{ formatTime(row.ts) }}</td>
              <td>{{ row.distanceCm >= 0 ? `${row.distanceCm} cm` : 'Out of range' }}</td>
              <td>Level {{ row.waterLevel }}</td>
              <td>
                <span class="badge" :class="row.gatesClosed ? 'text-bg-danger' : 'text-bg-success'">
                  {{ row.gatesClosed ? 'Closed' : 'Open' }}
                </span>
              </td>
              <td>{{ row.ldrValue }}</td>
              <td>
                <span class="badge" :class="row.lightsOn ? 'text-bg-warning' : 'text-bg-secondary'">
                  {{ row.lightsOn ? 'ON' : 'OFF' }}
                </span>
              </td>
            </tr>
            <tr v-if="recentRows.length === 0">
              <td colspan="6" class="text-center text-muted py-3">
                Waiting for telemetry samples to populate analytics...
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>