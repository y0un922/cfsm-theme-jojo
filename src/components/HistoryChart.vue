<template>
  <div class="chart-box jojo-harlequin" ref="boxRef">
    <BaroqueFrame />
    <div class="chart-header">
      <div class="chart-title">{{ title }}</div>
      <div class="chart-legend">
        <span
          v-for="s in series"
          :key="s.key"
          class="legend-item"
          :class="{ 'is-muted': hiddenKeys.has(s.key) }"
          @click="toggleSeries(s.key)"
        >
          <i class="legend-swatch" :style="{ background: s.color }" />
          <span>{{ s.label }}</span>
        </span>
      </div>
    </div>

    <div v-if="!rows.length" class="chart-empty">{{ emptyText }}</div>

    <div
      v-else
      class="chart-stage"
      @mousemove="onMove"
      @mouseleave="hoverIdx = -1"
    >
      <svg :viewBox="`0 0 ${W} ${H}`" class="chart-svg">
        <!-- Horizontal grid lines + Y labels -->
        <g v-for="tick in yTicks" :key="tick.y">
          <line :x1="PAD_L" :y1="tick.y" :x2="W - PAD_R" :y2="tick.y" class="grid-line" />
          <text :x="PAD_L - 8" :y="tick.y" text-anchor="end" dominant-baseline="central" class="axis-tick">
            {{ formatY(tick.value) }}
          </text>
        </g>

        <!-- X time ticks -->
        <text
          v-for="xt in xTicks"
          :key="xt.x"
          :x="xt.x"
          :y="H - 8"
          text-anchor="middle"
          class="axis-tick"
        >
          {{ xt.label }}
        </text>

        <!-- Series paths -->
        <g v-for="pl in plottedSeries" :key="pl.key">
          <path
            v-if="pl.areaPath"
            :d="pl.areaPath"
            :fill="pl.color"
            class="series-area"
          />
          <path
            v-for="(seg, sIdx) in pl.segments"
            :key="sIdx"
            :d="seg"
            :stroke="pl.color"
            :stroke-dasharray="pl.dashed ? '4 3' : undefined"
            class="series-line"
          />
          <circle
            v-for="(dot, dIdx) in pl.timeoutMarkers"
            :key="'t-' + dIdx"
            :cx="dot.x"
            :cy="PAD_T + plotH - 4"
            r="2.5"
            class="timeout-dot"
          />
        </g>

        <!-- Hover crosshair -->
        <g v-if="hoverInfo">
          <line
            :x1="hoverInfo.x"
            :y1="PAD_T"
            :x2="hoverInfo.x"
            :y2="PAD_T + plotH"
            class="crosshair"
          />
          <circle
            v-for="pt in hoverInfo.dots"
            :key="pt.key"
            :cx="hoverInfo.x"
            :cy="pt.y"
            r="3.8"
            :fill="pt.color"
            class="hover-dot"
          />
        </g>
      </svg>

      <!-- Floating tooltip -->
      <div
        v-if="hoverInfo"
        class="chart-tooltip"
        :style="{ left: hoverInfo.tipLeft + '%' }"
        :class="{ 'align-right': hoverInfo.tipLeft > 62 }"
      >
        <div class="tooltip-time">{{ hoverInfo.timeLabel }}</div>
        <div v-for="item in hoverInfo.items" :key="item.key" class="tooltip-row">
          <i class="legend-swatch" :style="{ background: item.color }" />
          <span class="tooltip-name">{{ item.label }}</span>
          <strong class="tooltip-val" :class="{ 'is-timeout': item.isTimeout }">{{ item.display }}</strong>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref } from 'vue'
import BaroqueFrame from './BaroqueFrame.vue'

const props = defineProps({
  title: { type: String, required: true },
  rows: { type: Array, default: () => [] },
  series: { type: Array, required: true }, // [{ key, label, color, accessor, format, dashed, area }]
  yFormatter: { type: Function, default: (v) => String(Math.round(v)) },
  yMaxHint: { type: Number, default: 0 },
  emptyText: { type: String, default: 'No data' },
  timeoutText: { type: String, default: 'Timeout' }
})

