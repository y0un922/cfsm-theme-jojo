import { buildStaticAssetUrl } from './config.js'

export const GIB = 1024 ** 3
export const MIB = 1024 ** 2
export const ONLINE_THRESHOLD_MS = 5 * 60 * 1000

export function isServerOnline(server, now = Date.now()) {
  if (!server) return false
  if (typeof server.is_online === 'boolean') return server.is_online
  const last = Number(server.last_updated || server.timestamp || 0)
  if (!last) return false
  return now - last <= ONLINE_THRESHOLD_MS
}

export function parseTrafficLimitGiB(raw) {
  if (raw === null || raw === undefined || raw === '') return 0
  const str = String(raw).trim().toUpperCase()
  if (!str) return 0
  const m = str.match(/^([0-9]+(?:\.[0-9]+)?)\s*(TB|TIB|GB|GIB|MB|MIB)?$/)
  if (!m) {
    const n = Number(str)
    return Number.isFinite(n) && n > 0 ? n : 0
  }
  const val = Number(m[1])
  const unit = m[2] || 'GB'
  if (unit === 'TB' || unit === 'TIB') return val * 1024
  if (unit === 'MB' || unit === 'MIB') return val / 1024
  return val
}

export function getTrafficCalcType(raw) {
  const t = String(raw || 'total').trim().toLowerCase()
  if (t === 'ul' || t === 'up' || t === 'tx' || t === 'out') return 'ul'
  if (t === 'dl' || t === 'down' || t === 'rx' || t === 'in') return 'dl'
  if (t === 'max') return 'max'
  return 'total'
}

export function calcTrafficCycle(server, now = new Date()) {
  const rxBytes = Math.max(0, Number(server?.net_rx_monthly) || 0)
  const txBytes = Math.max(0, Number(server?.net_tx_monthly) || 0)
  const calcType = getTrafficCalcType(server?.traffic_calc_type)

  let usedBytes = rxBytes + txBytes
  if (calcType === 'ul') usedBytes = txBytes
  else if (calcType === 'dl') usedBytes = rxBytes
  else if (calcType === 'max') usedBytes = Math.max(rxBytes, txBytes)

  const usedGiB = usedBytes / GIB
  const rxGiB = rxBytes / GIB
  const txGiB = txBytes / GIB
  const limitGiB = parseTrafficLimitGiB(server?.traffic_limit)
  const hasLimit = limitGiB > 0
  const percent = hasLimit ? (usedGiB / limitGiB) * 100 : 0
  const remainingGiB = hasLimit ? Math.max(0, limitGiB - usedGiB) : 0
  const overageGiB = hasLimit && usedGiB > limitGiB ? usedGiB - limitGiB : 0

  const resetDayNum = Math.trunc(Number(server?.reset_day) || 0)
  const schedule = calcResetSchedule(resetDayNum, now)

  const dailyAvgGiB = schedule ? usedGiB / Math.max(1, schedule.elapsedDays) : 0
  const projectedGiB = schedule ? dailyAvgGiB * schedule.cycleTotalDays : 0
  const alertPct = Number(server?.traffic_alert_percent) || 80

  let level = 'normal'
  if (hasLimit) {
    if (percent >= 100) level = 'over'
    else if (percent >= alertPct) level = 'warn'
  }

  return {
    calcType,
    rxBytes,
    txBytes,
    usedBytes,
    rxGiB,
    txGiB,
    usedGiB,
    limitGiB,
    hasLimit,
    percent,
    remainingGiB,
    overageGiB,
    level,
    alertPct,
    dailyAvgGiB,
    projectedGiB,
    ...schedule
  }
}

function clampDate(year, monthIndex, day) {
  const lastDay = new Date(year, monthIndex + 1, 0).getDate()
  return new Date(year, monthIndex, Math.min(day, lastDay), 0, 0, 0, 0)
}

