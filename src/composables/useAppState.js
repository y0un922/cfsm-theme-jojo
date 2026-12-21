import { ref, readonly } from 'vue'
import { getSiteConfig, saveThemeOptions } from '../utils/api.js'
import { getTurnstileVerified, onTurnstileChallengeRequired, redirectToAdminLogin, setPendingTurnstileToken } from '../utils/http.js'
import { resolveLang } from '../utils/i18n.js'
import { PALETTE_IDS } from '../utils/palettes.js'

const LOCAL_PALETTE_KEY = 'cfsm_jojo_palette'
const LOCAL_LANG_KEY = 'cfsm_jojo_lang'

const siteConfig = ref(null)
const configLoaded = ref(false)
const configError = ref('')
const lang = ref('zh')
const palette = ref('vento')
const shiftFlash = ref(false)
const turnstileRequired = ref(false)
const privateRedirecting = ref(false)
const saveToast = ref('')

let initPromise = null
let flashTimer = null
let toastTimer = null

function applyPaletteToDom(id) {
  const safe = PALETTE_IDS.has(id) ? id : 'vento'
  palette.value = safe
  document.documentElement.setAttribute('data-palette', safe)
  document.documentElement.setAttribute('data-theme', safe === 'gallery' ? 'light' : 'dark')
}

function resolveInitialPalette(cfg) {
  const serverOpt = cfg?.theme_options?.palette
  if (typeof serverOpt === 'string' && PALETTE_IDS.has(serverOpt)) {
    return serverOpt
  }
  try {
    const local = localStorage.getItem(LOCAL_PALETTE_KEY)
    if (local && PALETTE_IDS.has(local)) return local
  } catch {
    // ignore
  }
  const pref = cfg?.preferred_theme || 'auto'
  if (pref === 'light') return 'gallery'
  if (pref === 'dark') return 'vento'
  if (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches) {
    return 'gallery'
  }
  return 'vento'
}

function resolveInitialLang(cfg) {
  try {
    const local = localStorage.getItem(LOCAL_LANG_KEY)
    if (local === 'zh' || local === 'en') return local
  } catch {
    // ignore
  }
  return resolveLang(cfg?.default_language)
}

onTurnstileChallengeRequired(() => {
  if (siteConfig.value?.turnstile_enabled === true) {
    turnstileRequired.value = true
  }
})

export async function initAppConfig() {
  if (configLoaded.value && siteConfig.value) return siteConfig.value
  if (initPromise) return initPromise

  initPromise = (async () => {
    configError.value = ''
    try {
      const cfg = await getSiteConfig()
      siteConfig.value = cfg
      configLoaded.value = true

      if (cfg?.site_title) {
        document.title = cfg.site_title
      }

      applyPaletteToDom(resolveInitialPalette(cfg))
      lang.value = resolveInitialLang(cfg)
      document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en'

      // Private site without auth => redirect to /admin#/admin
      if (cfg?.is_public !== true && cfg?.authorization !== true) {
        privateRedirecting.value = true
        redirectToAdminLogin()
        return cfg
      }

      // Turnstile gate check (strictly driven by turnstile_enabled)
      if (cfg?.turnstile_enabled === true && cfg?.verified !== true && !getTurnstileVerified()) {
        turnstileRequired.value = true
      } else {
        turnstileRequired.value = false
      }

      return cfg
    } catch (err) {
      configError.value = err?.message || 'Failed to load /api/config'
      initPromise = null
      throw err
    }
  })()

  return initPromise
}

export async function completeTurnstileVerification(token) {
  setPendingTurnstileToken(token)
  const cfg = await getSiteConfig({ turnstileToken: token })
  siteConfig.value = cfg
  if (cfg?.verified === true || cfg?.turnstile_verified || getTurnstileVerified()) {
    turnstileRequired.value = false
  }
  return cfg
}

export async function selectPalette(nextId) {
  if (!PALETTE_IDS.has(nextId) || nextId === palette.value) return

  // Iconic JoJo Araki Color Shift flash
  shiftFlash.value = true
  if (flashTimer) clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    shiftFlash.value = false
  }, 340)

  applyPaletteToDom(nextId)
  try {
    localStorage.setItem(LOCAL_PALETTE_KEY, nextId)
  } catch {
    // ignore
  }

  // Persist to server theme_options when logged in (per CFSM Section 4)
  if (siteConfig.value?.authorization === true) {
    try {
      const currentOpts =
        siteConfig.value?.theme_options &&
        typeof siteConfig.value.theme_options === 'object' &&
        !Array.isArray(siteConfig.value.theme_options)
          ? siteConfig.value.theme_options
          : {}
      await saveThemeOptions({ ...currentOpts, palette: nextId })
      showToast('saved')
    } catch {
      // keep local selection even if write fails
    }
  }
}

export function toggleLang() {
  lang.value = lang.value === 'zh' ? 'en' : 'zh'
  document.documentElement.lang = lang.value === 'zh' ? 'zh-CN' : 'en'
  try {
    localStorage.setItem(LOCAL_LANG_KEY, lang.value)
  } catch {
    // ignore
  }
}

function showToast(msg) {
  saveToast.value = msg
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    saveToast.value = ''
  }, 2400)
}

export function useAppState() {
  return {
    siteConfig: readonly(siteConfig),
    configLoaded: readonly(configLoaded),
    configError: readonly(configError),
    lang: readonly(lang),
    palette: readonly(palette),
    shiftFlash: readonly(shiftFlash),
    turnstileRequired: readonly(turnstileRequired),
    privateRedirecting: readonly(privateRedirecting),
    saveToast: readonly(saveToast),
    initAppConfig,
    completeTurnstileVerification,
    selectPalette,
    toggleLang
  }
}