const W = 720
const H = 216
const PAD_L = 56
const PAD_R = 16
const PAD_T = 14
const PAD_B = 28
const plotW = W - PAD_L - PAD_R
const plotH = H - PAD_T - PAD_B

const boxRef = ref(null)
const hoverIdx = ref(-1)
const hiddenKeys = reactive(new Set())

function toggleSeries(key) {
  if (hiddenKeys.has(key)) hiddenKeys.delete(key)
  else if (hiddenKeys.size < props.series.length - 1) hiddenKeys.add(key)
}

const activeSeries = computed(() => props.series.filter((s) => !hiddenKeys.has(s.key)))

const yDomain = computed(() => {
  let maxVal = props.yMaxHint || 0
  for (const row of props.rows) {
    for (const s of activeSeries.value) {
      const val = s.accessor(row)
      if (typeof val === 'number' && Number.isFinite(val) && val > maxVal) {
        maxVal = val
      }
    }
  }
  if (maxVal <= 0) maxVal = 10
  return { min: 0, max: props.yMaxHint && maxVal <= props.yMaxHint ? props.yMaxHint : maxVal * 1.12 }
})

function formatY(v) {
  return props.yFormatter(v)
}

function xForIndex(idx) {
  const n = props.rows.length
  if (n <= 1) return PAD_L + plotW / 2
  return PAD_L + (idx / (n - 1)) * plotW
}

function yForValue(v) {
  const { min, max } = yDomain.value
  const ratio = (v - min) / Math.max(1e-6, max - min)
  return PAD_T + plotH - Math.min(1, Math.max(0, ratio)) * plotH
}

const yTicks = computed(() => {
  const { max } = yDomain.value
  const steps = 4
  return Array.from({ length: steps + 1 }, (_, i) => {
    const value = (max / steps) * i
    return { value, y: yForValue(value) }
  })
})

