<template>
  <div class="page-shell">
    <AppHeader :ws-status="wsStatus" @reconnect="reconnectDetail" />

    <main class="detail-wrap">
      <div class="top-nav-row">
        <button type="button" class="back-btn" @click="goBack">
          ← {{ t(lang, 'backToList') }}
        </button>
      </div>

      <div v-if="loading" class="state-panel">
        <MenacingMark variant="menacing" class="state-menacing" />
        <p>{{ t(lang, 'loading') }}</p>
      </div>

      <div v-else-if="loadError" class="state-panel state-panel--error">
        <p>{{ t(lang, 'loadError') }}: {{ loadError }}</p>
        <button type="button" class="retry-btn" @click="loadDetail">
          {{ t(lang, 'retry') }}
        </button>
      </div>

      <template v-else-if="server">
        <!-- Hero Identity Banner -->
        <section class="dossier-hero jojo-harlequin" :class="{ 'is-retired': !online }">
          <BaroqueFrame :crown="true" />
          <div class="hero-left">
            <img v-if="flagUrl" :src="flagUrl" :alt="server.region" class="hero-flag" @error="hideImg" />
            <div>
              <div class="hero-name-row">
                <h2 class="hero-stand-name">
                  <span class="stand-bracket" aria-hidden="true">『</span>{{ server.name || server.id }}<span class="stand-bracket" aria-hidden="true">』</span>
                </h2>
                <span v-if="server.server_group" class="group-chip">{{ server.server_group }}</span>
                <span v-if="!online" class="hero-status hero-status--retired">
                  RETIRED · {{ t(lang, 'standRetired') }}
                </span>
                <span v-else-if="traffic.level === 'over'" class="hero-status hero-status--overdrive">
                  <span class="hero-unskew">
                    <MenacingMark variant="menacing" class="hero-menacing hero-menacing--light" />
                    OVERDRIVE
                  </span>
                </span>
                <span v-else class="hero-status hero-status--active">
                  <span class="hero-unskew">
                    <MenacingMark variant="menacing" class="hero-menacing" />
                    {{ t(lang, 'standActive') }}
                  </span>
                </span>
              </div>
              <div class="hero-meta">
                <img :src="osIconUrl" :alt="server.os || 'OS'" class="hero-os-icon" @error="hideImg" />
                <span>{{ server.os || 'Linux' }}</span>
                <span v-if="server.kernel_version">· {{ server.kernel_version }}</span>
                <span v-if="server.arch">· {{ server.arch }}</span>
                <span>· {{ t(lang, 'uptime') }} {{ formatUptime(uptimeSec, lang) }}</span>
              </div>
            </div>
          </div>

          <div class="hero-live-speed num">
            <div class="speed-cell">
              <span class="speed-lbl">{{ t(lang, 'inSpeed') }}</span>
              <strong class="val-emerald">↓ {{ formatSpeed(server.net_in_speed) }}</strong>
            </div>
            <div class="speed-cell">
              <span class="speed-lbl">{{ t(lang, 'outSpeed') }}</span>
              <strong class="val-gold">↑ {{ formatSpeed(server.net_out_speed) }}</strong>
            </div>
          </div>
        </section>

        <!-- Dossier Split: Left (Stand Wheel + Live Carrier Probes) / Right (Traffic Reset + Hardware) -->
        <section class="dossier-grid">
          <div class="left-stack">
            <!-- Large Stand Stat Wheel -->
            <div class="panel-box jojo-harlequin stand-wheel-box">
              <BaroqueFrame :crown="true" />
              <div class="panel-heading">{{ t(lang, 'standProfile') }}</div>
              <div class="wheel-layout">
                <StandRadar
                  :stats="standStats"
                  :online="online"
                  :lang="lang"
                  :uid="server.id"
                  size="large"
                />
                <div class="stand-stat-table">
                  <div v-for="st in standStats" :key="st.key" class="stat-line">
                    <span class="stat-rank" :class="`rank--${st.rank === '∞' ? 'INF' : st.rank}`">{{ st.rank }}</span>
                    <div class="stat-text">
                      <strong>{{ statMeta(st.key).label }}</strong>
                      <small>{{ statMeta(st.key).hint }}</small>
                    </div>
                    <span class="stat-raw num">{{ st.detail }}</span>
                  </div>
                </div>
              </div>
            </div>

            <!-- Live Carrier Probes Plaque (balances left column height & shows real-time RTT/Loss) -->
            <div v-if="channels.length" class="panel-box jojo-harlequin">
              <BaroqueFrame />
              <div class="panel-heading">{{ t(lang, 'chartPing') }}</div>
              <div class="probe-cards-grid num">
                <div v-for="ch in channels" :key="ch.key" class="probe-card">
                  <div class="probe-head">
                    <i class="probe-gem" :style="{ background: ch.color }" />
                    <span class="probe-name">{{ ch.name }}</span>
                  </div>
                  <div
                    class="probe-rtt"
                    :class="{ 'val-crimson': ch.ping.state === 'timeout', 'val-gold': ch.ping.state === 'ok' && ch.ping.value >= 220 }"
                  >
                    {{ ch.ping.state === 'timeout' ? t(lang, 'timeout') : ch.ping.state === 'ok' ? `${Math.round(ch.ping.value)} ms` : '—' }}
                  </div>
                  <div
                    v-if="ch.loss.state !== 'disabled'"
                    class="probe-loss"
                    :class="{ 'val-crimson': ch.loss.state === 'ok' && ch.loss.value > 0 }"
                  >
                    {{ t(lang, 'loss') }}: {{ ch.loss.state === 'timeout' ? t(lang, 'timeout') : `${ch.loss.value}%` }}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- Right Column: Monthly Traffic & Reset Cycle + Hardware & Billing -->
          <div class="right-stack">
            <!-- Monthly Traffic & Reset Day Dossier -->
            <div class="panel-box jojo-harlequin traffic-dossier" :class="`level--${traffic.level}`">
              <BaroqueFrame :crown="true" />
              <div class="panel-heading-row">
                <span class="panel-heading">{{ t(lang, 'monthlyTraffic') }}</span>
                <span v-if="traffic.hasResetDay" class="dossier-reset-pill">
                  <strong>{{ t(lang, 'resetEveryDay', { day: traffic.resetDay }) }}</strong>
                  <span class="num">
                    · {{
                      traffic.daysUntilReset === 0
                        ? t(lang, 'resetToday')
                        : t(lang, 'resetCountdown', { days: traffic.daysUntilReset, date: traffic.nextResetISO })
                    }}
                  </span>
                </span>
              </div>

              <div class="traffic-big-row num">
                <strong class="big-used">
                  {{ formatGiB(traffic.usedGiB) }}
                </strong>
                <span v-if="traffic.hasLimit" class="big-limit">
                  / {{ formatGiB(traffic.limitGiB) }} ({{ traffic.percent.toFixed(1) }}%)
                </span>
                <span v-else class="big-limit">{{ t(lang, 'trafficUnlimited') }}</span>
                <span class="calc-tag">{{ t(lang, `calc_${traffic.calcType}`) }}</span>
              </div>

              <div v-if="traffic.hasLimit" class="big-bar-wrap">
                <SegmentedBar
                  :percent="traffic.percent"
                  :tone="traffic.level === 'over' ? 'crimson' : traffic.level === 'warn' ? 'warn' : 'gold'"
                />
              </div>

              <div class="kv-grid num">
                <div class="kv-item">
                  <span>↓ {{ t(lang, 'inSpeed') }}</span>
                  <strong>{{ formatGiB(traffic.rxGiB) }}</strong>
                </div>
                <div class="kv-item">
                  <span>↑ {{ t(lang, 'outSpeed') }}</span>
                  <strong>{{ formatGiB(traffic.txGiB) }}</strong>
                </div>
                <div v-if="traffic.hasLimit" class="kv-item">
                  <span>{{ traffic.overageGiB > 0 ? t(lang, 'quotaAlert') : t(lang, 'trafficRemaining') }}</span>
                  <strong :class="{ 'val-crimson': traffic.overageGiB > 0 }">
                    {{
                      traffic.overageGiB > 0
                        ? t(lang, 'trafficOver', { over: formatGiB(traffic.overageGiB) })
                        : formatGiB(traffic.remainingGiB)
                    }}
                  </strong>
                </div>
                <div v-if="traffic.hasResetDay" class="kv-item">
                  <span>{{ t(lang, 'dailyAvg') }}</span>
                  <strong>{{ formatGiB(traffic.dailyAvgGiB) }}/d</strong>
                </div>
                <div v-if="traffic.hasResetDay && traffic.hasLimit" class="kv-item">
                  <span>{{ t(lang, 'projected') }}</span>
                  <strong :class="{ 'val-crimson': traffic.projectedGiB > traffic.limitGiB }">
                    {{ formatGiB(traffic.projectedGiB) }}
                  </strong>
                </div>
              </div>
            </div>

            <!-- Hardware & Billing Specs -->
            <div class="panel-box jojo-harlequin">
              <BaroqueFrame />
              <div class="panel-heading">{{ t(lang, 'hardware') }}</div>
              <div class="kv-grid">
                <div class="kv-item kv-item--wide">
                  <span>{{ t(lang, 'cpuModel') }}</span>
                  <strong>{{ server.cpu_info || '—' }} ({{ server.cpu_cores || '—' }}C)</strong>
                </div>
                <div class="kv-item num">
                  <span>{{ t(lang, 'ram') }}</span>
                  <strong>{{ formatMiB(server.ram_used) }} / {{ formatMiB(server.ram_total) }}</strong>
                </div>
                <div class="kv-item num">
                  <span>{{ t(lang, 'swap') }}</span>
                  <strong>
                    {{ Number(server.swap_total) > 0 ? `${formatMiB(server.swap_used)} / ${formatMiB(server.swap_total)}` : '—' }}
                  </strong>
                </div>
                <div class="kv-item num">
                  <span>{{ t(lang, 'disk') }}</span>
                  <strong>{{ formatMiB(server.disk_used) }} / {{ formatMiB(server.disk_total) }}</strong>
                </div>
                <div class="kv-item num">
                  <span>{{ t(lang, 'loadAvg') }}</span>
                  <strong>{{ server.load_avg || '—' }}</strong>
                </div>
                <div class="kv-item num">
                  <span>{{ t(lang, 'connections') }}</span>
                  <strong>TCP {{ server.tcp_conn ?? 0 }} / UDP {{ server.udp_conn ?? 0 }}</strong>
                </div>
                <div class="kv-item">
                  <span>{{ t(lang, 'networkStack') }}</span>
                  <strong>{{ ipReachability }}</strong>
                </div>
                <div v-if="gpuList.length" class="kv-item kv-item--wide">
                  <span>{{ t(lang, 'gpu') }}</span>
                  <strong>{{ gpuList.map((g) => `${g.name}${g.info != null ? ` (${g.info}%)` : ''}`).join(', ') }}</strong>
                </div>
                <div v-if="priceLabel || expireInfo" class="kv-item kv-item--wide">
                  <span>{{ t(lang, 'billing') }}</span>
                  <strong class="billing-inline">
                    <span v-if="priceLabel" class="val-gold">{{ priceLabel }}</span>
                    <span v-if="server.auto_renewal === '1' || server.auto_renewal === true" class="val-emerald">
                      · {{ t(lang, 'autoRenew') }}
                    </span>
                    <span v-if="expireInfo" :class="{ 'val-crimson': expireInfo.expired || expireInfo.expiringSoon }">
                      · {{ t(lang, 'expiresAt', { date: expireInfo.dateStr }) }}
                      ({{ expireInfo.expired ? t(lang, 'expired') : t(lang, 'daysLeft', { days: expireInfo.daysLeft }) }})
                    </span>
                  </strong>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Historical Telemetry Charts (reusing single /api/history/all response) -->
        <section class="history-section">
          <div class="history-head">
            <h3 class="history-title">
              <MenacingMark variant="wing" class="title-wing" />
              <span>{{ t(lang, 'historyCharts') }}</span>
              <MenacingMark variant="wing" class="title-wing title-wing--flip" />
            </h3>
            <div class="range-tabs">
              <button
                v-for="opt in RANGE_OPTIONS"
                :key="opt.hours"
                type="button"
                class="range-btn num"
                :class="{ 'is-active': selectedHours === opt.hours }"
                :disabled="historyLoading"
                @click="switchHours(opt.hours)"
              >
                {{ opt.label }}
              </button>
            </div>
          </div>

          <div class="charts-grid">
            <HistoryChart
              :title="t(lang, 'chartCpuRam')"
              :rows="historyRows"
              :series="cpuRamSeries"
              :y-max-hint="100"
              :y-formatter="(v) => `${Math.round(v)}%`"
              :empty-text="t(lang, 'noHistory')"
              :timeout-text="t(lang, 'timeout')"
            />

            <HistoryChart
              :title="t(lang, 'chartNetwork')"
              :rows="historyRows"
              :series="networkSeries"
              :y-formatter="(v) => formatSpeed(v)"
              :empty-text="t(lang, 'noHistory')"
              :timeout-text="t(lang, 'timeout')"
            />

            <HistoryChart
              v-if="pingChartSeries.length"
              :title="t(lang, 'chartPing')"
              :rows="historyRows"
              :series="pingChartSeries"
              :y-formatter="(v) => `${Math.round(v)}ms`"
              :empty-text="t(lang, 'noHistory')"
              :timeout-text="t(lang, 'timeout')"
            />

            <HistoryChart
              v-if="showDiskChart"
              :title="t(lang, 'chartDisk')"
              :rows="historyRows"
              :series="diskIoSeries"
              :y-formatter="(v) => formatSpeed(v)"
              :empty-text="t(lang, 'noHistory')"
              :timeout-text="t(lang, 'timeout')"
            />
          </div>
        </section>
      </template>
    </main>

    <AppFooter />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppHeader from '../components/AppHeader.vue'
