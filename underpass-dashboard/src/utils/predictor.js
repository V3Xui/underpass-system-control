export const WINDOW_SIZE = 15 // ~30s of samples at 2s polling
export const MIN_SAMPLES = 5  // Wait for 5 readings before predicting
export const FORECAST_SECONDS = 60

import { THRESHOLDS } from '../config/underPassConfig.js'

export function classifyDistance(dist) {
  if (dist <= THRESHOLDS.LEVEL_3_CM) return 3
  if (dist <= THRESHOLDS.LEVEL_2_CM) return 2
  if (dist <= THRESHOLDS.LEVEL_1_CM) return 1
  return 0
}

export function linearRegression(points) {
  const n = points.length
  if (n < 2) return { slope: 0, intercept: n === 1 ? points[0].y : 0, r2: 0 }

  let sumX = 0
  let sumY = 0
  for (const p of points) {
    sumX += p.x
    sumY += p.y
  }
  const meanX = sumX / n
  const meanY = sumY / n

  let sxx = 0
  let sxy = 0
  let syy = 0
  for (const p of points) {
    const dx = p.x - meanX
    const dy = p.y - meanY
    sxx += dx * dx
    sxy += dx * dy
    syy += dy * dy
  }

  if (sxx === 0) return { slope: 0, intercept: meanY, r2: 0 }

  const slope = sxy / sxx
  const intercept = meanY - slope * meanX

  let ssRes = 0
  for (const p of points) {
    const pred = slope * p.x + intercept
    ssRes += (p.y - pred) * (p.y - pred)
  }

  const r2 = syy === 0 ? 1 : Math.max(0, Math.min(1, 1 - ssRes / syy))
  return { slope, intercept, r2 }
}

function stdDev(values) {
  if (values.length < 2) return 0
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  const variance = values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length
  return Math.sqrt(variance)
}

