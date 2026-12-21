export function getApiBases() {
  const meta = document.querySelector('meta[name="apiBase"]')
  const raw = meta?.getAttribute('content')?.trim() || ''
  if (!raw) {
    return [window.location.origin]
  }
  const list = raw
    .split(',')
    .map((s) => s.trim().replace(/\/+$/, ''))
    .filter((s) => /^https?:\/\//i.test(s))
  return list.length ? [...new Set(list)] : [window.location.origin]
}

export function getPrimaryApiBase() {
  return getApiBases()[0]
}

export function isCrossOriginBase(base) {
  try {
    return new URL(base).origin !== window.location.origin
  } catch {
    return false
  }
}

export function buildApiUrl(base, path) {
  const cleanBase = (base || getPrimaryApiBase()).replace(/\/+$/, '')
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  return `${cleanBase}${cleanPath}`
}

export function buildStaticAssetUrl(path) {
  const cleanPath = path.startsWith('/') ? path : `/${path}`
  const primary = getPrimaryApiBase()
  if (isCrossOriginBase(primary)) {
    return `${primary}${cleanPath}`
  }
  return cleanPath
}

export function buildAdminUrl() {
  const primary = getPrimaryApiBase()
  if (isCrossOriginBase(primary)) {
    return `${primary}/admin#/admin`
  }
  return '/admin#/admin'
}

export function buildWsUrl(base, params = {}, jwtToken = '') {
  const origin = (base || getPrimaryApiBase()).replace(/\/+$/, '')
  const wsOrigin = origin.replace(/^http/i, (m) => (m.toLowerCase() === 'https' ? 'wss' : 'ws'))
  const qs = new URLSearchParams()
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      qs.set(k, String(v))
    }
  }
  // Same-origin uses cfsm_auth Cookie; cross-origin passes token query param
  if (jwtToken && isCrossOriginBase(origin)) {
    qs.set('token', jwtToken)
  }
  return `${wsOrigin}/api/ws?${qs.toString()}`
}