import AppFooter from '../components/AppFooter.vue'
import StandRadar from '../components/StandRadar.vue'
import SegmentedBar from '../components/SegmentedBar.vue'
import HistoryChart from '../components/HistoryChart.vue'
import MenacingMark from '../components/MenacingMark.vue'
import BaroqueFrame from '../components/BaroqueFrame.vue'
import { useAppState } from '../composables/useAppState.js'
import { createServerWs, fetchServerDetail, fetchServerHistory } from '../utils/api.js'
import { ApiError, redirectToAdminLogin } from '../utils/http.js'
import {
  calcTrafficCycle,
  calcUptimeSeconds,
  computeStandStats,
  formatBillingPrice,
  formatGiB,
  formatMiB,
  formatSpeed,
  formatUptime,
  getCarrierChannels,
  getFlagUrl,
  getOsIconUrl,
  hasValidDiskIo,
  isServerOnline,
  mergeServerSample,
  parseExpireInfo,
  parseGpuInfo
} from '../utils/metrics.js'
import { MESSAGES, t } from '../utils/i18n.js'

const RANGE_OPTIONS = [
  { hours: 0.167, label: '10m' },
  { hours: 0.5, label: '30m' },
  { hours: 1, label: '1h' },
  { hours: 6, label: '6h' },
  { hours: 12, label: '12h' },
  { hours: 24, label: '24h' },
  { hours: 48, label: '48h' },
  { hours: 96, label: '96h' },
  { hours: 168, label: '7d' }
]

