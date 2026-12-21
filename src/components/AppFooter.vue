<template>
  <footer class="jojo-footer jojo-harlequin-bar">
    <div class="footer-trim" aria-hidden="true" />
    <div class="footer-inner">
      <div class="footer-left">
        <MenacingMark variant="tbc" />
        <span class="footer-palette-name">
          <span class="foot-gem" aria-hidden="true">◆</span>
          {{ activePaletteLabel }}
        </span>
      </div>

      <div class="footer-right">
        <a
          href="https://github.com/huilang-me/CF-Server-Monitor/"
          target="_blank"
          rel="noopener noreferrer"
          class="powered-link"
          :title="versionTitle"
        >
          Powered by CF Server Monitor
        </a>
        <a :href="adminHref" class="admin-foot-link">{{ t(lang, 'admin') }}</a>
      </div>
    </div>
  </footer>
</template>

<script setup>
import { computed } from 'vue'
import MenacingMark from './MenacingMark.vue'
import { useAppState } from '../composables/useAppState.js'
import { PALETTES } from '../utils/palettes.js'
import { buildAdminUrl } from '../utils/config.js'
import { t } from '../utils/i18n.js'

const { siteConfig, lang, palette } = useAppState()

const versionTitle = computed(() => {
  const v = siteConfig.value?.version
  return v ? `CF Server Monitor ${v}` : 'CF Server Monitor'
})

const adminHref = computed(() => buildAdminUrl())

const activePaletteLabel = computed(() => {
  const p = PALETTES.find((x) => x.id === palette.value)
  if (!p) return ''
  return `${lang.value === 'zh' ? p.nameZh : p.nameEn} · ${p.subtitle}`
})
</script>

<style scoped>
.jojo-footer {
  margin-top: 44px;
  border-top: 2px solid #c9a64c;
  backdrop-filter: blur(10px);
}

.footer-trim {
  height: 2px;
  background: linear-gradient(90deg, transparent 0%, #c9a64c 14%, #e6007e 50%, #c9a64c 86%, transparent 100%);
  opacity: 0.72;
}

.footer-inner {
  max-width: 1520px;
  margin: 0 auto;
  padding: 15px 20px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.footer-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.footer-palette-name {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--header-muted);
}

.foot-gem {
  font-size: 8px;
  color: #e6007e;
}

.footer-right {
  display: flex;
  align-items: center;
  gap: 16px;
  font-size: 12.5px;
}

.powered-link {
  color: #f3cf6b;
  text-decoration: none;
  font-weight: 700;
}

.powered-link:hover {
  text-decoration: underline;
}

.admin-foot-link {
  color: var(--header-muted);
  text-decoration: none;
}

.admin-foot-link:hover {
  color: #f3cf6b;
}
</style>
