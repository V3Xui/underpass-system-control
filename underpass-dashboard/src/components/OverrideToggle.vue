<script setup>
defineProps({
  label: { type: String, required: true },
  manualActive: { type: Boolean, required: true },
  autoText: { type: String, required: true },
  autoIcon: { type: String, required: true },
  autoVariant: { type: String, default: 'primary' },
  manualText: { type: String, required: true },
  manualIcon: { type: String, required: true },
  manualVariant: { type: String, default: 'warning' },
})

const emit = defineEmits(['change'])
</script>

<template>
  <div>
    <label class="form-label small text-muted fw-semibold">{{ label }}</label>
    <div class="btn-group w-100" role="group">
      <button
        type="button"
        class="btn"
        :class="!manualActive ? `btn-${autoVariant}` : `btn-outline-${autoVariant}`"
        @click="emit('change', false)"
      >
        <i class="bi me-1" :class="autoIcon"></i>{{ autoText }}
      </button>
      <button
        type="button"
        class="btn"
        :class="manualActive ? `btn-${manualVariant}` : `btn-outline-${manualVariant}`"
        @click="emit('change', true)"
      >
        <i class="bi me-1" :class="manualIcon"></i>{{ manualText }}
      </button>
    </div>
  </div>
</template>