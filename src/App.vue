<template>
  <div class="jojo-root" :class="{ 'is-shifting': shiftFlash }">
    <!-- Built-in JoJo Vento Aureo / Official GW Champagne Backdrop (auto-yields if admin sets custom_bg) -->
    <div
      v-if="!hasAdminCustomBg"
      class="jojo-backdrop"
      :class="`backdrop--${palette}`"
      :style="backdropStyle"
      aria-hidden="true"
    >
      <div class="jojo-backdrop__veil" />
      <div class="jojo-backdrop__lattice" />
    </div>

    <!-- Stone Ocean / Official Portal Editorial Vertical Edge Typography (ultra-wide viewports only) -->
    <div class="edge-rail edge-rail--left" aria-hidden="true">
      <span>JOJO&apos;S BIZARRE MONITOR &nbsp;◆&nbsp; VENTO AUREO</span>
    </div>
    <div class="edge-rail edge-rail--right" aria-hidden="true">
      <span>STAND TELEMETRY &nbsp;◆&nbsp; PASSIONE NETWORK</span>
    </div>

    <!-- Araki Color Shift brief chromatic accent wash -->
    <div v-if="shiftFlash" class="araki-shift-veil" aria-hidden="true" />

    <div v-if="privateRedirecting" class="boot-gate">
      <MenacingMark variant="ladybug" />
      <p>{{ t(lang, 'privateRedirect') }}</p>
    </div>

    <div v-else-if="configError" class="boot-gate boot-gate--error">
      <p>{{ t(lang, 'loadError') }}: {{ configError }}</p>
      <button type="button" class="boot-retry" @click="retryBoot">
        {{ t(lang, 'retry') }}
      </button>
    </div>

    <template v-else-if="configLoaded">
      <TurnstileGate
        v-if="turnstileRequired && siteConfig?.turnstile_site_key"
        :site-key="siteConfig.turnstile_site_key"
        :lang="lang"
        @verified="onTurnstileVerified"
      />
      <router-view />
    </template>

    <div v-else class="boot-gate">
      <MenacingMark variant="menacing" class="boot-menacing" />
      <p>{{ t(lang, 'loading') }}</p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import MenacingMark from './components/MenacingMark.vue'
import TurnstileGate from './components/TurnstileGate.vue'
import { useAppState } from './composables/useAppState.js'
import { t } from './utils/i18n.js'
import ventoBgUrl from './assets/jojo-vento-bg.webp'
import galleryBgUrl from './assets/jojo-gallery-bg.webp'

const {
  siteConfig,
  configLoaded,
  configError,
  lang,
  palette,
  shiftFlash,
  turnstileRequired,
  privateRedirecting,
  initAppConfig,
  completeTurnstileVerification
} = useAppState()

const hasAdminCustomBg = ref(false)

const backdropStyle = computed(() => {
  const img = palette.value === 'gallery' ? galleryBgUrl : ventoBgUrl
  return { backgroundImage: `url('${img}')` }
})

async function onTurnstileVerified(token) {
  try {
    await completeTurnstileVerification(token)
  } catch {
    // stay on gate if verify failed
  }
}

function retryBoot() {
  initAppConfig().catch(() => {})
}

onMounted(() => {
  // Respect CFSM admin-injected custom background image on body
  const bodyBg = getComputedStyle(document.body).backgroundImage
  if (bodyBg && bodyBg !== 'none' && /url\(/i.test(bodyBg)) {
    hasAdminCustomBg.value = true
  }
  initAppConfig().catch(() => {})
})
</script>

<style scoped>
.jojo-root {
  min-height: 100vh;
  position: relative;
  z-index: 1;
}

.jojo-backdrop {
  position: fixed;
  inset: 0;
  z-index: -2;
  background-size: cover;
  background-position: center top;
  background-repeat: no-repeat;
  pointer-events: none;
  transition: filter 0.35s ease, opacity 0.3s ease;
}

.jojo-backdrop.backdrop--vento {
  filter: saturate(1.16) contrast(1.06);
}

.jojo-backdrop.backdrop--theworld {
  filter: hue-rotate(88deg) saturate(1.25) contrast(1.08);
}

.jojo-backdrop.backdrop--morioh {
  filter: hue-rotate(-46deg) saturate(1.38) brightness(1.06);
}

.jojo-backdrop.backdrop--stoneocean {
  filter: hue-rotate(158deg) saturate(1.2) contrast(1.06);
}

.jojo-backdrop.backdrop--crimson {
  filter: hue-rotate(-86deg) saturate(1.42) brightness(0.92);
}

.jojo-backdrop.backdrop--gallery {
  filter: saturate(0.88) brightness(1.04);
}

.jojo-backdrop__veil {
  position: absolute;
  inset: 0;
  background: var(--backdrop-veil);
}

/* Subtle repeating Golden Wind diamond wallpaper over canvas */
.jojo-backdrop__lattice {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(60deg, var(--diamond-fill) 25%, transparent 25.5%, transparent 75%, var(--diamond-fill) 75%, var(--diamond-fill)),
    linear-gradient(120deg, var(--diamond-fill) 25%, transparent 25.5%, transparent 75%, var(--diamond-fill) 75%, var(--diamond-fill)),
    linear-gradient(60deg, var(--diamond-fill) 25%, transparent 25.5%, transparent 75%, var(--diamond-fill) 75%, var(--diamond-fill)),
    linear-gradient(120deg, var(--diamond-fill) 25%, transparent 25.5%, transparent 75%, var(--diamond-fill) 75%, var(--diamond-fill));
  background-size: 36px 62px;
  background-position: 0 0, 0 0, 18px 31px, 18px 31px;
  opacity: 0.72;
}

/* Official Stone Ocean-inspired vertical hollow-stroke edge typography */
.edge-rail {
  position: fixed;
  top: 76px;
  bottom: 24px;
  z-index: 0;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
  writing-mode: vertical-rl;
  font-family: var(--font-display);
  font-size: 30px;
  font-weight: 800;
  letter-spacing: 0.18em;
  color: transparent;
  -webkit-text-stroke: 1px var(--edge-stroke);
  user-select: none;
  white-space: nowrap;
  overflow: hidden;
}

.edge-rail--left {
  left: 10px;
  transform: rotate(180deg);
}

.edge-rail--right {
  right: 10px;
}

@media (max-width: 1680px) {
  .edge-rail {
    display: none;
  }
}

.araki-shift-veil {
  position: fixed;
  inset: 0;
  z-index: 100;
  pointer-events: none;
  background: radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--accent) 44%, transparent), color-mix(in srgb, var(--gold) 24%, transparent));
  mix-blend-mode: screen;
  animation: araki-flash 0.34s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}

@keyframes araki-flash {
  0% {
    opacity: 0.9;
  }
  100% {
    opacity: 0;
  }
}

.boot-gate {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: var(--ink-muted);
  padding: 24px;
  text-align: center;
}

.boot-gate--error {
  color: var(--crimson);
}

.boot-menacing {
  width: 64px;
  height: 26px;
  color: var(--accent);
}

.boot-retry {
  padding: 7px 18px;
  border: 1px solid var(--gold);
  background: transparent;
  color: var(--gold);
  font-weight: 700;
  cursor: pointer;
}
</style>
