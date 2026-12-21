<template>
  <div class="stand-radar" :class="[`stand-radar--${size}`, { 'is-retired': !online }]">
    <svg
      :viewBox="`0 0 ${vb} ${vb}`"
      class="stand-radar__svg"
      role="img"
      :aria-label="ariaLabel"
    >
      <defs>
        <radialGradient :id="gradId" cx="50%" cy="50%" r="55%">
          <stop offset="0%" stop-color="var(--accent)" stop-opacity="0.58" />
          <stop offset="100%" stop-color="var(--gold)" stop-opacity="0.22" />
        </radialGradient>
      </defs>

      <!-- Outer JoJo Baroque Wheel Rings -->
      <circle :cx="cx" :cy="cy" :r="outerR" class="wheel-ring wheel-ring--outer" />
      <circle :cx="cx" :cy="cy" :r="ringMidR" class="wheel-ring wheel-ring--mid" />

      <!-- Degree ticks on large detail wheel -->
      <g v-if="size === 'large'" class="wheel-ticks">
        <line
          v-for="tick in ticks"
          :key="tick.deg"
          :x1="tick.x1"
          :y1="tick.y1"
          :x2="tick.x2"
          :y2="tick.y2"
          :class="tick.major ? 'tick-major' : 'tick-minor'"
        />
      </g>

      <!-- Concentric rank polygons (E, D, C, B, A) -->
      <polygon
        v-for="lvl in ringLevels"
        :key="lvl"
        :points="hexPoints(maxR * lvl)"
        class="web-hex"
      />

      <!-- 6 axis spokes -->
      <line
        v-for="(pt, idx) in axisEndpoints"
        :key="idx"
        :x1="cx"
        :y1="cy"
        :x2="pt.x"
        :y2="pt.y"
        class="web-spoke"
      />

      <!-- Data polygon -->
      <polygon
        :points="dataPolygonPoints"
        :fill="`url(#${gradId})`"
        class="stand-poly"
      />

      <!-- Vertices -->
      <circle
        v-for="(pt, idx) in dataPoints"
        :key="'v-' + idx"
        :cx="pt.x"
        :cy="pt.y"
        :r="size === 'large' ? 4 : 2.5"
        class="stand-vertex"
      />

      <!-- Center diamond emblem -->
      <polygon :points="centerDiamond" class="center-gem" />

      <!-- Perimeter Rank Letters & Axis Labels -->
      <g
        v-for="(item, idx) in labelItems"
        :key="item.key"
        class="axis-label-group"
        @mouseenter="hoveredIndex = idx"
        @mouseleave="hoveredIndex = -1"
      >
        <text
          :x="item.rankX"
          :y="item.rankY"
          text-anchor="middle"
          dominant-baseline="central"
          class="rank-letter"
          :class="`rank--${item.rank === '∞' ? 'INF' : item.rank}`"
        >
          {{ item.rank }}
        </text>
        <text
          v-if="size === 'large'"
          :x="item.nameX"
          :y="item.nameY"
          text-anchor="middle"
          dominant-baseline="central"
          class="axis-name"
        >
          {{ item.wheelLabel }}
        </text>
        <text
          v-else
          :x="item.nameX"
          :y="item.nameY"
          text-anchor="middle"
          dominant-baseline="central"
          class="axis-short"
        >
          {{ item.shortLabel }}
        </text>
      </g>
    </svg>

    <!-- Subtle active tooltip on hover in mini mode -->
    <div v-if="size === 'mini' && hoveredStat" class="radar-mini-tip">
      <span class="tip-name">{{ hoveredStat.label }}</span>
      <strong class="tip-rank">{{ hoveredStat.rank }}</strong>
      <span class="tip-detail">{{ hoveredStat.detail }}</span>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { MESSAGES } from '../utils/i18n.js'

const props = defineProps({
  stats: { type: Array, required: true },
  online: { type: Boolean, default: true },
  size: { type: String, default: 'mini' }, // 'mini' | 'large'
  lang: { type: String, default: 'zh' },
  uid: { type: String, default: 'stand' }
})

const hoveredIndex = ref(-1)
const gradId = computed(() => `stand-grad-${props.uid}-${props.size}`)

const vb = computed(() => (props.size === 'large' ? 360 : 200))
const cx = computed(() => vb.value / 2)
const cy = computed(() => vb.value / 2)
const maxR = computed(() => (props.size === 'large' ? 92 : 45))
const ringMidR = computed(() => (props.size === 'large' ? 102 : 51))
const outerR = computed(() => (props.size === 'large' ? 112 : 56))
const ringLevels = [0.25, 0.5, 0.75, 1]

const SHORT_MAP = {
  zh: { power: 'CPU', speed: '延迟', range: '流量', stamina: '在线', precision: '稳定', potential: '内存' },
  en: { power: 'CPU', speed: 'Ping', range: 'Quota', stamina: 'Uptime', precision: 'Link', potential: 'RAM' }
}

function polar(angleDeg, radius) {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return {
    x: cx.value + Math.cos(rad) * radius,
    y: cy.value + Math.sin(rad) * radius
  }
}

