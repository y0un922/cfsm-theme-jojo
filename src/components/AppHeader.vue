<template>
  <header class="jojo-header jojo-harlequin-bar">
    <div class="header-inner">
      <div class="brand-area" @click="goHome">
        <MenacingMark variant="ladybug" />
        <div class="brand-copy">
          <h1 class="site-title">{{ title }}</h1>
          <div class="ws-pill" :class="`ws--${wsStatus}`">
            <span class="arrow-lead" aria-hidden="true">—</span>
            <span class="ws-dot" />
            <span>{{ wsLabel }}</span>
            <MenacingMark v-if="wsStatus === 'connected'" variant="menacing" class="ws-menacing" />
            <span class="arrow-tail" aria-hidden="true">→</span>
            <button
              v-if="wsStatus === 'disconnected' || wsStatus === 'timeout'"
              type="button"
              class="ws-retry"
              @click.stop="$emit('reconnect')"
            >
              {{ t(lang, 'reconnect') }}
            </button>
          </div>
        </div>
      </div>

      <div class="header-controls">
        <!-- Araki Color Shift Palette Bar -->
        <div class="palette-bar" :title="activePaletteTooltip">
          <span class="palette-tag">
            <span class="palette-gem" aria-hidden="true">◆</span>
            {{ t(lang, 'paletteLabel') }}
          </span>
          <div class="swatch-group">
            <button
              v-for="p in PALETTES"
              :key="p.id"
              type="button"
              class="swatch-btn"
              :class="{ 'is-active': palette === p.id }"
              :title="`${lang === 'zh' ? p.nameZh : p.nameEn} (${p.subtitle})`"
              :aria-label="lang === 'zh' ? p.nameZh : p.nameEn"
              @click="selectPalette(p.id)"
            >
              <span
                class="swatch-tri"
                :style="{
                  background: `linear-gradient(135deg, ${p.swatches[0]} 0 38%, ${p.swatches[1]} 38% 70%, ${p.swatches[2]} 70% 100%)`
                }"
              />
            </button>
          </div>
        </div>

        <button type="button" class="ctrl-btn" @click="toggleLang">
          {{ lang === 'zh' ? 'EN' : '中文' }}
        </button>

        <a :href="adminHref" class="ctrl-btn ctrl-btn--magenta">
          {{ t(lang, 'admin') }}
        </a>
      </div>
    </div>

    <!-- Official Golden Wind double hairline trim -->
    <div class="header-trim" aria-hidden="true" />

    <div v-if="saveToast" class="save-toast">
      ✦ {{ t(lang, 'savedToServer') }}
    </div>
  </header>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import MenacingMark from './MenacingMark.vue'
import { useAppState } from '../composables/useAppState.js'
import { PALETTES } from '../utils/palettes.js'
import { buildAdminUrl } from '../utils/config.js'
import { t } from '../utils/i18n.js'

const props = defineProps({
  wsStatus: { type: String, default: 'connecting' }
})

defineEmits(['reconnect'])

const router = useRouter()
const { siteConfig, lang, palette, saveToast, selectPalette, toggleLang } = useAppState()

const title = computed(() => siteConfig.value?.site_title || 'CF Server Monitor')
const adminHref = computed(() => buildAdminUrl())

const activePaletteTooltip = computed(() => {
  const p = PALETTES.find((x) => x.id === palette.value)
  if (!p) return t(lang.value, 'paletteLabel')
  return `${t(lang.value, 'paletteLabel')}: ${lang.value === 'zh' ? p.nameZh : p.nameEn}`
})

const wsLabel = computed(() => {
  const map = {
    connected: 'wsConnected',
    connecting: 'wsConnecting',
    reconnecting: 'wsReconnecting',
    paused: 'wsPaused',
    timeout: 'wsTimeout',
    disconnected: 'wsDisconnected',
    closed: 'wsPaused'
  }
  return t(lang.value, map[props.wsStatus] || 'wsConnecting')
})

function goHome() {
  router.push('/')
}
</script>