const route = useRoute()
const router = useRouter()
const { siteConfig, lang, turnstileRequired } = useAppState()

const server = ref(null)
const historyRows = ref([])
const loading = ref(true)
const historyLoading = ref(false)
const loadError = ref('')
const wsStatus = ref('connecting')
const selectedHours = ref(0.167)
const nowTs = ref(Date.now())

let wsClient = null
let pendingPatch = null
let flushTimer = null

const serverId = computed(() => String(route.params.id || ''))
const apiBase = computed(() => (typeof route.query.base === 'string' ? route.query.base : undefined))

function statMeta(key) {
  return MESSAGES[lang.value]?.standStats?.[key] || { label: key, hint: '' }
}

const online = computed(() => isServerOnline(server.value, nowTs.value))
const flagUrl = computed(() => getFlagUrl(server.value?.region))
const osIconUrl = computed(() => getOsIconUrl(server.value?.os))
const uptimeSec = computed(() => calcUptimeSeconds(server.value?.boot_time, nowTs.value))
const traffic = computed(() => calcTrafficCycle(server.value, new Date(nowTs.value)))
const channels = computed(() => getCarrierChannels(server.value, siteConfig.value || {}, server.value?.sysConfig || {}))
const standStats = computed(() =>
  computeStandStats(server.value, online.value, siteConfig.value || {}, server.value?.sysConfig || {})
)
const gpuList = computed(() => parseGpuInfo(server.value?.gpu_info))
const priceLabel = computed(() => formatBillingPrice(server.value, lang.value))
const expireInfo = computed(() => parseExpireInfo(server.value?.expire_date, new Date(nowTs.value)))

