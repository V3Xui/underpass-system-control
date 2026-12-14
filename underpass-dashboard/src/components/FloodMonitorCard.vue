<script setup>
import { useUnderpassStore } from '../stores/underpassStore'
const store = useUnderpassStore()

const modes = [
  { value: 0, label: 'Auto Sensor' },
  { value: 1, label: 'Lvl 1 (Low)' },
  { value: 2, label: 'Lvl 2 (Med)' },
  { value: 3, label: 'Lvl 3 (Flood)' },
]
</script>

<template>
  <div class="card h-100 shadow-sm">
    <div class="card-header fw-bold d-flex justify-content-between align-items-center">
      <span><i class="bi bi-water me-2 text-primary"></i>Flood & Water Level Monitor</span>
      <span class="badge" :class="store.waterLevelInfo.badge">
        {{ store.waterLevelInfo.label }}
      </span>
    </div>

    <div class="card-body d-flex flex-column justify-content-between gap-3">
      <div class="row text-center g-2">
        <div class="col-6">
          <div class="p-3 bg-light rounded border">
            <small class="text-muted d-block">Ultrasonic Distance</small>
            <span class="fs-3 fw-bold">{{ store.formattedDistance }}</span>
          </div>
        </div>
        <div class="col-6">
          <div class="p-3 bg-light rounded border">
            <small class="text-muted d-block">Active Mode</small>
            <span class="fs-5 fw-bold">
              {{ store.telemetry.manualWaterDemo === 0 ? 'AUTO SENSOR' : `DEMO LVL ${store.telemetry.manualWaterDemo}` }}
            </span>
          </div>
        </div>
      </div>

      <!-- Side A & Side B Beacons -->
      <div class="row g-2">
        <div class="col-6" v-for="side in ['Side A (GPIO 21/17/16)', 'Side B (GPIO 13/14/27)']" :key="side">
          <div class="p-2 border rounded text-center">
            <small class="text-muted d-block mb-2">{{ side }}</small>
            <div class="d-flex justify-content-center gap-2">
              <span
                class="badge rounded-pill"
                :class="store.telemetry.waterLevel >= 1 ? 'text-bg-success' : 'text-bg-secondary opacity-25'"
              >LOW</span>
              <span
                class="badge rounded-pill"
                :class="store.telemetry.waterLevel >= 2 ? 'text-bg-warning' : 'text-bg-secondary opacity-25'"
              >MED</span>
              <span
                class="badge rounded-pill"
                :class="store.telemetry.waterLevel >= 3 ? 'text-bg-danger' : 'text-bg-secondary opacity-25'"
              >HIGH</span>
            </div>
          </div>
        </div>
      </div>

      <!-- Water Demo Mode Buttons -->
      <div>
        <label class="form-label small text-muted fw-semibold">Water Level Override / Demo</label>
        <div class="btn-group w-100" role="group">
          <button
            v-for="m in modes"
            :key="m.value"
            type="button"
            class="btn btn-sm"
            :class="store.telemetry.manualWaterDemo === m.value ? 'btn-primary' : 'btn-outline-primary'"
            @click="store.updateControl({ manualWaterDemo: m.value })"
          >
            {{ m.label }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>