function hexPoints(r) {
  return Array.from({ length: 6 }, (_, i) => {
    const p = polar(i * 60, r)
    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`
  }).join(' ')
}

const axisEndpoints = computed(() => Array.from({ length: 6 }, (_, i) => polar(i * 60, maxR.value)))

const dataPoints = computed(() =>
  props.stats.slice(0, 6).map((s, i) => {
    const ratio = Math.max(0.14, Math.min(1, (Number(s.score) || 0) / 100))
    return polar(i * 60, maxR.value * ratio)
  })
)

const dataPolygonPoints = computed(() =>
  dataPoints.value.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')
)

const centerDiamond = computed(() => {
  const r = props.size === 'large' ? 5 : 3
  return `${cx.value},${cy.value - r} ${cx.value + r},${cy.value} ${cx.value},${cy.value + r} ${cx.value - r},${cy.value}`
})

const ticks = computed(() => {
  const list = []
  for (let deg = 0; deg < 360; deg += 10) {
    const major = deg % 30 === 0
    const p1 = polar(deg, ringMidR.value)
    const p2 = polar(deg, major ? outerR.value : ringMidR.value + 5)
    list.push({ deg, major, x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y })
  }
  return list
})

const labelItems = computed(() => {
  const dict = MESSAGES[props.lang]?.standStats || MESSAGES.zh.standStats
  const shortDict = SHORT_MAP[props.lang] || SHORT_MAP.zh

  // Explicit coordinates per vertex for zero overlap in both mini (200x200) and large (360x360)
  const positions =
    props.size === 'large'
      ? [
          { rankX: 180, rankY: 48, nameX: 180, nameY: 25 },
          { rankX: 306, rankY: 108, nameX: 306, nameY: 129 },
          { rankX: 306, rankY: 236, nameX: 306, nameY: 257 },
          { rankX: 180, rankY: 312, nameX: 180, nameY: 335 },
          { rankX: 54, rankY: 236, nameX: 54, nameY: 257 },
          { rankX: 54, rankY: 108, nameX: 54, nameY: 129 }
        ]
      : [
          { rankX: 100, rankY: 30, nameX: 100, nameY: 13 },
          { rankX: 169, rankY: 60, nameX: 169, nameY: 75 },
          { rankX: 169, rankY: 128, nameX: 169, nameY: 143 },
          { rankX: 100, rankY: 170, nameX: 100, nameY: 187 },
          { rankX: 31, rankY: 128, nameX: 31, nameY: 143 },
          { rankX: 31, rankY: 60, nameX: 31, nameY: 75 }
        ]

  return props.stats.slice(0, 6).map((s, i) => {
    const pos = positions[i]
    return {
      key: s.key,
      rank: s.rank,
      detail: s.detail,
      label: dict[s.key]?.label || s.key,
      shortLabel: shortDict[s.key] || s.key,
      wheelLabel: props.size === 'large' ? (dict[s.key]?.wheel || shortDict[s.key] || s.key) : (shortDict[s.key] || s.key),
      rankX: pos.rankX,
      rankY: pos.rankY,
      nameX: pos.nameX,
      nameY: pos.nameY
    }
  })
})

const hoveredStat = computed(() => {
  if (hoveredIndex.value < 0) return null
  return labelItems.value[hoveredIndex.value] || null
})

const ariaLabel = computed(() =>
  props.stats.map((s) => `${s.key}:${s.rank}`).join(' ')
)
</script>

<style scoped>
.stand-radar {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  user-select: none;
}

.stand-radar--mini {
  width: 124px;
  height: 124px;
}

.stand-radar--large {
  width: 100%;
  max-width: 320px;
  aspect-ratio: 1 / 1;
}

.stand-radar__svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.wheel-ring {
  fill: none;
  stroke: var(--gold-dim);
}

.wheel-ring--outer {
  stroke-width: 1.4;
  stroke: var(--gold);
  opacity: 0.7;
}

.wheel-ring--mid {
  stroke-width: 0.8;
  stroke-dasharray: 2 3;
  opacity: 0.55;
}

.tick-major {
  stroke: var(--gold);
  stroke-width: 1.2;
  opacity: 0.7;
}

.tick-minor {
  stroke: var(--gold-dim);
  stroke-width: 0.8;
  opacity: 0.45;
}

.web-hex {
  fill: none;
  stroke: var(--border-subtle);
  stroke-width: 0.9;
}

.web-spoke {
  stroke: var(--border-subtle);
  stroke-width: 0.85;
}

.stand-poly {
  stroke: var(--accent);
  stroke-width: 1.8;
  stroke-linejoin: miter;
  transition: all 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.stand-vertex {
  fill: var(--gold);
  stroke: var(--bg-panel);
  stroke-width: 1.2;
  transition: all 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.center-gem {
  fill: var(--gold);
}

.axis-label-group {
  cursor: default;
}

.rank-letter {
  font-family: var(--font-display);
  font-weight: 800;
  font-size: 14.5px;
  fill: var(--gold);
}

.stand-radar--large .rank-letter {
  font-size: 17px;
}

.rank--A,
.rank--INF {
  fill: var(--gold);
}

.rank--B {
  fill: var(--emerald);
}

.rank--C {
  fill: var(--ink);
}

.rank--D {
  fill: var(--warn);
}

.rank--E {
  fill: var(--crimson);
}

.axis-short {
  font-family: var(--font-ui);
  font-size: 10.5px;
  font-weight: 700;
  fill: var(--ink-muted);
}

.axis-name {
  font-family: var(--font-ui);
  font-size: 12px;
  font-weight: 600;
  fill: var(--ink-muted);
}

.is-retired .stand-poly {
  stroke: var(--crimson);
  fill: rgba(255, 77, 109, 0.16);
}

.is-retired .stand-vertex {
  fill: var(--crimson);
}

.radar-mini-tip {
  position: absolute;
  bottom: -4px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  background: var(--bg-canvas);
  border: 1px solid var(--gold);
  font-size: 11px;
  white-space: nowrap;
  z-index: 4;
  pointer-events: none;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
}

.tip-name {
  color: var(--ink-muted);
}

.tip-rank {
  font-family: var(--font-display);
  color: var(--gold);
}

.tip-detail {
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}
</style>