const ipReachability = computed(() => {
  const parts = []
  if (String(server.value?.ip_v4) === '1') parts.push('IPv4')
  if (String(server.value?.ip_v6) === '1') parts.push('IPv6')
  return parts.length ? parts.join(' / ') : '—'
})

const cpuRamSeries = computed(() => [
  {
    key: 'cpu',
    label: t(lang.value, 'cpu'),
    color: 'var(--gold)',
    area: true,
    accessor: (r) => (typeof r.cpu === 'number' ? r.cpu : undefined),
    format: (v) => `${v.toFixed(1)}%`
  },
  {
    key: 'ram',
    label: t(lang.value, 'ram'),
    color: 'var(--accent)',
    area: true,
    accessor: (r) => {
      const tot = Number(r.ram_total || server.value?.ram_total || 0)
      if (!tot || typeof r.ram_used !== 'number') return undefined
      return (r.ram_used / tot) * 100
    },
    format: (v) => `${v.toFixed(1)}%`
  }
])

const networkSeries = computed(() => [
  {
    key: 'in',
    label: t(lang.value, 'inSpeed'),
    color: 'var(--emerald)',
    area: true,
    accessor: (r) => (typeof r.net_in_speed === 'number' ? r.net_in_speed : undefined),
    format: (v) => formatSpeed(v)
  },
  {
    key: 'out',
    label: t(lang.value, 'outSpeed'),
    color: 'var(--gold)',
    area: false,
    accessor: (r) => (typeof r.net_out_speed === 'number' ? r.net_out_speed : undefined),
    format: (v) => formatSpeed(v)
  }
])

