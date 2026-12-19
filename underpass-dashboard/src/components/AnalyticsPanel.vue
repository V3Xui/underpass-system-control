<script setup>
import { computed } from 'vue'
import { useUnderpassStore } from '../stores/underpassStore'
import { PIN_LABELS, SEVERITY_STYLES, THRESHOLDS } from '../config/underPassConfig'
import TrendChart from './TrendChart.vue'

const store = useUnderpassStore()
const summary = computed(() => store.analyticsSummary)
const pred = computed(() => store.predictions)

const distSamples = computed(() => store.history.slice(-30).filter((s) => s.distanceCm >= 0))
const distValues = computed(() =>
  store.history
    .slice(-30)
    .filter((s) => s.distanceCm >= 0)
    .map((s) => s.distanceCm),
)
const distThresholds = [
  { value: THRESHOLDS.LEVEL_1_CM, color: '#198754' },
  { value: THRESHOLDS.LEVEL_2_CM, color: '#ffc107' },
  {
    value: THRESHOLDS.LEVEL_3_CM,
    label: `${THRESHOLDS.LEVEL_3_CM}cm`,
    color: '#dc3545',
    width: 1.5,
  },
]

const ldrSamples = computed(() => store.history.slice(-30))
const ldrValues = computed(() => store.history.slice(-30).map((s) => s.ldrValue))
const ldrThresholds = [
  { value: THRESHOLDS.LDR_DARK, label: String(THRESHOLDS.LDR_DARK), color: '#fd7e14', width: 1.5 },
]

const styleFor = (sev) => SEVERITY_STYLES[sev] || SEVERITY_STYLES.success

const recentRows = computed(() => store.history.slice(-10).reverse())

const iconByCategory = {
  Sensors: '',
  LEDs: '',
  Servos: '',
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
              {{
                pred.ready
                  ? `${pred.waterRatePerMin >= 0 ? '+' : ''}${pred.waterRatePerMin.toFixed(1)} cm/m`
                  : '--'
              }}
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
            <div class="card h-100 border-2" :class="styleFor(rec.severity).border">
              <div class="card-body d-flex flex-column justify-content-between gap-2">
                <div>
                  <div class="d-flex justify-content-between align-items-center mb-2">
                    <span class="fw-bold">
                      <i class="bi me-1" :class="iconByCategory[rec.category]"></i>
                      {{ rec.category }}
                    </span>
                    <span class="badge" :class="styleFor(rec.severity).badge">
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
                  :class="styleFor(rec.severity).btn"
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
      <div class="col-lg-6">
        <TrendChart
          title="Ultrasonic Distance Trend (cm)"
          icon-class="bi-water text-primary"
          :r2="pred.distR2"
          :values="distValues"
          color="#0d6efd"
          :min-bound="6"
          :max-bound="15"
          :forecast-value="pred.ready ? pred.predictedDist60s : null"
          :thresholds="distThresholds"
          :caption="`Lower distance = higher water level. Dashed red line = ${THRESHOLDS.LEVEL_3_CM} cm critical flood gate trigger.`"
        />
      </div>
      <div class="col-lg-6">
        <TrendChart
          title="LDR Light Trend (0–4095)"
          icon-class="bi-brightness-alt-high text-warning"
          :r2="pred.ldrR2"
          :values="ldrValues"
          color="#fd7e14"
          :min-bound="0"
          :max-bound="4095"
          :forecast-value="pred.ready ? pred.predictedLdr60s : null"
          :thresholds="ldrThresholds"
          :caption="`Values below ${THRESHOLDS.LDR_DARK} trigger interior tunnel lights (${PIN_LABELS.LIGHTS}).`"
        />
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