export function calcResetSchedule(resetDay, now = new Date()) {
  const day = Math.trunc(Number(resetDay) || 0)
  if (day < 1 || day > 31) {
    return {
      hasResetDay: false,
      resetDay: 0,
      lastResetDate: null,
      nextResetDate: null,
      nextResetISO: '',
      nextResetShort: '',
      daysUntilReset: null,
      elapsedDays: 1,
      cycleTotalDays: 30
    }
  }

  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0)
  const thisMonthReset = clampDate(today.getFullYear(), today.getMonth(), day)

  let lastResetDate
  let nextResetDate

  if (today < thisMonthReset) {
    nextResetDate = thisMonthReset
    lastResetDate = clampDate(today.getFullYear(), today.getMonth() - 1, day)
  } else {
    lastResetDate = thisMonthReset
    nextResetDate = clampDate(today.getFullYear(), today.getMonth() + 1, day)
  }

  const DAY_MS = 24 * 60 * 60 * 1000
  const daysUntilReset = Math.max(0, Math.round((nextResetDate - today) / DAY_MS))
  const cycleTotalDays = Math.max(1, Math.round((nextResetDate - lastResetDate) / DAY_MS))
  const elapsedDays = Math.max(1, (now - lastResetDate) / DAY_MS)

  const pad = (n) => String(n).padStart(2, '0')
  const nextResetISO = `${nextResetDate.getFullYear()}-${pad(nextResetDate.getMonth() + 1)}-${pad(nextResetDate.getDate())}`
  const nextResetShort = `${pad(nextResetDate.getMonth() + 1)}-${pad(nextResetDate.getDate())}`

  return {
    hasResetDay: true,
    resetDay: day,
    lastResetDate,
    nextResetDate,
    nextResetISO,
    nextResetShort,
    daysUntilReset,
    elapsedDays,
    cycleTotalDays
  }
}

export function parseExpireInfo(expireDateStr, now = new Date()) {
  const str = String(expireDateStr || '').trim()
  if (!str) return null
  const d = new Date(str.includes('T') ? str : `${str}T23:59:59`)
  if (Number.isNaN(d.getTime())) return null
  const diffDays = Math.ceil((d.getTime() - now.getTime()) / (24 * 60 * 60 * 1000))
  return {
    dateStr: str.slice(0, 10),
    daysLeft: diffDays,
    expired: diffDays < 0,
    expiringSoon: diffDays >= 0 && diffDays <= 14
  }
}

export function calcUptimeSeconds(bootTime, now = Date.now()) {
  const b = Number(bootTime || 0)
  if (!Number.isFinite(b) || b <= 0) return 0
  const ms = b < 1e12 ? b * 1000 : b
  return Math.max(0, Math.floor((now - ms) / 1000))
}

export function formatUptime(seconds, lang = 'zh') {
  if (!seconds || seconds <= 0) return '—'
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (lang === 'en') {
    if (d > 0) return `${d}d ${h}h`
    if (h > 0) return `${h}h ${m}m`
    return `${m}m`
  }
  if (d > 0) return `${d}天 ${h}时`
  if (h > 0) return `${h}时 ${m}分`
  return `${m}分`
}

export function formatBytes(bytes, decimals = 2) {
  const n = Number(bytes)
  if (!Number.isFinite(n) || n < 0) return '0 B'
  if (n === 0) return '0 B'
  const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB']
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)))
  const val = n / Math.pow(1024, i)
  return `${val.toFixed(i === 0 ? 0 : decimals)} ${units[i]}`
}

export function formatGiB(gib, decimals = 2) {
  const n = Number(gib)
  if (!Number.isFinite(n) || n <= 0) return '0 GiB'
  if (n >= 1024) return `${(n / 1024).toFixed(decimals)} TiB`
  if (n < 1) return `${(n * 1024).toFixed(0)} MiB`
  return `${n.toFixed(n >= 100 ? 1 : decimals)} GiB`
}

export function formatSpeed(bps) {
  const n = Number(bps)
  if (!Number.isFinite(n) || n <= 0) return '0 B/s'
  const units = ['B/s', 'KB/s', 'MB/s', 'GB/s']
  const i = Math.min(units.length - 1, Math.floor(Math.log(n) / Math.log(1024)))
  const val = n / Math.pow(1024, i)
  return `${val.toFixed(i === 0 ? 0 : val >= 100 ? 0 : 1)} ${units[i]}`
}

