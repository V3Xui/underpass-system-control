export const THRESHOLDS = {
  LEVEL_0_CM: 12,
  LEVEL_1_CM: 11,
  LEVEL_2_CM: 10,
  LEVEL_3_CM: 9,
  LDR_DARK: 1500,
  LDR_BRIGHT_HYSTERESIS: 1700,
}

export const SERVO_ANGLES = {
  GATE_1_OPEN: 180,
  GATE_2_OPEN: 0,
  CLOSED: 90,
}

export const PIN_LABELS = {
  SIDE_A: 'Side A (GPIO 21/17/16)',
  SIDE_B: 'Side B (GPIO 13/14/27)',
  LDR: 'LDR Sensor (GPIO 34)',
  LIGHTS: 'GPIO 22 & 23',
}

export const WATER_LEVELS = [
  {
    level: 0,
    shortLabel: 'DRY',
    label: `LEVEL 0 - DRY (>= ${THRESHOLDS.LEVEL_0_CM} cm)`,
    badge: 'text-bg-primary',
  },
  {
    level: 1,
    shortLabel: 'LOW',
    label: `LEVEL 1 - LOW WATER (${THRESHOLDS.LEVEL_1_CM} cm)`,
    badge: 'text-bg-success',
  },
  {
    level: 2,
    shortLabel: 'MED',
    label: `LEVEL 2 - PASS WITH CAUTION (${THRESHOLDS.LEVEL_2_CM} cm)`,
    badge: 'text-bg-warning',
  },
  {
    level: 3,
    shortLabel: 'HIGH',
    label: `LEVEL 3 - CRITICAL FLOOD (<= ${THRESHOLDS.LEVEL_3_CM} cm)`,
    badge: 'text-bg-danger',
  },
]

export const WATER_DEMO_MODES = [
  { value: 0, label: 'Auto Sensor' },
  { value: 1, label: 'Lvl 1 (Low)' },
  { value: 2, label: 'Lvl 2 (Med)' },
  { value: 3, label: 'Lvl 3 (Flood)' },
]

export const SEVERITY_STYLES = {
  danger: { border: 'border-danger', badge: 'text-bg-danger', btn: 'btn-danger' },
  warning: { border: 'border-warning', badge: 'text-bg-warning', btn: 'btn-warning' },
  info: { border: 'border-primary', badge: 'text-bg-primary', btn: 'btn-primary' },
  secondary: { border: 'border-secondary', badge: 'text-bg-secondary', btn: 'btn-secondary' },
  success: { border: 'border-success', badge: 'text-bg-success', btn: 'btn-primary' },
}

export const DEFAULT_TELEMETRY = {
  distanceCm: -1,
  waterLevel: 0,
  gatesClosed: false,
  manualGateClosed: false,
  ldrValue: 0,
  lightsOn: false,
  manualLightsOn: false,
  manualWaterDemo: 0,
  updatedAt: null,
}

export function normalizeSample(data = {}) {
  const parsedTs = data.updatedAt ? Date.parse(data.updatedAt) : Date.now()
  return {
    ts: Number.isNaN(parsedTs) ? Date.now() : parsedTs,
    updatedAt: data.updatedAt || null,
    distanceCm: Number(data.distanceCm ?? DEFAULT_TELEMETRY.distanceCm),
    waterLevel: Number(data.waterLevel ?? DEFAULT_TELEMETRY.waterLevel),
    gatesClosed: Boolean(data.gatesClosed),
    manualGateClosed: Boolean(data.manualGateClosed),
    ldrValue: Number(data.ldrValue ?? DEFAULT_TELEMETRY.ldrValue),
    lightsOn: Boolean(data.lightsOn),
    manualLightsOn: Boolean(data.manualLightsOn),
    manualWaterDemo: Number(data.manualWaterDemo ?? DEFAULT_TELEMETRY.manualWaterDemo),
  }
}