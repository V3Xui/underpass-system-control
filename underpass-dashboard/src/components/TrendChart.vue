<script setup>
import { computed } from 'vue'

const props = defineProps({
  title: { type: String, required: true },
  iconClass: { type: String, required: true },
  r2: { type: Number, default: 0 },
  values: { type: Array, required: true },
  color: { type: String, default: '#0d6efd' },
  minBound: { type: Number, required: true },
  maxBound: { type: Number, required: true },
  forecastValue: { type: Number, default: null },
  thresholds: { type: Array, default: () => [] },
  caption: { type: String, default: '' },
})

const SVG_W = 600
const SVG_H = 190
const PAD = { left: 42, right: 20, top: 16, bottom: 26 }
const FORECAST_PX = 64

const chart = computed(() => {
  const innerW = SVG_W - PAD.left - PAD.right - FORECAST_PX
  const innerH = SVG_H - PAD.top - PAD.bottom
  const allVals = [...props.values]
  if (props.forecastValue !== null && props.forecastValue >= 0) {
    allVals.push(props.forecastValue)
  }

  const lo = Math.min(props.minBound, ...(allVals.length ? allVals : [props.minBound]))
  const hi = Math.max(props.maxBound, ...(allVals.length ? allVals : [props.maxBound]))
  const range = Math.max(hi - lo, 1)

  const yPos = (v) => PAD.top + innerH - ((v - lo) / range) * innerH
  const xPos = (i) =>
    props.values.length <= 1
      ? PAD.left + innerW / 2
      : PAD.left + (i / (props.values.length - 1)) * innerW

  const pts = props.values.map((v, i) => ({ x: xPos(i), y: yPos(v) }))
  const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
  const lastPt = pts[pts.length - 1] || null
  const forecastPt =
    lastPt && props.forecastValue !== null && props.forecastValue >= 0
      ? { x: PAD.left + innerW + FORECAST_PX, y: yPos(props.forecastValue) }
      : null

  return { lo, hi, yPos, pts, polyline, lastPt, forecastPt, nowX: PAD.left + innerW }
})
</script>

<template>
  <div class="card shadow-sm h-100">
    <div class="card-header fw-bold d-flex justify-content-between align-items-center">
      <span><i class="bi me-2" :class="iconClass"></i>{{ title }}</span>
      <span class="small text-muted">Fit R² = {{ r2.toFixed(2) }}</span>
    </div>
    <div class="card-body">
      <svg :viewBox="`0 0 ${SVG_W} ${SVG_H}`" class="w-100" style="max-height: 210px">
        <g v-for="t in thresholds" :key="t.value">
          <line
            :x1="PAD.left"
            :x2="SVG_W - PAD.right"
            :y1="chart.yPos(t.value)"
            :y2="chart.yPos(t.value)"
            :stroke="t.color"
            stroke-dasharray="4 4"
            :stroke-width="t.width || 1"
          />
          <text
            v-if="t.label"
            :x="PAD.left - 6"
            :y="chart.yPos(t.value) + 4"
            text-anchor="end"
            font-size="10"
            :fill="t.color"
          >
            {{ t.label }}
          </text>
        </g>

        <text
          :x="PAD.left - 6"
          :y="chart.yPos(chart.hi) + 4"
          text-anchor="end"
          font-size="10"
          fill="#6c757d"
        >
          {{ chart.hi.toFixed(0) }}
        </text>
        <text
          :x="PAD.left - 6"
          :y="chart.yPos(chart.lo) + 4"
          text-anchor="end"
          font-size="10"
          fill="#6c757d"
        >
          {{ chart.lo.toFixed(0) }}
        </text>

        <line
          :x1="chart.nowX"
          :x2="chart.nowX"
          :y1="PAD.top"
          :y2="SVG_H - PAD.bottom"
          stroke="#adb5bd"
          stroke-dasharray="2 3"
        />
        <text :x="chart.nowX" :y="SVG_H - 8" text-anchor="middle" font-size="10" fill="#6c757d">
          Now
        </text>
        <text :x="SVG_W - PAD.right" :y="SVG_H - 8" text-anchor="end" font-size="10" :fill="color">
          +60s
        </text>

        <polyline
          v-if="chart.pts.length > 1"
          :points="chart.polyline"
          fill="none"
          :stroke="color"
          stroke-width="2.5"
        />
        <circle
          v-if="chart.lastPt"
          :cx="chart.lastPt.x"
          :cy="chart.lastPt.y"
          r="4"
          :fill="color"
        />
        <line
          v-if="chart.lastPt && chart.forecastPt"
          :x1="chart.lastPt.x"
          :y1="chart.lastPt.y"
          :x2="chart.forecastPt.x"
          :y2="chart.forecastPt.y"
          :stroke="color"
          stroke-width="2"
          stroke-dasharray="5 4"
        />
        <circle
          v-if="chart.forecastPt"
          :cx="chart.forecastPt.x"
          :cy="chart.forecastPt.y"
          r="4"
          fill="#fff"
          :stroke="color"
          stroke-width="2"
        />
      </svg>
      <small v-if="caption" class="text-muted">{{ caption }}</small>
    </div>
  </div>
</template>