<template>
  <span class="baroque-frame" :class="{ 'has-crown': crown }" aria-hidden="true">
    <span class="baroque-inner-line" />

    <!-- Top-center Baroque Acanthus Crest (Golden Wind portal cartouche motif) -->
    <svg v-if="crown" viewBox="0 0 120 14" class="baroque-crown">
      <path
        d="M8,10 Q28,10 38,5 Q45,2 52,7 Q56,10 60,2 Q64,10 68,7 Q75,2 82,5 Q92,10 112,10"
        fill="none"
        stroke="currentColor"
        stroke-width="1.3"
        stroke-linecap="round"
      />
      <path
        d="M30,11 Q44,12 52,9 M90,11 Q76,12 68,9"
        fill="none"
        stroke="currentColor"
        stroke-width="0.9"
        opacity="0.7"
      />
      <polygon points="60,5 63.5,8.5 60,12 56.5,8.5" fill="var(--accent)" stroke="currentColor" stroke-width="0.9" />
      <circle cx="24" cy="9.5" r="1.4" fill="currentColor" />
      <circle cx="96" cy="9.5" r="1.4" fill="currentColor" />
    </svg>

    <!-- Four Symmetrical Baroque Filigree Corner Flourishes (JOJO Portal motif) -->
    <svg v-for="pos in CORNERS" :key="pos" viewBox="0 0 28 28" class="baroque-corner" :class="`corner--${pos}`">
      <path d="M1.5,18 L1.5,6.5 Q1.5,1.5 6.5,1.5 L18,1.5" fill="none" stroke="currentColor" stroke-width="2" />
      <path
        d="M4.5,14.5 C4.5,8.5 8.5,4.5 14.5,4.5 M4.5,9.5 C7.5,9.5 9.5,7.5 9.5,4.5"
        fill="none"
        stroke="currentColor"
        stroke-width="1.05"
        stroke-linecap="round"
      />
      <path
        d="M15,2.5 C17,2.5 18.5,3.8 18.5,5.3 C18.5,6.6 17.3,7.5 16.1,7.2 M2.5,15 C2.5,17 3.8,18.5 5.3,18.5 C6.6,18.5 7.5,17.3 7.2,16.1"
        fill="none"
        stroke="currentColor"
        stroke-width="1"
        stroke-linecap="round"
      />
      <polygon points="6.2,6.2 8.4,7.4 7.4,8.4 6.2,6.2" fill="var(--accent)" />
    </svg>
  </span>
</template>

<script setup>
defineProps({
  crown: { type: Boolean, default: false }
})

const CORNERS = ['tl', 'tr', 'bl', 'br']
</script>

<style scoped>
.baroque-frame {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 2;
  color: var(--filigree);
}

.baroque-inner-line {
  position: absolute;
  inset: 4px;
  border: 1px solid var(--border-inner);
}

.baroque-crown {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  width: 112px;
  height: 14px;
  filter: drop-shadow(0 1px 2px rgba(0, 0, 0, 0.5));
}

.baroque-corner {
  position: absolute;
  width: 24px;
  height: 24px;
}

.corner--tl {
  top: -1px;
  left: -1px;
}

.corner--tr {
  top: -1px;
  right: -1px;
  transform: scaleX(-1);
}

.corner--bl {
  bottom: -1px;
  left: -1px;
  transform: scaleY(-1);
}

.corner--br {
  bottom: -1px;
  right: -1px;
  transform: scale(-1, -1);
}
</style>