export function formatMiB(mib) {
  const n = Number(mib)
  if (!Number.isFinite(n) || n <= 0) return '0 MiB'
  if (n >= 1024) return `${(n / 1024).toFixed(n >= 10240 ? 1 : 2)} GiB`
  return `${Math.round(n)} MiB`
}

// Tri-state normalization per CFSM spec:
// false / undefined => 'disabled' (hide)
// null => 'timeout' (show Timeout)
// number (including 0) => 'ok'
export function normalizeProbeValue(val) {
  if (val === false || val === undefined) return { state: 'disabled', value: null }
  if (val === null) return { state: 'timeout', value: null }
  const n = Number(val)
  if (!Number.isFinite(n)) return { state: 'disabled', value: null }
  return { state: 'ok', value: n }
}

export function getCarrierChannels(server, siteConfig = {}, sysConfig = {}) {
  const defs = [
    { key: 'ct', pingField: 'ping_ct', lossField: 'loss_ct', name: sysConfig.custom_ct_name || siteConfig.custom_ct_name || '电信', color: 'var(--carrier-ct)' },
    { key: 'cu', pingField: 'ping_cu', lossField: 'loss_cu', name: sysConfig.custom_cu_name || siteConfig.custom_cu_name || '联通', color: 'var(--carrier-cu)' },
    { key: 'cm', pingField: 'ping_cm', lossField: 'loss_cm', name: sysConfig.custom_cm_name || siteConfig.custom_cm_name || '移动', color: 'var(--carrier-cm)' },
    { key: 'bd', pingField: 'ping_bd', lossField: 'loss_bd', name: sysConfig.custom_bd_name || siteConfig.custom_bd_name || 'BGP', color: 'var(--carrier-bd)' },
    { key: 'node_1', pingField: 'ping_node_1', lossField: 'loss_node_1', name: sysConfig.node_1_name || siteConfig.node_1_name || 'Node 1', color: 'var(--carrier-n1)' },
    { key: 'node_2', pingField: 'ping_node_2', lossField: 'loss_node_2', name: sysConfig.node_2_name || siteConfig.node_2_name || 'Node 2', color: 'var(--carrier-n2)' },
    { key: 'node_3', pingField: 'ping_node_3', lossField: 'loss_node_3', name: sysConfig.node_3_name || siteConfig.node_3_name || 'Node 3', color: 'var(--carrier-n3)' },
    { key: 'node_4', pingField: 'ping_node_4', lossField: 'loss_node_4', name: sysConfig.node_4_name || siteConfig.node_4_name || 'Node 4', color: 'var(--carrier-n4)' }
  ]

  const out = []
  for (const d of defs) {
    const ping = normalizeProbeValue(server?.[d.pingField])
    const loss = normalizeProbeValue(server?.[d.lossField])
    if (ping.state === 'disabled' && loss.state === 'disabled') continue
    out.push({
      ...d,
      ping,
      loss
    })
  }
  return out
}

export function hasValidDiskIo(disk) {
  if (!disk || typeof disk !== 'object') return false
  const vals = [disk.read_bps, disk.write_bps, disk.read_iops, disk.write_iops, disk.await_ms, disk.util]
  return vals.some((v) => Number(v) > 0)
}

export function parseGpuInfo(raw) {
  if (!raw) return []
  if (Array.isArray(raw)) return raw
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }
  return []
}

export function getFlagUrl(region) {
  const code = String(region || '').trim().toLowerCase()
  if (!code || !/^[a-z]{2,6}$/.test(code)) return ''
  return buildStaticAssetUrl(`/flags/${code}.svg`)
}