const pingChartSeries = computed(() => {
  const cfg = siteConfig.value || {}
  const defs = [
    { key: 'ping_ct', lossKey: 'loss_ct', label: cfg.custom_ct_name || '电信', color: 'var(--carrier-ct)' },
    { key: 'ping_cu', lossKey: 'loss_cu', label: cfg.custom_cu_name || '联通', color: 'var(--carrier-cu)' },
    { key: 'ping_cm', lossKey: 'loss_cm', label: cfg.custom_cm_name || '移动', color: 'var(--carrier-cm)' },
    { key: 'ping_bd', lossKey: 'loss_bd', label: cfg.custom_bd_name || 'BGP', color: 'var(--carrier-bd)' },
    { key: 'ping_node_1', lossKey: 'loss_node_1', label: cfg.node_1_name || 'Node 1', color: 'var(--carrier-n1)' },
    { key: 'ping_node_2', lossKey: 'loss_node_2', label: cfg.node_2_name || 'Node 2', color: 'var(--carrier-n2)' },
    { key: 'ping_node_3', lossKey: 'loss_node_3', label: cfg.node_3_name || 'Node 3', color: 'var(--carrier-n3)' },
    { key: 'ping_node_4', lossKey: 'loss_node_4', label: cfg.node_4_name || 'Node 4', color: 'var(--carrier-n4)' }
  ]

  // Only include channels that have at least one non-false sample (keep null timeouts visible per spec!)
  return defs
    .filter((d) =>
      historyRows.value.some((r) => r[d.key] !== false && r[d.key] !== undefined) ||
      (server.value && server.value[d.key] !== false && server.value[d.key] !== undefined)
    )
    .map((d) => ({
      key: d.key,
      label: d.label,
      color: d.color,
      accessor: (r) => (r[d.key] === undefined ? false : r[d.key]),
      format: (v) => `${Math.round(v)} ms`
    }))
})

