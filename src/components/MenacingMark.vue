<template>
  <!-- Iconic stylized JoJo menacing katakana ゴゴゴ -->
  <svg
    v-if="variant === 'menacing'"
    viewBox="0 0 64 26"
    class="jojo-menacing"
    aria-hidden="true"
  >
    <g fill="currentColor" stroke="var(--bg-canvas)" stroke-width="1.3" paint-order="stroke">
      <g transform="translate(2, 5) rotate(-10) scale(0.86)">
        <path d="M2,2 L16,1 L15,15 L2,16 L2,12 L11,11.5 L11.5,5 L2,5.5 Z" />
        <path d="M18,0 L21,4 L19,5.5 L16,1.5 Z M21,2.5 L24,6.5 L22,8 L19,4 Z" />
      </g>
      <g transform="translate(23, 2) rotate(-6) scale(0.95)">
        <path d="M2,2 L16,1 L15,15 L2,16 L2,12 L11,11.5 L11.5,5 L2,5.5 Z" />
        <path d="M18,0 L21,4 L19,5.5 L16,1.5 Z M21,2.5 L24,6.5 L22,8 L19,4 Z" />
      </g>
      <g transform="translate(45, 7) rotate(-12) scale(0.74)">
        <path d="M2,2 L16,1 L15,15 L2,16 L2,12 L11,11.5 L11.5,5 L2,5.5 Z" />
        <path d="M18,0 L21,4 L19,5.5 L16,1.5 Z M21,2.5 L24,6.5 L22,8 L19,4 Z" />
      </g>
    </g>
  </svg>

  <!-- Golden Wind Passione Ladybug Medallion (inspired by official GW logo "O") -->
  <svg
    v-else-if="variant === 'ladybug'"
    viewBox="0 0 42 42"
    class="jojo-ladybug"
    aria-hidden="true"
  >
    <circle cx="21" cy="21" r="19" fill="#13091f" stroke="var(--accent)" stroke-width="2.2" />
    <circle cx="21" cy="21" r="16" fill="none" stroke="var(--gold)" stroke-width="1" stroke-dasharray="2.5 2" opacity="0.85" />
    <!-- Ladybug head -->
    <path d="M15.5,14.5 C15.5,10.5 26.5,10.5 26.5,14.5 Z" fill="var(--accent)" />
    <path d="M17.5,11.5 L15,8.5 M24.5,11.5 L27,8.5" stroke="var(--gold)" stroke-width="1.3" stroke-linecap="round" />
    <!-- Wing shells -->
    <path d="M20.3,15.2 C13,15.5 10.8,22.5 12.6,28.8 C14,32.5 18,34 20.3,34 Z" fill="var(--accent)" />
    <path d="M21.7,15.2 C29,15.5 31.2,22.5 29.4,28.8 C28,32.5 24,34 21.7,34 Z" fill="var(--accent)" />
    <!-- Gold seam & spots -->
    <line x1="21" y1="14.8" x2="21" y2="34.2" stroke="var(--gold)" stroke-width="1.2" />
    <circle cx="16.2" cy="20.5" r="1.9" fill="#13091f" />
    <circle cx="16.8" cy="27.2" r="2.1" fill="#13091f" />
    <circle cx="25.8" cy="20.5" r="1.9" fill="#13091f" />
    <circle cx="25.2" cy="27.2" r="2.1" fill="#13091f" />
    <circle cx="19.5" cy="12.6" r="0.9" fill="var(--gold)" />
    <circle cx="22.5" cy="12.6" r="0.9" fill="var(--gold)" />
  </svg>

  <!-- Passione Stand Arrow Crest -->
  <svg
    v-else-if="variant === 'arrow'"
    viewBox="0 0 36 36"
    class="jojo-arrow-crest"
    aria-hidden="true"
  >
    <polygon points="18,2 33,18 18,34 3,18" fill="none" stroke="var(--gold)" stroke-width="1.4" />
    <polygon points="18,6 28,18 18,30 8,18" fill="var(--accent)" fill-opacity="0.24" stroke="var(--gold)" stroke-width="0.9" />
    <path d="M18,8 L23,18 L20,18 L20,27 L16,27 L16,18 L13,18 Z" fill="var(--gold)" />
    <circle cx="18" cy="15.5" r="1.6" fill="var(--bg-canvas)" />
  </svg>

  <!-- ASBR-style Baroque Section Title Wing -->
  <svg
    v-else-if="variant === 'wing'"
    viewBox="0 0 46 14"
    class="jojo-wing"
    aria-hidden="true"
  >
    <path
      d="M2,7 C10,2 18,2 25,6 C30,9 36,9 43,7 M10,10 C18,12 27,11 35,7"
      fill="none"
      stroke="currentColor"
      stroke-width="1.4"
      stroke-linecap="round"
    />
    <polygon points="41,7 44,5 46,7 44,9" fill="var(--accent)" />
    <circle cx="6" cy="7" r="1.4" fill="currentColor" />
  </svg>

  <!-- Iconic JoJo "To Be Continued" Arrowhead -->
  <svg
    v-else
    viewBox="0 0 176 30"
    class="jojo-tbc-arrow"
    aria-hidden="true"
  >
    <path
      d="M19,2 L174,2 L166,28 L19,28 L2,15 Z"
      fill="#160d24"
      stroke="#e8c15a"
      stroke-width="1.6"
    />
    <path
      d="M22,5 L169,5 L163,25 L22,25 L8,15 Z"
      fill="none"
      stroke="#e6007e"
      stroke-width="0.9"
      opacity="0.85"
    />
    <text
      x="92"
      y="16"
      text-anchor="middle"
      dominant-baseline="central"
      font-family="Cinzel, Georgia, serif"
      font-size="11.5"
      font-weight="800"
      font-style="italic"
      fill="#f8de87"
      letter-spacing="0.06em"
    >
      To Be Continued
    </text>
  </svg>
</template>

<script setup>
defineProps({
  variant: { type: String, default: 'menacing' } // 'menacing' | 'ladybug' | 'arrow' | 'wing' | 'tbc'
})
</script>

<style scoped>
.jojo-menacing {
  width: 44px;
  height: 18px;
  display: inline-block;
  vertical-align: middle;
}

.jojo-ladybug {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
  filter: drop-shadow(0 2px 6px rgba(230, 0, 126, 0.35));
}

.jojo-arrow-crest {
  width: 34px;
  height: 34px;
  flex-shrink: 0;
}

.jojo-wing {
  width: 42px;
  height: 13px;
  display: inline-block;
  flex-shrink: 0;
}

.jojo-tbc-arrow {
  width: 158px;
  height: 27px;
  display: inline-block;
  flex-shrink: 0;
}
</style>
