<template>
  <div class="turnstile-overlay">
    <div class="turnstile-card">
      <div class="turnstile-ornament">✦ STAND GATE ✦</div>
      <h2 class="turnstile-title">{{ t(lang, 'turnstileTitle') }}</h2>
      <p class="turnstile-desc">{{ t(lang, 'turnstileDesc') }}</p>
      <div ref="widgetRef" class="turnstile-widget" />
      <p v-if="errorMsg" class="turnstile-error">{{ errorMsg }}</p>
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { t } from '../utils/i18n.js'

const props = defineProps({
  siteKey: { type: String, required: true },
  lang: { type: String, default: 'zh' }
})

const emit = defineEmits(['verified'])

const widgetRef = ref(null)
const errorMsg = ref('')
let widgetId = null

function loadScript() {
  return new Promise((resolve, reject) => {
    if (window.turnstile) {
      resolve(window.turnstile)
      return
    }
    const existing = document.querySelector('script[data-cfsm-turnstile]')
    if (existing) {
      existing.addEventListener('load', () => resolve(window.turnstile), { once: true })
      existing.addEventListener('error', reject, { once: true })
      return
    }
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.defer = true
    s.dataset.cfsmTurnstile = '1'
    s.onload = () => resolve(window.turnstile)
    s.onerror = () => reject(new Error('Failed to load Turnstile'))
    document.head.appendChild(s)
  })
}

onMounted(async () => {
  try {
    const ts = await loadScript()
    if (!widgetRef.value || !ts) return
    widgetId = ts.render(widgetRef.value, {
      sitekey: props.siteKey,
      theme: document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark',
      callback: (token) => {
        errorMsg.value = ''
        emit('verified', token)
      },
      'error-callback': () => {
        errorMsg.value = 'Turnstile challenge failed. Retrying…'
      }
    })
  } catch (err) {
    errorMsg.value = err?.message || 'Turnstile load error'
  }
})

onBeforeUnmount(() => {
  if (widgetId !== null && window.turnstile) {
    try {
      window.turnstile.remove(widgetId)
    } catch {
      // ignore
    }
  }
})
</script>

<style scoped>
.turnstile-overlay {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgba(10, 5, 18, 0.86);
  backdrop-filter: blur(8px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.turnstile-card {
  width: 100%;
  max-width: 400px;
  background: var(--bg-panel);
  border: 1.5px solid var(--gold);
  padding: 28px 24px;
  text-align: center;
  clip-path: polygon(14px 0, 100% 0, 100% calc(100% - 14px), calc(100% - 14px) 100%, 0 100%, 0 14px);
}

.turnstile-ornament {
  font-family: var(--font-display);
  color: var(--gold);
  font-size: 12px;
  letter-spacing: 0.2em;
  margin-bottom: 10px;
}

.turnstile-title {
  font-family: var(--font-display);
  color: var(--ink) !important;
  font-size: 20px;
  margin: 0 0 8px;
}

.turnstile-desc {
  color: var(--ink-muted);
  font-size: 13px;
  margin: 0 0 18px;
}

.turnstile-widget {
  display: flex;
  justify-content: center;
  min-height: 68px;
}

.turnstile-error {
  color: var(--crimson);
  font-size: 12px;
  margin-top: 12px;
}
</style>