<style scoped>
.jojo-header {
  position: sticky;
  top: 0;
  z-index: 30;
  backdrop-filter: blur(12px);
  border-bottom: 2px solid #c9a64c;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.45);
}

.header-trim {
  height: 2px;
  background: linear-gradient(90deg, transparent 0%, #c9a64c 14%, #e6007e 50%, #c9a64c 86%, transparent 100%);
  opacity: 0.78;
}

.header-inner {
  max-width: 1520px;
  margin: 0 auto;
  padding: 10px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.brand-area {
  display: flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}

.brand-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.site-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 21px;
  font-weight: 900;
  color: #f8de87 !important;
  letter-spacing: 0.06em;
  line-height: 1.12;
  text-shadow:
    0 2px 0 #12081e,
    1px 1px 0 #12081e,
    -1px -1px 0 #12081e,
    0 0 14px rgba(230, 0, 126, 0.32);
}

.ws-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--header-muted);
}

.arrow-lead,
.arrow-tail {
  color: #e6007e;
  font-weight: 800;
  font-size: 11px;
}

.ws-dot {
  width: 7px;
  height: 7px;
  transform: rotate(45deg);
  background: var(--header-muted);
}

.ws--connected .ws-dot {
  background: #36e29c;
  box-shadow: 0 0 8px #36e29c;
}

.ws--connecting .ws-dot,
.ws--reconnecting .ws-dot {
  background: #e8c15a;
}

.ws--disconnected .ws-dot,
.ws--timeout .ws-dot {
  background: #ff335c;
}

.ws-menacing {
  width: 28px;
  height: 12px;
  color: #ff36a3;
}

.ws-retry {
  margin-left: 4px;
  padding: 1px 7px;
  font-size: 11px;
  border: 1px solid #e8c15a;
  background: transparent;
  color: #e8c15a;
  cursor: pointer;
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.palette-bar {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 14px;
  background: rgba(20, 13, 34, 0.9);
  border: 1px solid rgba(232, 193, 90, 0.65);
  box-shadow: inset 0 0 0 2px rgba(232, 193, 90, 0.14);
}

.palette-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: #f3cf6b;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.palette-gem {
  font-size: 9px;
  color: #e6007e;
}

.swatch-group {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.swatch-btn {
  width: 16px;
  height: 16px;
  padding: 1px;
  border: 1.5px solid rgba(232, 193, 90, 0.36);
  background: transparent;
  cursor: pointer;
  transform: rotate(45deg);
  transition: border-color 0.2s, transform 0.2s, box-shadow 0.2s;
  display: flex;
  align-items: center;
  justify-content: center;
}

.swatch-btn:hover {
  border-color: #f8de87;
  transform: rotate(45deg) scale(1.14);
}

.swatch-btn.is-active {
  border-color: #f8de87;
  box-shadow: 0 0 0 2px rgba(230, 0, 126, 0.65);
}

.swatch-tri {
  width: 100%;
  height: 100%;
  display: block;
}

.ctrl-btn {
  padding: 6px 13px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--header-ink);
  background: rgba(24, 16, 40, 0.85);
  border: 1px solid rgba(232, 193, 90, 0.45);
  text-decoration: none;
  cursor: pointer;
  letter-spacing: 0.03em;
  transition: border-color 0.2s, color 0.2s, background-color 0.2s;
}

.ctrl-btn:hover {
  border-color: #f8de87;
  color: #f8de87;
}

.ctrl-btn--magenta {
  background: #e6007e;
  border-color: #f3cf6b;
  color: #ffffff;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.22);
}

.ctrl-btn--magenta:hover {
  background: #ff1a95;
  border-color: #fff0b3;
  color: #ffffff;
}

.save-toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  padding: 8px 14px;
  background: var(--bg-panel-solid);
  border: 1.5px solid var(--gold);
  color: var(--gold);
  font-size: 12.5px;
  z-index: 50;
  box-shadow: 0 6px 20px rgba(0, 0, 0, 0.45);
}

@media (max-width: 640px) {
  .header-inner {
    padding: 10px 14px;
  }

  .site-title {
    font-size: 17px;
  }

  .palette-tag {
    display: none;
  }
}
</style>
