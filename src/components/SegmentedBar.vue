<template>
  <div
    class="seg-track"
    :class="`seg--${tone}`"
    :style="{ gridTemplateColumns: `repeat(${segments}, minmax(0, 1fr))` }"
    role="progressbar"
    :aria-valuenow="Math.round(percent)"
    aria-valuemin="0"
    aria-valuemax="100"
  >
    <span
      v-for="idx in segments"
      :key="idx"
      class="seg-cell"
      :class="{ 'is-lit': idx <= litCount }"
    />
  </div>
</template>

<script setup>
import { computed } from 'vue'

const props = defineProps({
  percent: { type: Number, default: 0 },
  segments: { type: Number, default: 20 },
  tone: { type: String, default: 'gold' } // 'gold' | 'accent' | 'emerald' | 'warn' | 'crimson'
})

const litCount = computed(() => {
  const clamped = Math.min(100, Math.max(0, Number(props.percent) || 0))
  if (clamped <= 0) return 0
  return Math.max(1, Math.round((clamped / 100) * props.segments))
})
</script>

<style scoped>
.seg-track {
  display: grid;
  grid-template-columns: repeat(20, minmax(0, 1fr));
  gap: 2.5px;
  height: 9px;
}

.seg-cell {
  background: var(--slot-empty);
  border-radius: 1px;
  transition: background-color 0.25s ease, box-shadow 0.25s ease;
}

.seg--gold .seg-cell.is-lit {
  background: var(--gold);
  box-shadow: 0 0 5px color-mix(in srgb, var(--gold) 45%, transparent);
}

.seg--accent .seg-cell.is-lit {
  background: var(--accent);
  box-shadow: 0 0 5px color-mix(in srgb, var(--accent) 45%, transparent);
}

.seg--emerald .seg-cell.is-lit {
  background: var(--emerald);
  box-shadow: 0 0 5px color-mix(in srgb, var(--emerald) 40%, transparent);
}

.seg--warn .seg-cell.is-lit {
  background: var(--warn);
}

.seg--crimson .seg-cell.is-lit {
  background: var(--crimson);
  box-shadow: 0 0 6px color-mix(in srgb, var(--crimson) 50%, transparent);
}
</style>