export function getOsIconUrl(osStr) {
  const s = String(osStr || '').toLowerCase()
  const rules = [
    ['ubuntu', 'os-ubuntu.svg'],
    ['debian', 'os-debian.svg'],
    ['centos', 'os-centos.svg'],
    ['alpine', 'os-alpine.webp'],
    ['arch', 'os-arch.svg'],
    ['fedora', 'os-fedora.svg'],
    ['rocky', 'os-rocky.svg'],
    ['alma', 'os-alma.svg'],
    ['oracle', 'os-oracle.svg'],
    ['red hat', 'os-redhat.svg'],
    ['rhel', 'os-redhat.svg'],
    ['windows', 'os-windows.svg'],
    ['mac', 'os-macos.svg'],
    ['darwin', 'os-macos.svg'],
    ['openwrt', 'os-openwrt.svg'],
    ['proxmox', 'os-proxmox.ico'],
    ['gentoo', 'os-gentoo.svg'],
    ['nixos', 'os-nix.svg'],
    ['armbian', 'os-armbian.png'],
    ['suse', 'os-openSUSE.svg'],
    ['mint', 'os-mint.svg'],
    ['manjaro', 'os-manjaro-.svg'],
    ['synology', 'os-synology.ico'],
    ['alibaba', 'os-alibaba.svg'],
    ['opencloud', 'os-opencloud.svg'],
    ['kali', 'os-kail.svg']
  ]
  for (const [kw, file] of rules) {
    if (s.includes(kw)) return buildStaticAssetUrl(`/os-icons/${file}`)
  }
  return buildStaticAssetUrl('/os-icons/os-unknown.svg')
}

export function scoreToStandRank(score, infinite = false) {
  if (infinite) return '∞'
  if (score >= 82) return 'A'
  if (score >= 64) return 'B'
  if (score >= 46) return 'C'
  if (score >= 28) return 'D'
  return 'E'
}

// 6-axis JoJo Stand Parameter derivation from live server metrics
export function computeStandStats(server, online, siteConfig = {}, sysConfig = {}) {
  if (!online) {
    return [
      { key: 'power', rank: 'E', score: 12, detail: 'RETIRED' },
      { key: 'speed', rank: 'E', score: 12, detail: 'RETIRED' },
      { key: 'range', rank: 'E', score: 12, detail: 'RETIRED' },
      { key: 'stamina', rank: 'E', score: 12, detail: 'RETIRED' },
      { key: 'precision', rank: 'E', score: 12, detail: 'RETIRED' },
      { key: 'potential', rank: 'E', score: 12, detail: 'RETIRED' }
    ]
  }

  // 1. Power (破坏力): CPU headroom + core boost
  const cpuPct = Math.min(100, Math.max(0, Number(server?.cpu) || 0))
  const powerScore = Math.round(Math.max(15, 100 - cpuPct))

  // 2. Speed (速度): best carrier latency
  const channels = getCarrierChannels(server, siteConfig, sysConfig)
  const validPings = channels.filter((c) => c.ping.state === 'ok').map((c) => c.ping.value)
  let speedScore = 76
  let speedDetail = '—'
  if (validPings.length) {
    const bestPing = Math.min(...validPings)
    speedDetail = `${Math.round(bestPing)} ms`
    if (bestPing <= 60) speedScore = 96
    else if (bestPing <= 120) speedScore = 86
    else if (bestPing <= 180) speedScore = 72
    else if (bestPing <= 240) speedScore = 58
    else if (bestPing <= 340) speedScore = 40
    else speedScore = 22
  }

  // 3. Range (射程距离): remaining monthly traffic quota
  const traffic = calcTrafficCycle(server)
  let rangeScore = 92
  let rangeInfinite = !traffic.hasLimit
  let rangeDetail = traffic.hasLimit
    ? `${Math.max(0, 100 - traffic.percent).toFixed(0)}%`
    : '∞'
  if (traffic.hasLimit) {
    const leftPct = Math.max(0, 100 - traffic.percent)
    if (traffic.percent >= 100) {
      rangeScore = 14
      rangeDetail = `${traffic.percent.toFixed(1)}%`
    } else {
      rangeScore = Math.round(Math.max(18, Math.min(96, 18 + leftPct * 0.78)))
    }
  }

  // 4. Stamina (持续力): uptime days
  const uptimeSec = calcUptimeSeconds(server?.boot_time)
  const upDays = uptimeSec / 86400
  let staminaScore = 30
  if (upDays >= 60) staminaScore = 96
  else if (upDays >= 30) staminaScore = 86
  else if (upDays >= 14) staminaScore = 72
  else if (upDays >= 7) staminaScore = 58
  else if (upDays >= 1) staminaScore = 40
  else staminaScore = 24

  // 5. Precision (精密度): packet stability (inverse max loss)
  const validLoss = channels.filter((c) => c.loss.state === 'ok').map((c) => c.loss.value)
  const anyTimeout = channels.some((c) => c.ping.state === 'timeout')
  let precisionScore = 88
  let precisionDetail = '0%'
  if (validLoss.length) {
    const maxLoss = Math.max(...validLoss)
    precisionDetail = `${maxLoss}%`
    if (maxLoss === 0 && !anyTimeout) precisionScore = 95
    else if (maxLoss <= 1) precisionScore = 82
    else if (maxLoss <= 5) precisionScore = 66
    else if (maxLoss <= 15) precisionScore = 44
    else if (maxLoss <= 30) precisionScore = 28
    else precisionScore = 16
  } else if (anyTimeout) {
    precisionScore = 22
    precisionDetail = 'Timeout'
  }

  // 6. Potential (内存余量): RAM headroom
  const ramTotal = Number(server?.ram_total) || 0
  const ramUsed = Number(server?.ram_used) || 0
  const ramFreePct = ramTotal > 0 ? Math.max(0, 100 - (ramUsed / ramTotal) * 100) : 50
  const potentialScore = Math.round(Math.max(12, Math.min(96, ramFreePct)))

  return [
    { key: 'power', rank: scoreToStandRank(powerScore), score: powerScore, detail: `${cpuPct.toFixed(1)}%` },
    { key: 'speed', rank: scoreToStandRank(speedScore), score: speedScore, detail: speedDetail },
    { key: 'range', rank: scoreToStandRank(rangeScore, rangeInfinite), score: rangeScore, detail: rangeDetail },
    { key: 'stamina', rank: scoreToStandRank(staminaScore), score: staminaScore, detail: `${Math.floor(upDays)}d` },
    { key: 'precision', rank: scoreToStandRank(precisionScore), score: precisionScore, detail: precisionDetail },
    { key: 'potential', rank: scoreToStandRank(potentialScore), score: potentialScore, detail: `${Math.round(ramFreePct)}%` }
  ]
}