const showDiskChart = computed(() => {
  if (hasValidDiskIo(server.value?.disk)) return true
  return historyRows.value.some((r) => hasValidDiskIo(r.disk) || Number(r.disk_read_bps) > 0 || Number(r.disk_write_bps) > 0)
})

const diskIoSeries = computed(() => [
  {
    key: 'read',
    label: t(lang.value, 'readSpeed'),
    color: 'var(--emerald)',
    area: true,
    accessor: (r) => {
      const v = r.disk?.read_bps ?? r.disk_read_bps
      return typeof v === 'number' ? v : undefined
    },
    format: (v) => formatSpeed(v)
  },
  {
    key: 'write',
    label: t(lang.value, 'writeSpeed'),
    color: 'var(--accent)',
    area: false,
    accessor: (r) => {
      const v = r.disk?.write_bps ?? r.disk_write_bps
      return typeof v === 'number' ? v : undefined
    },
    format: (v) => formatSpeed(v)
  }
])

function flushPatch() {
  flushTimer = null
  if (!pendingPatch || !server.value) return
  server.value = mergeServerSample(server.value, pendingPatch.data, pendingPatch.ts)
  pendingPatch = null
  nowTs.value = Date.now()
}

function handleBatchUpdate(updates) {
  for (const upd of updates) {
    if (upd?.serverId !== serverId.value || !Array.isArray(upd.samples)) continue
    if (!pendingPatch) pendingPatch = { data: {}, ts: 0 }
    for (const s of upd.samples) {
      const payload = s?.data || s?.payload || s?.metrics || s
      if (payload && typeof payload === 'object') {
        Object.assign(pendingPatch.data, payload)
      }
      if (s?.ts && Number(s.ts) > pendingPatch.ts) {
        pendingPatch.ts = Number(s.ts)
      }
    }
  }
  if (pendingPatch && !flushTimer) {
    flushTimer = setTimeout(flushPatch, 1000)
  }
}

function closeWs(reason = 'closed') {
  if (wsClient) {
    wsClient.close(reason)
    wsClient = null
  }
}

function connectWs() {
  closeWs('closed')
  if (document.hidden || turnstileRequired.value || !serverId.value) return
  const timeoutMinutes = Number(siteConfig.value?.frontend_ws_timeout_minutes) || 0
  // Strictly single-server WS subscription per CFSM rules
  wsClient = createServerWs({
    base: apiBase.value,
    subscribe: serverId.value,
    timeoutMinutes,
    onBatchUpdate: handleBatchUpdate,
    onStatusChange: (s) => {
      wsStatus.value = s
    }
  })
}

async function loadHistory(hours) {
  if (!serverId.value || turnstileRequired.value) return
  historyLoading.value = true
  try {
    const rows = await fetchServerHistory(serverId.value, hours, apiBase.value)
    historyRows.value = rows.sort((a, b) => Number(a.timestamp) - Number(b.timestamp))
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) {
      redirectToAdminLogin()
    }
  } finally {
    historyLoading.value = false
  }
}

async function switchHours(hours) {
  if (selectedHours.value === hours) return
  selectedHours.value = hours
  await loadHistory(hours)
}

async function loadDetail() {
  if (!serverId.value || turnstileRequired.value) return
  loading.value = !server.value
  loadError.value = ''
  try {
    const [detail, hist] = await Promise.all([
      fetchServerDetail(serverId.value, apiBase.value),
      fetchServerHistory(serverId.value, selectedHours.value, apiBase.value)
    ])
    server.value = detail
    historyRows.value = hist.sort((a, b) => Number(a.timestamp) - Number(b.timestamp))
    nowTs.value = Date.now()
    loading.value = false
    connectWs()
  } catch (err) {
    loading.value = false
    if (err instanceof ApiError && err.status === 401) {
      redirectToAdminLogin()
      return
    }
    if (err instanceof ApiError && err.status === 403) return
    loadError.value = err?.message || 'Failed to load server'
  }
}

function reconnectDetail() {
  loadDetail()
}

function onVisibilityChange() {
  if (document.hidden) {
    closeWs('paused')
    wsStatus.value = 'paused'
  } else if (!turnstileRequired.value) {
    // Refresh current server detail via REST once and reconnect WS
    fetchServerDetail(serverId.value, apiBase.value)
      .then((d) => {
        server.value = d
        nowTs.value = Date.now()
        connectWs()
      })
      .catch(() => connectWs())
  }
}

