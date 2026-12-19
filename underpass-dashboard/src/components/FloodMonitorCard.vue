<script setup>
import { useUnderpassStore } from '../stores/underpassStore'
import { PIN_LABELS, WATER_LEVELS, WATER_DEMO_MODES } from '../config/underPassConfig'

const store = useUnderpassStore()
const sides = [PIN_LABELS.SIDE_A, PIN_LABELS.SIDE_B]
const beaconLevels = WATER_LEVELS.slice(1) // LOW, MED, HIGH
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
        <div class="col-6" v-for="side in sides" :key="side">
          <div class="p-2 border rounded text-center">
            <small class="text-muted d-block mb-2">{{ side }}</small>
            <div class="d-flex justify-content-center gap-2">
              <span
                v-for="lvl in beaconLevels"
                :key="lvl.level"
                class="badge rounded-pill"
                :class="store.telemetry.waterLevel >= lvl.level ? lvl.badge : 'text-bg-secondary opacity-25'"
              >
                {{ lvl.shortLabel }}
              </span>
            </div>
          </div>
        </div>
      </div>

      <!-- Water Demo Mode Buttons -->
      <div>
        <label class="form-label small text-muted fw-semibold">Water Level Override / Demo</label>
        <div class="row g-2">
          <div v-for="m in WATER_DEMO_MODES" :key="m.value" class="col-6 col-sm-3">
            <button
              type="button"
              class="btn btn-sm w-100 h-100"
              :class="store.telemetry.manualWaterDemo === m.value ? 'btn-primary' : 'btn-outline-primary'"
              @click="store.updateControl({ manualWaterDemo: m.value })"
            >
              {{ m.label }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>