function formatClock(ts) {
  const d = new Date(Number(ts))
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  const span = props.rows.length >= 2
    ? Number(props.rows[props.rows.length - 1].timestamp) - Number(props.rows[0].timestamp)
    : 0
  if (span > 30 * 3600 * 1000) {
    return `${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
  }
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const xTicks = computed(() => {
  const n = props.rows.length
  if (!n) return []
  const count = Math.min(5, n)
  const out = []
  for (let i = 0; i < count; i++) {
    const idx = count === 1 ? 0 : Math.round((i / (count - 1)) * (n - 1))
    out.push({ x: xForIndex(idx), label: formatClock(props.rows[idx].timestamp) })
  }
  return out
})

const plottedSeries = computed(() =>
  activeSeries.value.map((s) => {
    const segments = []
    const timeoutMarkers = []
    let segPts = []
    let firstPoint = null
    let lastPoint = null

    props.rows.forEach((row, idx) => {
      const raw = s.accessor(row)
      const x = xForIndex(idx)
      if (raw === false || raw === undefined) {
        if (segPts.length >= 2) segments.push(segPts.join(' '))
        segPts = []
        return
      }
      if (raw === null) {
        if (segPts.length >= 2) segments.push(segPts.join(' '))
        segPts = []
        timeoutMarkers.push({ x })
        return
      }
      const val = Number(raw)
      if (!Number.isFinite(val)) return
      const y = yForValue(val)
      if (!firstPoint) firstPoint = { x, y }
      lastPoint = { x, y }
      segPts.push(`${segPts.length === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`)
    })

    if (segPts.length >= 2) {
      segments.push(segPts.join(' '))
    }

    let areaPath = ''
    if (s.area && segments.length === 1 && firstPoint && lastPoint) {
      const baseY = (PAD_T + plotH).toFixed(1)
      areaPath = `${segments[0]} L${lastPoint.x.toFixed(1)},${baseY} L${firstPoint.x.toFixed(1)},${baseY} Z`
    }

    return {
      key: s.key,
      color: s.color,
      dashed: Boolean(s.dashed),
      segments,
      areaPath,
      timeoutMarkers
    }
  })
)

function onMove(evt) {
  if (!props.rows.length) return
  const rect = evt.currentTarget.getBoundingClientRect()
  const relX = ((evt.clientX - rect.left) / rect.width) * W
  const norm = Math.min(1, Math.max(0, (relX - PAD_L) / plotW))
  hoverIdx.value = Math.round(norm * (props.rows.length - 1))
}

const hoverInfo = computed(() => {
  if (hoverIdx.value < 0 || hoverIdx.value >= props.rows.length) return null
  const row = props.rows[hoverIdx.value]
  const x = xForIndex(hoverIdx.value)
  const dots = []
  const items = []

  for (const s of activeSeries.value) {
    const raw = s.accessor(row)
    if (raw === false || raw === undefined) continue
    if (raw === null) {
      items.push({ key: s.key, label: s.label, color: s.color, display: props.timeoutText, isTimeout: true })
      continue
    }
    const val = Number(raw)
    if (!Number.isFinite(val)) continue
    dots.push({ key: s.key, color: s.color, y: yForValue(val) })
    items.push({
      key: s.key,
      label: s.label,
      color: s.color,
      display: s.format ? s.format(val) : props.yFormatter(val),
      isTimeout: false
    })
  }

  return {
    x,
    tipLeft: (x / W) * 100,
    timeLabel: formatClock(row.timestamp),
    dots,
    items
  }
})
</script>

<style scoped>
.chart-box {
  position: relative;
  backdrop-filter: blur(10px);
  border: 2px solid var(--border-gold);
  box-shadow: var(--comic-shadow);
  padding: 16px 18px 14px;
}

.chart-header {
  position: relative;
  z-index: 1;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.chart-title {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
  color: var(--gold);
  letter-spacing: 0.03em;
}

.chart-legend {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

.legend-item {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-muted);
  cursor: pointer;
  user-select: none;
  transition: opacity 0.2s;
}

.legend-item.is-muted {
  opacity: 0.35;
  text-decoration: line-through;
}

.legend-swatch {
  display: inline-block;
  width: 9px;
  height: 9px;
  transform: rotate(45deg);
}

.chart-empty {
  height: 160px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ink-muted);
  font-size: 13px;
}

.chart-stage {
  position: relative;
  z-index: 1;
  width: 100%;
}

.chart-svg {
  width: 100%;
  height: auto;
  display: block;
}

.grid-line {
  stroke: var(--border-subtle);
  stroke-width: 0.85;
  stroke-dasharray: 2 4;
}

.axis-tick {
  font-family: var(--font-ui);
  font-size: 10.5px;
  fill: var(--ink-muted);
  font-variant-numeric: tabular-nums;
}

.series-area {
  opacity: 0.13;
}

.series-line {
  fill: none;
  stroke-width: 2;
  stroke-linejoin: round;
  stroke-linecap: round;
}

.timeout-dot {
  fill: var(--crimson);
}

.crosshair {
  stroke: var(--gold);
  stroke-width: 1;
  stroke-dasharray: 3 3;
  opacity: 0.75;
}

.hover-dot {
  stroke: var(--bg-canvas);
  stroke-width: 1.5;
}

.chart-tooltip {
  position: absolute;
  top: 8px;
  transform: translateX(10px);
  background: var(--bg-canvas);
  border: 1px solid var(--gold);
  padding: 8px 11px;
  min-width: 145px;
  pointer-events: none;
  z-index: 5;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.48);
}

.chart-tooltip.align-right {
  transform: translateX(calc(-100% - 10px));
}

.tooltip-time {
  font-size: 11px;
  color: var(--gold);
  margin-bottom: 5px;
  font-variant-numeric: tabular-nums;
}

.tooltip-row {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 12px;
  line-height: 1.5;
}

.tooltip-name {
  color: var(--ink-muted);
  margin-right: auto;
}

.tooltip-val {
  color: var(--ink);
  font-variant-numeric: tabular-nums;
}

.tooltip-val.is-timeout {
  color: var(--crimson);
}
</style>