function goBack() {
  router.push('/')
}

function hideImg(e) {
  e.target.style.display = 'none'
}

watch(serverId, () => {
  server.value = null
  historyRows.value = []
  selectedHours.value = 0.167
  loadDetail()
})

watch(turnstileRequired, (req) => {
  if (!req) loadDetail()
})

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  if (!turnstileRequired.value) {
    loadDetail()
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  closeWs('closed')
  if (flushTimer) clearTimeout(flushTimer)
})
</script>

<style scoped>
.detail-wrap {
  max-width: 1520px;
  margin: 0 auto;
  padding: 22px 20px 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.top-nav-row {
  display: flex;
  align-items: center;
}

.back-btn {
  padding: 7px 16px;
  font-size: 13px;
  font-weight: 700;
  color: var(--gold);
  background: var(--bg-panel);
  border: 1px solid var(--border-gold);
  cursor: pointer;
  clip-path: polygon(10px 0, 100% 0, 100% 100%, 10px 100%, 0 50%);
  padding-left: 20px;
}

.back-btn:hover {
  background: var(--gold);
  color: var(--bg-canvas);
}

/* Hero Banner */
.dossier-hero {
  position: relative;
  backdrop-filter: blur(10px);
  border: 2px solid var(--border-gold);
  box-shadow: var(--comic-shadow);
  padding: 20px 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
}

.dossier-hero.is-retired {
  border-color: var(--crimson);
}

.hero-left {
  display: flex;
  align-items: center;
  gap: 14px;
}

.hero-flag {
  width: 42px;
  height: 30px;
  object-fit: cover;
  border: 1px solid var(--border-gold);
}

.hero-name-row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.hero-stand-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 24px;
  font-weight: 800;
  color: var(--ink) !important;
}

.stand-bracket {
  color: var(--accent);
  font-weight: 900;
  margin: 0 2px;
}

.group-chip {
  font-size: 11.5px;
  padding: 2px 8px;
  border: 1px solid var(--border-gold);
  color: var(--gold);
  background: var(--bg-elevated);
}

.hero-status {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  font-weight: 800;
  padding: 2px 10px;
}

.hero-unskew {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transform: skewX(11deg);
}

.hero-status--active {
  color: var(--emerald);
  border: 1.5px solid color-mix(in srgb, var(--emerald) 55%, transparent);
  background: color-mix(in srgb, var(--emerald) 12%, var(--bg-panel-solid));
  transform: skewX(-11deg);
}

.hero-status--overdrive {
  color: var(--ink-on-accent);
  border: 1.5px solid var(--gold-bright);
  background: var(--accent);
  font-family: var(--font-display);
  letter-spacing: 0.04em;
  transform: skewX(-11deg);
  box-shadow: 2px 2px 0 rgba(0, 0, 0, 0.45);
}

.hero-status--retired {
  color: #ffffff;
  border: 1.5px solid var(--gold);
  background: var(--crimson);
}

.hero-menacing {
  width: 30px;
  height: 13px;
  color: var(--accent);
}

.hero-menacing--light {
  color: var(--gold-bright);
}

.hero-meta {
  margin-top: 6px;
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--ink-muted);
}

.hero-os-icon {
  width: 15px;
  height: 15px;
}

.hero-live-speed {
  display: flex;
  gap: 18px;
}

.speed-cell {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
}

.speed-lbl {
  font-size: 11px;
  color: var(--ink-muted);
}

.val-emerald { color: var(--emerald); }
.val-gold { color: var(--gold); }
.val-crimson { color: var(--crimson); }

/* Dossier Two-Column Grid */
.dossier-grid {
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  gap: 18px;
  align-items: start;
}

.left-stack,
.right-stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.probe-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
  gap: 10px;
}

.probe-card {
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.probe-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: var(--ink-muted);
}

.probe-gem {
  width: 8px;
  height: 8px;
  transform: rotate(45deg);
  display: inline-block;
}

.probe-rtt {
  font-size: 18px;
  font-weight: 700;
  color: var(--ink);
}