export function computePredictions(history, latest) {
  const recent = history.slice(-WINDOW_SIZE)
  const validDistSamples = recent.filter((s) => s.distanceCm >= 0)
  const invalidCount = recent.length - validDistSamples.length
  const invalidRatio = recent.length > 0 ? invalidCount / recent.length : 0

  const ready = recent.length >= MIN_SAMPLES

  // Base timestamps in seconds to preserve floating-point precision
  const baseTs = recent.length > 0 ? recent[0].ts : Date.now()
  const distBaseTs = validDistSamples.length > 0 ? validDistSamples[0].ts : baseTs

  const distPoints = validDistSamples.map((s) => ({
    x: (s.ts - distBaseTs) / 1000,
    y: s.distanceCm,
  }))
  const ldrPoints = recent.map((s) => ({
    x: (s.ts - baseTs) / 1000,
    y: s.ldrValue,
  }))

  const distReg = linearRegression(distPoints)
  const ldrReg = linearRegression(ldrPoints)
  const distStdDev = stdDev(validDistSamples.map((s) => s.distanceCm))

  const lastValidDist =
    validDistSamples.length > 0
      ? validDistSamples[validDistSamples.length - 1].distanceCm
      : -1
  const lastLdr = recent.length > 0 ? recent[recent.length - 1].ldrValue : latest.ldrValue

  // Positive waterRate = water RISING (distance shrinking)
  const waterRatePerMin = -distReg.slope * 60
  const ldrRatePerMin = ldrReg.slope * 60

  const predictedDist60s =
    lastValidDist >= 0
      ? Math.max(0, Number((lastValidDist + distReg.slope * FORECAST_SECONDS).toFixed(1)))
      : -1
  const predictedLevel60s =
    predictedDist60s >= 0 ? classifyDistance(predictedDist60s) : latest.waterLevel
  const predictedLdr60s = Math.max(
    0,
    Math.min(4095, Math.round(lastLdr + ldrReg.slope * FORECAST_SECONDS)),
  )

  // Time (seconds) until critical flood (<= 9 cm) or darkness (< 1500)
  let etaToCriticalSec = null
  if (lastValidDist >= 0) {
    if (lastValidDist <= THRESHOLDS.LEVEL_3_CM) {
      etaToCriticalSec = 0
    } else if (distReg.slope < -0.005) {
      etaToCriticalSec = (THRESHOLDS.LEVEL_3_CM - lastValidDist) / distReg.slope
    }
  }

  let etaToDarkSec = null
  if (lastLdr < THRESHOLDS.LDR_DARK) {
    etaToDarkSec = 0
  } else if (ldrReg.slope < -0.5) {
    etaToDarkSec = (THRESHOLDS.LDR_DARK - lastLdr) / ldrReg.slope
  }

  // --- 1. SENSOR RECOMMENDATION ---
  let sensorRec = {
    category: 'Sensors',
    severity: 'success',
    title: 'Sensors Healthy & Stable',
    reason: `Low distance variance (±${distStdDev.toFixed(1)} cm) and ${Math.round(
      (1 - invalidRatio) * 100,
    )}% valid pings.`,
    actionLabel: null,
    command: null,
  }

  if (!ready) {
    sensorRec = {
      ...sensorRec,
      severity: 'secondary',
      title: `Calibrating (${recent.length}/${MIN_SAMPLES} samples)`,
      reason: 'Gathering initial telemetry points to establish a reliable baseline trend.',
    }
  } else if (invalidRatio >= 0.4) {
    sensorRec = {
      ...sensorRec,
      severity: 'warning',
      title: 'Check Ultrasonic Sensor',
      reason: `${Math.round(
        invalidRatio * 100,
      )}% of recent pings returned out-of-range (-1). Verify TRIG/ECHO (GPIO 18/19) and sensor clearance.`,
    }
  } else if (distStdDev >= 2.5) {
    sensorRec = {
      ...sensorRec,
      severity: 'warning',
      title: 'High Reading Fluctuation',
      reason: `Distance fluctuates ±${distStdDev.toFixed(
        1,
      )} cm. Check for surface ripples or consider raising NUM_SAMPLES in firmware.`,
    }
  } else if (waterRatePerMin >= 1.0) {
    sensorRec = {
      ...sensorRec,
      severity: 'info',
      title: 'Heightened Monitoring Mode',
      reason: `Water rising fast (+${waterRatePerMin.toFixed(
        1,
      )} cm/min). Maintain active telemetry polling and keep auto-triggers clear.`,
    }
  }

  // --- 2. LED RECOMMENDATION (Warning Beacons + Tunnel Lights) ---
  let ledRec = {
    category: 'LEDs',
    severity: 'success',
    title: 'Lighting Optimal',
    reason: latest.lightsOn
      ? `Tunnel lamps ON (LDR ${lastLdr}). Predicted in 60s: ${predictedLdr60s}.`
      : `Daylight sufficient (LDR ${lastLdr}). Predicted in 60s: ${predictedLdr60s}.`,
    actionLabel: null,
    command: null,
    autoApply: false,
  }

  if (ready) {
    const beaconEscalating =
      validDistSamples.length >= MIN_SAMPLES && predictedLevel60s > latest.waterLevel

    if (!latest.manualLightsOn && !latest.lightsOn && etaToDarkSec !== null && etaToDarkSec <= 120) {
      ledRec = {
        ...ledRec,
        severity: 'warning',
        title: 'Pre-Turn Tunnel Lights ON',
        reason: `Light dropping (${Math.abs(ldrRatePerMin).toFixed(
          0,
        )}/min). Expected below ${THRESHOLDS.LDR_DARK} in ~${Math.round(etaToDarkSec)}s.${
          beaconEscalating ? ` Beacons projected to hit Level ${predictedLevel60s}.` : ''
        }`,
        actionLabel: 'Force Lights ON',
        command: { manualLightsOn: true },
        autoApply: true,
      }
    } else if (latest.manualLightsOn && lastLdr >= THRESHOLDS.LDR_BRIGHT_HYSTERESIS && ldrReg.slope >= 0) {
      ledRec = {
        ...ledRec,
        severity: 'info',
        title: 'Release Manual Light Override',
        reason: `Ambient light is bright (${lastLdr}) and steady/rising. Safe to return tunnel lamps to AUTO.`,
        actionLabel: 'Return Lights to AUTO',
        command: { manualLightsOn: false },
        autoApply: true,
      }
    } else if (beaconEscalating) {
      ledRec = {
        ...ledRec,
        severity: 'warning',
        title: `Warning Beacons Escalating (Lvl ${latest.waterLevel} → ${predictedLevel60s})`,
        reason: `Distance projected to reach ${predictedDist60s} cm within ${FORECAST_SECONDS}s. Side A/B LEDs will trigger automatically.`,
      }
    }
  }

  // --- 3. SERVO RECOMMENDATION (Barrier Gates) ---
  let servoRec = {
    category: 'Servos',
    severity: 'success',
    title: 'Keep Current Gate Mode',
    reason: latest.manualGateClosed
      ? 'Manual gate closure active. Waiting for dry, steady trend before suggesting AUTO.'
      : 'No critical flood trend detected. Keep gates in AUTO mode.',
    actionLabel: null,
    command: null,
    autoApply: false,
  }

  if (latest.waterLevel === 3) {
    servoRec = {
      ...servoRec,
      severity: 'danger',
      title: 'Hold Gates Closed (Safety Lock)',
      reason: 'Level 3 critical flood active. Firmware OR-gate interlock locks servos at 90°.',
    }
  } else if (ready && validDistSamples.length >= MIN_SAMPLES) {
    if (!latest.manualGateClosed && etaToCriticalSec !== null && etaToCriticalSec <= 60) {
      servoRec = {
        ...servoRec,
        severity: 'danger',
        title: 'Pre-Emptive Gate Closure',
        reason: `Water rising at +${waterRatePerMin.toFixed(
          1,
        )} cm/min. Projected to reach ≤ ${THRESHOLDS.LEVEL_3_CM} cm in ~${Math.round(etaToCriticalSec)}s.`,
        actionLabel: 'Close Gates Now (90°)',
        command: { manualGateClosed: true },
        autoApply: true,
      }
    } else if (latest.waterLevel === 2 && waterRatePerMin > 0.3) {
      servoRec = {
        ...servoRec,
        severity: 'warning',
        title: 'Prepare for Gate Closure',
        reason: `Level 2 caution with rising trend (+${waterRatePerMin.toFixed(
          1,
        )} cm/min). Consider early manual closure.`,
        actionLabel: 'Close Gates Early',
        command: { manualGateClosed: true },
        autoApply: false,
      }
    } else if (
      latest.manualGateClosed &&
      latest.waterLevel === 0 &&
      lastValidDist >= THRESHOLDS.LEVEL_0_CM &&
      waterRatePerMin <= 0.2
    ) {
      servoRec = {
        ...servoRec,
        severity: 'info',
        title: 'Safe to Reopen (AUTO)',
        reason: `Water clear (${lastValidDist} cm) and stable/receding. Safe to release manual closure.`,
        actionLabel: 'Switch Gates to AUTO',
        command: { manualGateClosed: false },
        autoApply: true,
      }
    }
  }

  return {
    ready,
    sampleCount: recent.length,
    validDistCount: validDistSamples.length,
    invalidRatio,
    distStdDev,
    waterRatePerMin,
    ldrRatePerMin,
    distR2: distReg.r2,
    ldrR2: ldrReg.r2,
    predictedDist60s,
    predictedLevel60s,
    predictedLdr60s,
    etaToCriticalSec,
    etaToDarkSec,
    recommendations: [sensorRec, ledRec, servoRec],
    actionableCount: [sensorRec, ledRec, servoRec].filter((r) => r.command !== null).length,
  }
}