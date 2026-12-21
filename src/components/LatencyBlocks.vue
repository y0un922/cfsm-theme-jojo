<template>
  <div class="latency-blocks">
    <div v-for="row in rows" :key="row.key" class="carrier-block-row">
      <div class="carrier-head">
        <div class="carrier-id">
          <i class="carrier-gem" :style="{ background: row.color }" />
          <span class="carrier-name">{{ row.name }}</span>
        </div>

        <strong class="carrier-rtt num" :class="row.rttClass">
          {{ row.rttText }}
        </strong>

        <strong
          v-if="row.hasLoss"
          class="carrier-loss num"
          :class="row.lossClass"
        >
          {{ row.lossText }}
        </strong>
        <span v-else class="carrier-loss-empty" />
      </div>

      <!-- Junimo-style dual 20-slot rectangular block strips (Ping left | Loss right) -->
      <div v-if="showStrip" class="blocks-dual">
        <div class="blocks-track" role="img" :aria-label="`${row.name} latency history`">
          <span
            v-for="(slot, i) in row.pingSlots"
            :key="'p-' + i"
            class="block-cell"
            :class="slot.cls"
            :title="slot.tip"
          />
        </div>

        <div v-if="row.hasLoss" class="blocks-track" role="img" :aria-label="`${row.name} packet loss history`">
          <span
            v-for="(slot, i) in row.lossSlots"
            :key="'l-' + i"
            class="block-cell"
            :class="slot.cls"
            :title="slot.tip"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { t } from '../utils/i18n.js'

const SLOT_COUNT = 20

const props = defineProps({
  channels: { type: Array, default: () => [] },
  pingWindow: { type: Array, default: () => [] },
  lossWindow: { type: Array, default: () => [] },
  showHistoryBlocks: { type: Boolean, default: true },
  lang: { type: String, default: 'zh' }
})

const showStrip = computed(
  () => props.showHistoryBlocks && (Array.isArray(props.pingWindow) && props.pingWindow.length > 0)
)

function formatTs(ts) {
  const d = new Date(Number(ts))
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function rttTone(val) {
  if (val < 85) return 'tone-good'
  if (val < 165) return 'tone-mid'
  if (val < 225) return 'tone-warn'
  return 'tone-bad'
}

function lossTone(val) {
  if (val === 0) return 'tone-good'
  if (val <= 5) return 'tone-mid'
  if (val <= 15) return 'tone-warn'
  return 'tone-bad'
}

function buildSlots(windowArr, key, kind, carrierName, lang) {
  const list = Array.isArray(windowArr) ? windowArr.slice(-SLOT_COUNT) : []
  const padCount = Math.max(0, SLOT_COUNT - list.length)
  const slots = []

  for (let i = 0; i < padCount; i++) {
    slots.push({ cls: 'tone-empty', tip: '' })
  }

  for (const pt of list) {
    const raw = pt?.[key]
    const clock = pt?.ts ? formatTs(pt.ts) : ''
    if (raw === false || raw === undefined) {
      slots.push({ cls: 'tone-empty', tip: '' })
      continue
    }
    if (raw === null) {
      const lbl = t(lang, 'timeout')
      slots.push({
        cls: 'tone-timeout',
        tip: `${clock ? clock + ' · ' : ''}${carrierName} ${lbl}`
      })
      continue
    }
    const n = Number(raw)
    if (!Number.isFinite(n)) {
      slots.push({ cls: 'tone-empty', tip: '' })
      continue
    }
    if (kind === 'ping') {
      slots.push({
        cls: rttTone(n),
        tip: `${clock ? clock + ' · ' : ''}${carrierName} ${Math.round(n)} ms`
      })
    } else {
      slots.push({
        cls: lossTone(n),
        tip: `${clock ? clock + ' · ' : ''}${carrierName} ${t(lang, 'loss')} ${n.toFixed(1)}%`
      })
    }
  }
  return slots
}

const rows = computed(() =>
  props.channels.map((ch) => {
    let rttText = '—'
    let rttClass = 'text-muted'
    if (ch.ping.state === 'timeout') {
      rttText = t(props.lang, 'timeout')
      rttClass = 'text-bad'
    } else if (ch.ping.state === 'ok') {
      rttText = `${Math.round(ch.ping.value)} ms`
      rttClass = `text-${rttTone(ch.ping.value).replace('tone-', '')}`
    }

    const hasLoss = ch.loss.state !== 'disabled'
    let lossText = ''
    let lossClass = 'text-muted'
    if (ch.loss.state === 'timeout') {
      lossText = t(props.lang, 'timeout')
      lossClass = 'text-bad'
    } else if (ch.loss.state === 'ok') {
      lossText = `${Number(ch.loss.value).toFixed(1)}%`
      lossClass = `text-${lossTone(ch.loss.value).replace('tone-', '')}`
    }

    return {
      key: ch.key,
      name: ch.name,
      color: ch.color,
      rttText,
      rttClass,
      hasLoss,
      lossText,
      lossClass,
      pingSlots: buildSlots(props.pingWindow, ch.key, 'ping', ch.name, props.lang),
      lossSlots: buildSlots(props.lossWindow, ch.key, 'loss', ch.name, props.lang)
    }
  })
)
</script>

<style scoped>
.latency-blocks {
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.carrier-block-row {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.carrier-head {
  display: grid;
  grid-template-columns: 1fr auto 48px;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
}

.carrier-id {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.carrier-gem {
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  display: inline-block;
  flex-shrink: 0;
}

.carrier-name {
  color: var(--ink);
  font-weight: 600;
}

.carrier-rtt {
  text-align: right;
  font-weight: 700;
}

.carrier-loss {
  text-align: right;
  font-weight: 700;
  font-size: 11.5px;
}

.text-good { color: var(--emerald); }
.text-mid { color: #c7e048; }
.text-warn { color: var(--warn); }
.text-bad { color: var(--crimson); }
.text-muted { color: var(--ink-muted); }

:root[data-theme='light'] .text-mid { color: #7e8f14; }

.blocks-dual {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.blocks-track {
  display: grid;
  grid-template-columns: repeat(20, minmax(0, 1fr));
  gap: 1.5px;
  height: 10px;
  align-items: stretch;
}

.block-cell {
  display: block;
  border-radius: 1.5px;
  background: var(--slot-empty);
  transition: transform 0.12s ease, opacity 0.15s ease;
}

.block-cell:hover {
  transform: scaleY(1.35);
  z-index: 2;
}

.block-cell.tone-good {
  background: var(--emerald);
}

.block-cell.tone-mid {
  background: #b9db3b;
}

.block-cell.tone-warn {
  background: var(--warn);
}

.block-cell.tone-bad {
  background: var(--crimson);
}

.block-cell.tone-timeout {
  background: repeating-linear-gradient(
    -45deg,
    var(--crimson),
    var(--crimson) 2px,
    rgba(0, 0, 0, 0.55) 2px,
    rgba(0, 0, 0, 0.55) 4px
  );
}
</style>
