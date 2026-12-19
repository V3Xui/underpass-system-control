<script setup>
import { useUnderpassStore } from '../stores/underpassStore'
import { SERVO_ANGLES, THRESHOLDS } from '../config/underPassConfig'
import OverrideToggle from './OverrideToggle.vue'

const store = useUnderpassStore()
</script>

<template>
  <div class="card h-100 shadow-sm">
    <div class="card-header fw-bold d-flex justify-content-between align-items-center">
      <span><i class="bi bi-cone-striped me-2 text-danger"></i>Underpass Barrier Gates</span>
      <span class="badge" :class="store.telemetry.gatesClosed ? 'text-bg-danger' : 'text-bg-success'">
        {{
          store.telemetry.gatesClosed
            ? `CLOSED (${SERVO_ANGLES.CLOSED}° / ${SERVO_ANGLES.CLOSED}°)`
            : `OPEN (${SERVO_ANGLES.GATE_1_OPEN}° / ${SERVO_ANGLES.GATE_2_OPEN}°)`
        }}
      </span>
    </div>

    <div class="card-body d-flex flex-column justify-content-between gap-3">
      <div
        class="alert mb-0 text-center fw-bold"
        :class="store.telemetry.gatesClosed ? 'alert-danger' : 'alert-success'"
      >
        <i
          class="bi fs-4 d-block mb-1"
          :class="store.telemetry.gatesClosed ? 'bi-slash-circle-fill' : 'bi-check-circle-fill'"
        ></i>
        {{ store.telemetry.gatesClosed ? 'ROAD CLOSED — BARRIERS LOWERED' : 'ROAD OPEN — CLEAR PASSAGE' }}
      </div>

      <p class="small text-muted mb-0">
        Gates close automatically at <strong>Level 3 (≤ {{ THRESHOLDS.LEVEL_3_CM }} cm)</strong> or when forced closed manually below.
      </p>

      <OverrideToggle
        label="Manual Gate Override"
        :manual-active="store.telemetry.manualGateClosed"
        auto-text="Auto (Flood Trigger)"
        auto-icon="bi-arrow-repeat"
        auto-variant="success"
        manual-text="Force Close Gates"
        manual-icon="bi-lock-fill"
        manual-variant="danger"
        @change="(val) => store.updateControl({ manualGateClosed: val })"
      />
    </div>
  </div>
</template>