import { getApiBases, getPrimaryApiBase, buildWsUrl } from './config.js'
import { apiRequest, getJwtToken, setTurnstileEnabled, setTurnstileVerified, getTurnstileVerified } from './http.js'

export const ALLOWED_HISTORY_HOURS = [0.167, 0.5, 1, 6, 12, 24, 48, 96, 168]

let cachedConfig = null
let configPromise = null

export async function getSiteConfig({ turnstileToken } = {}) {
  // Single fetch per page lifecycle; only re-fetch when submitting a Turnstile token
  if (cachedConfig && !turnstileToken) {
    return cachedConfig
  }
  if (configPromise && !turnstileToken) {
    return configPromise
  }

  const verified = getTurnstileVerified()
  const reqOpts = turnstileToken
    ? { turnstileToken }
    : verified
      ? { skipTurnstile: false }
      : { skipTurnstile: true }

  const p = apiRequest('/api/config', reqOpts).then((cfg) => {
    cachedConfig = cfg
    setTurnstileEnabled(cfg?.turnstile_enabled === true)
    if (cfg?.turnstile_verified) {
      setTurnstileVerified(cfg.turnstile_verified)
    }
    return cfg
  })

  if (!turnstileToken) {
    configPromise = p
    try {
      return await p
    } catch (err) {
      configPromise = null
      throw err
    }
  }
  return p
}

export function getCachedSiteConfig() {
  return cachedConfig
}

export function updateCachedThemeOptions(opts) {
  if (cachedConfig && opts && typeof opts === 'object' && !Array.isArray(opts)) {
    cachedConfig = { ...cachedConfig, theme_options: { ...opts } }
  }
}

export async function fetchServers() {
  const bases = getApiBases()
  const results = await Promise.all(
    bases.map(async (base) => {
      const res = await apiRequest('/api/servers', { base })
      const list = Array.isArray(res) ? res : Array.isArray(res?.servers) ? res.servers : []
      return {
        base,
        servers: list.map((s) => ({ ...s, __apiBase: base })),
        stats: res?.stats || null,
        regionStats: res?.regionStats || {},
        sysConfig: res?.sysConfig || {},
        latestReportUpdates: Array.isArray(res?.latestReportUpdates) ? res.latestReportUpdates : []
      }
    })
  )

  const servers = []
  const baseServerIds = new Map()
  const mergedSysConfig = {}
  const mergedRegionStats = {}

  for (const r of results) {
    const ids = []
    for (const srv of r.servers) {
      servers.push(srv)
      if (srv.id) ids.push(srv.id)
    }
    baseServerIds.set(r.base, ids)
    Object.assign(mergedSysConfig, r.sysConfig)
    for (const [k, v] of Object.entries(r.regionStats || {})) {
      mergedRegionStats[k] = (mergedRegionStats[k] || 0) + Number(v || 0)
    }
  }

  servers.sort((a, b) => (Number(a.sort_order) || 0) - (Number(b.sort_order) || 0))

  return {
    servers,
    baseServerIds,
    sysConfig: mergedSysConfig,
    regionStats: mergedRegionStats,
    stats: results.length === 1 ? results[0].stats : null
  }
}

export async function fetchServerDetail(id, base) {
  const targetBase = base || getPrimaryApiBase()
  const data = await apiRequest(`/api/server?id=${encodeURIComponent(id)}`, { base: targetBase })
  return { ...data, __apiBase: targetBase }
}

export async function fetchServerHistory(id, hours = 0.167, base) {
  const safeHours = ALLOWED_HISTORY_HOURS.includes(Number(hours)) ? Number(hours) : 0.167
  const targetBase = base || getPrimaryApiBase()
  const data = await apiRequest(
    `/api/history/all?id=${encodeURIComponent(id)}&hours=${safeHours}`,
    { base: targetBase }
  )
  return Array.isArray(data) ? data : []
}