.probe-loss {
  font-size: 11.5px;
  color: var(--ink-muted);
}

.panel-box {
  position: relative;
  backdrop-filter: blur(10px);
  border: 2px solid var(--border-gold);
  box-shadow: var(--comic-shadow);
  padding: 18px 20px;
}

.panel-heading {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 700;
  color: var(--gold);
  letter-spacing: 0.04em;
  margin-bottom: 14px;
}

.panel-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.panel-heading-row .panel-heading {
  margin-bottom: 0;
}

.wheel-layout {
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: 18px;
  align-items: center;
}

.stand-stat-table {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.stat-line {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  background: var(--bg-elevated);
  border-left: 2px solid var(--border-gold);
}

.stat-rank {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 800;
  width: 22px;
  text-align: center;
}

.rank--A, .rank--INF { color: var(--gold); }
.rank--B { color: var(--emerald); }
.rank--C { color: var(--ink); }
.rank--D { color: var(--warn); }
.rank--E { color: var(--crimson); }

.stat-text {
  display: flex;
  flex-direction: column;
  margin-right: auto;
}

.stat-text strong {
  font-size: 13px;
  color: var(--ink);
}

.stat-text small {
  font-size: 11px;
  color: var(--ink-muted);
}

.stat-raw {
  font-size: 12.5px;
  color: var(--gold);
  font-weight: 600;
}

/* Traffic Dossier */
.traffic-dossier.level--over {
  border-color: var(--crimson);
}

.dossier-reset-pill {
  padding: 3px 10px;
  background: var(--bg-panel-solid);
  border: 1px solid var(--border-gold);
  font-size: 12px;
  color: var(--ink);
}

.dossier-reset-pill strong {
  color: var(--gold);
}

.traffic-big-row {
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.big-used {
  font-size: 24px;
  color: var(--ink);
}

.big-limit {
  font-size: 14px;
  color: var(--ink-muted);
}

.calc-tag {
  font-size: 11px;
  padding: 1px 7px;
  border: 1px solid var(--border-gold);
  color: var(--gold);
  background: var(--bg-panel-solid);
}

.big-bar-wrap {
  margin-bottom: 14px;
}

.kv-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 14px;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 7px 10px;
  background: var(--bg-elevated);
  border: 1px solid var(--border-subtle);
}

.kv-item--wide {
  grid-column: 1 / -1;
}

.kv-item span {
  font-size: 11.5px;
  color: var(--ink-muted);
}

.kv-item strong {
  font-size: 13px;
  color: var(--ink);
  word-break: break-word;
}

.billing-inline {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

/* History Section */
.history-section {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.history-title {
  margin: 0;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-display);
  font-size: 17px;
  color: var(--gold) !important;
}

.title-wing {
  color: var(--filigree);
}

.title-wing--flip {
  transform: scaleX(-1);
}

.range-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.range-btn {
  padding: 5px 11px;
  font-size: 12px;
  font-weight: 700;
  color: var(--ink-muted);
  background: var(--bg-panel);
  border: 1.5px solid var(--border-gold);
  cursor: pointer;
}

.range-btn:hover {
  border-color: var(--accent);
  color: var(--ink);
}

.range-btn.is-active {
  background: var(--accent);
  border-color: var(--gold);
  color: var(--ink-on-accent);
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 16px;
}

.state-panel {
  padding: 56px 20px;
  text-align: center;
  background: var(--bg-panel);
  border: 1px solid var(--border-gold);
  color: var(--ink-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.state-panel--error {
  border-color: var(--crimson);
  color: var(--crimson);
}

.state-menacing {
  width: 58px;
  height: 24px;
  color: var(--accent);
}

.retry-btn {
  padding: 7px 18px;
  border: 1px solid var(--gold);
  background: transparent;
  color: var(--gold);
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 1080px) {
  .dossier-grid {
    grid-template-columns: 1fr;
  }

  .charts-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 680px) {
  .detail-wrap {
    padding: 14px 12px 0;
  }

  .wheel-layout {
    grid-template-columns: 1fr;
    justify-items: center;
  }

  .stand-stat-table {
    width: 100%;
  }

  .kv-grid {
    grid-template-columns: 1fr;
  }
}
</style>
