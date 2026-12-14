<script setup>
import { useUnderpassStore } from '../stores/underpassStore'
const store = useUnderpassStore()
</script>

<template>
  <div class="card h-100 shadow-sm">
    <div class="card-header fw-bold d-flex justify-content-between align-items-center">
      <span><i class="bi bi-lightbulb-fill me-2 text-warning"></i>Underpass Interior Lights</span>
      <span class="badge" :class="store.telemetry.lightsOn ? 'text-bg-warning' : 'text-bg-secondary'">
        {{ store.telemetry.lightsOn ? 'LIGHTS ON' : 'LIGHTS OFF' }}
      </span>
    </div>

    <div class="card-body d-flex flex-column justify-content-between gap-3">
      <div class="row text-center g-2">
        <div class="col-6">
          <div class="p-3 bg-light rounded border">
            <small class="text-muted d-block">LDR Sensor (GPIO 34)</small>
            <span class="fs-3 fw-bold">{{ store.telemetry.ldrValue }}</span>
          </div>
        </div>
        <div class="col-6">
          <div class="p-3 bg-light rounded border">
            <small class="text-muted d-block">Dark Threshold</small>
            <span class="fs-4 fw-bold">< 1500</span>
          </div>
        </div>
      </div>

      <p class="small text-muted mb-0">
        Tunnel lamps (GPIO 22 & 23) turn on automatically when ambient light drops below 1500 or via manual override.
      </p>

      <div>
        <label class="form-label small text-muted fw-semibold">Manual Light Override</label>
        <div class="btn-group w-100" role="group">
          <button
            type="button"
            class="btn"
            :class="!store.telemetry.manualLightsOn ? 'btn-primary' : 'btn-outline-primary'"
            @click="store.updateControl({ manualLightsOn: false })"
          >
            <i class="bi bi-brightness-alt-high me-1"></i>Auto (LDR Sensor)
          </button>
          <button
            type="button"
            class="btn"
            :class="store.telemetry.manualLightsOn ? 'btn-warning' : 'btn-outline-warning'"
            @click="store.updateControl({ manualLightsOn: true })"
          >
            <i class="bi bi-lightbulb-fill me-1"></i>Force Lights ON
          </button>
        </div>
      </div>
    </div>
  </div>
</template>