export async function saveThemeOptions(themeOptions) {
  if (!themeOptions || typeof themeOptions !== 'object' || Array.isArray(themeOptions)) {
    throw new Error('theme_options must be a plain object')
  }
  const res = await apiRequest('/api/theme_options', {
    method: 'POST',
    body: { theme_options: themeOptions }
  })
  updateCachedThemeOptions(res?.theme_options || themeOptions)
  return res
}

export function createServerWs({
  base,
  subscribe = 'all',
  ids = [],
  timeoutMinutes = 0,
  onBatchUpdate,
  onStatusChange
}) {
  let ws = null
  let closedByClient = false
  let retryCount = 0
  let reconnectTimer = null
  let idleTimeoutTimer = null
  let currentIds = Array.isArray(ids) ? [...ids] : []

  const MAX_RETRIES = 8
  const BASE_DELAY_MS = 2000
  const MAX_DELAY_MS = 30000

  function setStatus(status) {
    if (onStatusChange) onStatusChange(status)
  }

  function clearTimers() {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer)
      reconnectTimer = null
    }
    if (idleTimeoutTimer) {
      clearTimeout(idleTimeoutTimer)
      idleTimeoutTimer = null
    }
  }

  function armSessionTimeout() {
    if (idleTimeoutTimer) clearTimeout(idleTimeoutTimer)
    if (Number(timeoutMinutes) > 0) {
      idleTimeoutTimer = setTimeout(() => {
        close('timeout')
      }, Number(timeoutMinutes) * 60 * 1000)
    }
  }

  function sendSubscribe() {
    if (!ws || ws.readyState !== WebSocket.OPEN) return
    if (subscribe === 'all' && currentIds.length > 0) {
      const validIds = currentIds
        .map((id) => String(id))
        .filter((id) => /^[A-Za-z0-9._:-]{1,64}$/.test(id))
        .slice(0, 500)
      if (validIds.length) {
        ws.send(JSON.stringify({ type: 'subscribe', scope: 'all', ids: validIds }))
      }
    }
  }

  function connect() {
    if (closedByClient) return
    clearTimers()
    setStatus('connecting')

    const url = buildWsUrl(base || getPrimaryApiBase(), { subscribe }, getJwtToken())
    try {
      ws = new WebSocket(url)
    } catch {
      scheduleReconnect()
      return
    }

    ws.onopen = () => {
      retryCount = 0
      setStatus('connected')
      sendSubscribe()
      armSessionTimeout()
    }

    ws.onmessage = (evt) => {
      let msg
      try {
        msg = JSON.parse(evt.data)
      } catch {
        return
      }
      if (!msg || typeof msg !== 'object') return
      if (msg.type === 'ping') {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'pong', ts: Date.now() }))
        }
        return
      }
      if (msg.type === 'batchUpdate' && Array.isArray(msg.updates)) {
        if (onBatchUpdate) onBatchUpdate(msg.updates)
      }
    }

    ws.onerror = () => {
      // onclose handles reconnect
    }

    ws.onclose = (ev) => {
      ws = null
      if (closedByClient) return
      // Close code 1008 means invalid subscribe/auth; do not spam reconnect
      if (ev.code === 1008 || ev.code === 4401 || ev.code === 4403) {
        setStatus('closed')
        return
      }
      scheduleReconnect()
    }
  }

  function scheduleReconnect() {
    if (closedByClient) return
    if (retryCount >= MAX_RETRIES) {
      setStatus('disconnected')
      return
    }
    const delay = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * Math.pow(2, retryCount))
    retryCount += 1
    setStatus('reconnecting')
    reconnectTimer = setTimeout(() => {
      connect()
    }, delay)
  }

  function updateIds(nextIds) {
    currentIds = Array.isArray(nextIds) ? [...nextIds] : []
    sendSubscribe()
  }

  function close(reason = 'closed') {
    closedByClient = true
    clearTimers()
    if (ws) {
      try {
        ws.close(1000, reason)
      } catch {
        // ignore
      }
      ws = null
    }
    setStatus(reason)
  }

  connect()

  return {
    updateIds,
    close,
    reconnect() {
      closedByClient = false
      retryCount = 0
      connect()
    }
  }
}
