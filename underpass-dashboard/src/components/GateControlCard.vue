<script setup>
import { useUnderpassStore } from '../stores/underpassStore'
const store = useUnderpassStore()
</script>

<template>
  <div class="card h-100 shadow-sm">
    <div class="card-header fw-bold d-flex justify-content-between align-items-center">
      <span><i class="bi bi-cone-striped me-2 text-danger"></i>Underpass Barrier Gates</span>
      <span class="badge" :class="store.telemetry.gatesClosed ? 'text-bg-danger' : 'text-bg-success'">
        {{ store.telemetry.gatesClosed ? 'CLOSED (90° / 90°)' : 'OPEN (180° / 0°)' }}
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
        Gates close automatically at <strong>Level 3 (≤ 9 cm)</strong> or when forced closed manually below.
      </p>

      <div>
        <label class="form-label small text-muted fw-semibold">Manual Gate Override</label>
        <div class="btn-group w-100" role="group">
          <button
            type="button"
            class="btn"
            :class="!store.telemetry.manualGateClosed ? 'btn-success' : 'btn-outline-success'"
            @click="store.updateControl({ manualGateClosed: false })"
          >
            <i class="bi bi-arrow-repeat me-1"></i>Auto (Flood Trigger)
          </button>
          <button
            type="button"
            class="btn"
            :class="store.telemetry.manualGateClosed ? 'btn-danger' : 'btn-outline-danger'"
            @click="store.updateControl({ manualGateClosed: true })"
          >
            <i class="bi bi-lock-fill me-1"></i>Force Close Gates
          </button>
        </div>
      </div>
    </div>
  </div>
</template>