// Incremental merge for WS batchUpdate — never clobber fields omitted by partial samples
export function mergeServerSample(existing, sampleData, ts) {
  if (!sampleData || typeof sampleData !== 'object') return existing
  const next = { ...existing }
  for (const [k, v] of Object.entries(sampleData)) {
    if (v !== undefined) {
      next[k] = v
    }
  }
  if (ts) {
    const tsNum = Number(ts)
    if (Number.isFinite(tsNum) && tsNum > (Number(next.last_updated) || 0)) {
      next.last_updated = tsNum
    }
  }
  return next
}

export function formatBillingPrice(server, lang = 'zh') {
  const raw = String(server?.price ?? '').trim()
  if (!raw) return ''
  const n = Number(raw)
  if (!Number.isFinite(n)) return ''
  if (n <= 0) return lang === 'en' ? 'Free' : '免费'
  const cur = server.currency || '$'
  const cycleRaw = String(server.billing_cycle || '').trim().toLowerCase()
  const mapZh = { month: '月', monthly: '月', quarter: '季', quarterly: '季', 'half-year': '半年', semi: '半年', year: '年', yearly: '年', annual: '年', onetime: '一次性' }
  const mapEn = { month: 'mo', monthly: 'mo', quarter: 'qtr', quarterly: 'qtr', 'half-year': '6mo', semi: '6mo', year: 'yr', yearly: 'yr', annual: 'yr', onetime: 'once' }
  const unit = (lang === 'en' ? mapEn : mapZh)[cycleRaw] || cycleRaw
  return unit ? `${cur}${raw}/${unit}` : `${cur}${raw}`
}
