import { buildAdminUrl, buildApiUrl, getPrimaryApiBase } from './config.js'

const JWT_KEY = 'jwt_token'
const TURNSTILE_VERIFIED_KEY = 'cfsm_turnstile_verified'

let turnstileEnabled = false
let pendingTurnstileToken = ''
let authRedirectTriggered = false
const turnstileListeners = new Set()

export function getJwtToken() {
  try {
    return localStorage.getItem(JWT_KEY) || ''
  } catch {
    return ''
  }
}

export function clearJwtToken() {
  try {
    localStorage.removeItem(JWT_KEY)
  } catch {
    // ignore
  }
}

export function getTurnstileVerified() {
  try {
    return localStorage.getItem(TURNSTILE_VERIFIED_KEY) || ''
  } catch {
    return ''
  }
}

export function setTurnstileVerified(value) {
  try {
    if (value) {
      localStorage.setItem(TURNSTILE_VERIFIED_KEY, value)
    } else {
      localStorage.removeItem(TURNSTILE_VERIFIED_KEY)
    }
  } catch {
    // ignore
  }
}

export function setTurnstileEnabled(enabled) {
  turnstileEnabled = enabled === true
}

export function setPendingTurnstileToken(token) {
  pendingTurnstileToken = token || ''
}

export function onTurnstileChallengeRequired(fn) {
  turnstileListeners.add(fn)
  return () => turnstileListeners.delete(fn)
}

function notifyTurnstileRequired() {
  for (const fn of turnstileListeners) {
    try {
      fn()
    } catch {
      // ignore
    }
  }
}

export function redirectToAdminLogin() {
  if (authRedirectTriggered) return
  authRedirectTriggered = true
  window.location.href = buildAdminUrl()
}

export class ApiError extends Error {
  constructor(message, status, body) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.body = body
  }
}

export async function apiRequest(path, { method = 'GET', body, base, headers = {}, skipTurnstile = false, turnstileToken } = {}) {
  const url = buildApiUrl(base || getPrimaryApiBase(), path)
  const reqHeaders = { ...headers }

  const jwt = getJwtToken()
  if (jwt) {
    reqHeaders.Authorization = `Bearer ${jwt}`
  }

  if (!skipTurnstile && (turnstileEnabled || turnstileToken)) {
    const token = turnstileToken || pendingTurnstileToken
    const verified = getTurnstileVerified()
    if (token) {
      reqHeaders['X-Turnstile-Token'] = token
    } else if (verified) {
      reqHeaders['X-Turnstile-Verified'] = verified
    }
  }

  const init = {
    method,
    headers: reqHeaders,
    credentials: 'include'
  }

  if (body !== undefined) {
    reqHeaders['Content-Type'] = 'application/json'
    init.body = JSON.stringify(body)
  }

  const res = await fetch(url, init)
  let data = null
  const text = await res.text()
  if (text) {
    try {
      data = JSON.parse(text)
    } catch {
      data = text
    }
  }

  if (data && typeof data === 'object' && data.turnstile_verified) {
    setTurnstileVerified(data.turnstile_verified)
    pendingTurnstileToken = ''
  }

  if (res.status === 401) {
    clearJwtToken()
    throw new ApiError((data && data.error) || 'Unauthorized', 401, data)
  }

  if (res.status === 403) {
    setTurnstileVerified('')
    pendingTurnstileToken = ''
    if (turnstileEnabled) {
      notifyTurnstileRequired()
    }
    throw new ApiError((data && data.error) || 'Forbidden', 403, data)
  }

  if (!res.ok) {
    throw new ApiError((data && data.error) || `HTTP ${res.status}`, res.status, data)
  }

  return data
}
