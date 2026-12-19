<script setup>
import { useUnderpassStore } from '../stores/underpassStore'
import { PIN_LABELS, THRESHOLDS } from '../config/underPassConfig'
import OverrideToggle from './OverrideToggle.vue'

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
            <small class="text-muted d-block">{{ PIN_LABELS.LDR }}</small>
            <span class="fs-3 fw-bold">{{ store.telemetry.ldrValue }}</span>
          </div>
        </div>
        <div class="col-6">
          <div class="p-3 bg-light rounded border">
            <small class="text-muted d-block">Dark Threshold</small>
            <span class="fs-4 fw-bold">< {{ THRESHOLDS.LDR_DARK }}</span>
          </div>
        </div>
      </div>

      <p class="small text-muted mb-0">
        Tunnel lamps ({{ PIN_LABELS.LIGHTS }}) turn on automatically when ambient light drops below {{ THRESHOLDS.LDR_DARK }} or via manual override.
      </p>

      <OverrideToggle
        label="Manual Light Override"
        :manual-active="store.telemetry.manualLightsOn"
        auto-text="Auto (LDR Sensor)"
        auto-icon="bi-brightness-alt-high"
        auto-variant="primary"
        manual-text="Force Lights ON"
        manual-icon="bi-lightbulb-fill"
        manual-variant="warning"
        @change="(val) => store.updateControl({ manualLightsOn: val })"
      />
    </div>
  </div>
</template>