<template>
  <div class="page-shell">
    <AppHeader :ws-status="wsStatus" @reconnect="reconnectAllWs" />

    <main class="main-wrap">
      <!-- Global Stand Command Strip (Golden Wind Ornate Baroque Cartouche) -->
      <section class="command-strip jojo-harlequin">
        <BaroqueFrame :crown="true" />

        <div class="summary-block">
          <span class="summary-label">
            <span class="label-gem" aria-hidden="true">◆</span>
            {{ t(lang, 'onlineCount') }}
          </span>
          <div class="summary-value num">
            <strong class="val-emerald">{{ summary.online }}</strong>
            <span class="val-slash">/</span>
            <span>{{ summary.total }}</span>
            <span v-if="summary.offline > 0" class="val-retired">
              ({{ summary.offline }} {{ t(lang, 'offlineCount') }})
            </span>
          </div>
        </div>

        <div class="summary-block">
          <span class="summary-label">
            <span class="label-gem" aria-hidden="true">◆</span>
            {{ t(lang, 'globalBandwidth') }}
          </span>
          <div class="summary-value num">
            <span class="val-emerald">↓ {{ formatSpeed(summary.speedIn) }}</span>
            <span class="val-gold">↑ {{ formatSpeed(summary.speedOut) }}</span>
          </div>
        </div>

        <div class="summary-block">
          <span class="summary-label">
            <span class="label-gem" aria-hidden="true">◆</span>
            {{ t(lang, 'globalTraffic') }}
          </span>
          <div class="summary-value num">
            <span>↓ {{ formatBytes(summary.monthlyRx, 1) }}</span>
            <span>↑ {{ formatBytes(summary.monthlyTx, 1) }}</span>
          </div>
        </div>

        <div v-if="quotaAlerts.length" class="summary-block summary-block--alert">
          <span class="summary-label">
            <span class="label-gem label-gem--accent" aria-hidden="true">◆</span>
            {{ t(lang, 'quotaAlert') }}
          </span>
          <div class="alert-list">
            <button
              v-for="a in quotaAlerts"
              :key="a.id"
              type="button"
              class="alert-chip"
              :class="`alert--${a.level}`"
              @click="goServer(a)"
            >
              <span class="alert-chip__inner">
                <strong>{{ a.name }}</strong>
                <span class="num">{{ a.percent.toFixed(1) }}%</span>
                <span v-if="a.hasResetDay" class="num">
                  · {{ a.daysUntilReset === 0 ? t(lang, 'resetToday') : `${a.daysUntilReset}d` }}
                </span>
              </span>
            </button>
          </div>
        </div>
      </section>

      <!-- Group Filter & Search Bar (Golden Wind Cartouche Tabs) -->
      <section class="filter-bar">
        <div class="group-tabs" role="tablist">
          <button
            type="button"
            class="group-tab"
            :class="{ 'is-active': selectedGroup === '' }"
            @click="selectedGroup = ''"
          >
            <span class="tab-gem" aria-hidden="true">◆</span>
            {{ t(lang, 'allGroups') }}
            <span class="tab-count num">{{ servers.length }}</span>
          </button>
          <button
            v-for="g in groups"
            :key="g.name"
            type="button"
            class="group-tab"
            :class="{ 'is-active': selectedGroup === g.name }"
            @click="selectedGroup = g.name"
          >
            <span class="tab-gem" aria-hidden="true">◆</span>
            {{ g.name }}
            <span class="tab-count num">{{ g.count }}</span>
          </button>
        </div>

        <input
          v-model.trim="searchQuery"
          type="search"
          class="search-input"
          :placeholder="t(lang, 'searchPlaceholder')"
        />
      </section>

      <!-- Loading / Error / Empty States -->
      <div v-if="loading" class="state-panel jojo-harlequin">
        <BaroqueFrame />
        <MenacingMark variant="menacing" class="state-menacing" />
        <p>{{ t(lang, 'loading') }}</p>
      </div>

      <div v-else-if="loadError" class="state-panel state-panel--error jojo-harlequin">
        <BaroqueFrame />
        <p>{{ t(lang, 'loadError') }}: {{ loadError }}</p>
        <button type="button" class="retry-btn" @click="loadInitial">
          {{ t(lang, 'retry') }}
        </button>
      </div>

      <div v-else-if="!filteredServers.length" class="state-panel jojo-harlequin">
        <BaroqueFrame />
        <p>{{ t(lang, 'noServers') }}</p>
      </div>

      <!-- Stand Cards Grid -->
      <section v-else class="stand-grid">
        <StandCard
          v-for="srv in filteredServers"
          :key="srv.id"
          :server="srv"
          :site-config="siteConfig || {}"
          :sys-config="sysConfig"
          :lang="lang"
          :now-ts="nowTs"
        />
      </section>
    </main>

    <AppFooter />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import AppHeader from '../components/AppHeader.vue'
import AppFooter from '../components/AppFooter.vue'
import StandCard from '../components/StandCard.vue'
import MenacingMark from '../components/MenacingMark.vue'
import BaroqueFrame from '../components/BaroqueFrame.vue'
import { useAppState } from '../composables/useAppState.js'
import { createServerWs, fetchServers } from '../utils/api.js'
import { ApiError, redirectToAdminLogin } from '../utils/http.js'
import {
  calcTrafficCycle,
  formatBytes,
  formatSpeed,
  isServerOnline,
  mergeServerSample
} from '../utils/metrics.js'
import { t } from '../utils/i18n.js'

const router = useRouter()
const { siteConfig, lang, turnstileRequired } = useAppState()

const servers = ref([])
const sysConfig = ref({})
const loading = ref(true)
const loadError = ref('')
const wsStatus = ref('connecting')
const selectedGroup = ref('')
const searchQuery = ref('')
const nowTs = ref(Date.now())

let wsClients = []
let baseServerIds = new Map()
// Throttled buffer: apply WS batchUpdate at most once per 1000ms per CFSM rules
const pendingSamples = new Map()
let flushTimer = null
let clockTimer = null

function flushBufferedUpdates() {
  flushTimer = null
  if (!pendingSamples.size) return
  const nextList = servers.value.map((srv) => {
    const patch = pendingSamples.get(srv.id)
    if (!patch) return srv
    return mergeServerSample(srv, patch.data, patch.ts)
  })
  pendingSamples.clear()
  servers.value = nextList
  nowTs.value = Date.now()
}

function handleBatchUpdate(updates) {
  for (const upd of updates) {
    const sid = upd?.serverId
    if (!sid || !Array.isArray(upd.samples) || !upd.samples.length) continue
    const prev = pendingSamples.get(sid) || { data: {}, ts: 0 }
    for (const sample of upd.samples) {
      const payload = sample?.data || sample?.payload || sample?.metrics || sample
      if (payload && typeof payload === 'object') {
        Object.assign(prev.data, payload)
      }
      if (sample?.ts && Number(sample.ts) > prev.ts) {
        prev.ts = Number(sample.ts)
      }
    }
    pendingSamples.set(sid, prev)
  }

  if (!flushTimer) {
    flushTimer = setTimeout(flushBufferedUpdates, 1000)
  }
}

function closeAllWs(reason = 'closed') {
  for (const c of wsClients) {
    c.close(reason)
  }
  wsClients = []
}

function connectAllWs() {
  closeAllWs('closed')
  if (document.hidden || turnstileRequired.value) return
  const timeoutMinutes = Number(siteConfig.value?.frontend_ws_timeout_minutes) || 0

  for (const [base, ids] of baseServerIds.entries()) {
    if (!ids.length) continue
    const client = createServerWs({
      base,
      subscribe: 'all',
      ids,
      timeoutMinutes,
      onBatchUpdate: handleBatchUpdate,
      onStatusChange: (status) => {
        wsStatus.value = status
      }
    })
    wsClients.push(client)
  }
}

function reconnectAllWs() {
  loadInitial()
}

async function loadInitial() {
  if (turnstileRequired.value) return
  loading.value = servers.value.length === 0
  loadError.value = ''
  try {
    const res = await fetchServers()
    servers.value = res.servers
    sysConfig.value = res.sysConfig || {}
    baseServerIds = res.baseServerIds
    nowTs.value = Date.now()
    loading.value = false
    connectAllWs()
  } catch (err) {
    loading.value = false
    if (err instanceof ApiError && err.status === 401) {
      redirectToAdminLogin()
      return
    }
    if (err instanceof ApiError && err.status === 403) {
      return
    }
    loadError.value = err?.message || 'Unknown error'
  }
}

// Per CFSM rules: close WS when hidden; refresh once via REST and reconnect when visible again
function onVisibilityChange() {
  if (document.hidden) {
    closeAllWs('paused')
    wsStatus.value = 'paused'
  } else if (!turnstileRequired.value) {
    loadInitial()
  }
}

const groups = computed(() => {
  const counts = new Map()
  for (const s of servers.value) {
    const g = String(s.server_group || '').trim()
    if (!g) continue
    counts.set(g, (counts.get(g) || 0) + 1)
  }
  return [...counts.entries()].map(([name, count]) => ({ name, count }))
})

const filteredServers = computed(() => {
  const q = searchQuery.value.toLowerCase()
  return servers.value.filter((s) => {
    if (selectedGroup.value && String(s.server_group || '').trim() !== selectedGroup.value) {
      return false
    }
    if (!q) return true
    const hay = `${s.name || ''} ${s.region || ''} ${s.server_group || ''} ${s.tags || ''} ${s.os || ''}`.toLowerCase()
    return hay.includes(q)
  })
})

const summary = computed(() => {
  let online = 0
  let speedIn = 0
  let speedOut = 0
  let monthlyRx = 0
  let monthlyTx = 0
  for (const s of servers.value) {
    if (isServerOnline(s, nowTs.value)) {
      online += 1
      speedIn += Math.max(0, Number(s.net_in_speed) || 0)
      speedOut += Math.max(0, Number(s.net_out_speed) || 0)
    }
    monthlyRx += Math.max(0, Number(s.net_rx_monthly) || 0)
    monthlyTx += Math.max(0, Number(s.net_tx_monthly) || 0)
  }
  return {
    total: servers.value.length,
    online,
    offline: Math.max(0, servers.value.length - online),
    speedIn,
    speedOut,
    monthlyRx,
    monthlyTx
  }
})

const quotaAlerts = computed(() => {
  const alerts = []
  const now = new Date(nowTs.value)
  for (const s of servers.value) {
    const tc = calcTrafficCycle(s, now)
    if (tc.hasLimit && tc.level !== 'normal') {
      alerts.push({
        id: s.id,
        name: s.name || s.id,
        __apiBase: s.__apiBase,
        level: tc.level,
        percent: tc.percent,
        hasResetDay: tc.hasResetDay,
        daysUntilReset: tc.daysUntilReset
      })
    }
  }
  return alerts.sort((a, b) => b.percent - a.percent)
})

function goServer(a) {
  router.push({
    name: 'server-detail',
    params: { id: a.id },
    query: a.__apiBase ? { base: a.__apiBase } : undefined
  })
}

watch(turnstileRequired, (req) => {
  if (!req) {
    loadInitial()
  }
})

onMounted(() => {
  document.addEventListener('visibilitychange', onVisibilityChange)
  // Lightweight local-only clock tick (does NOT call any API) to keep online status & uptime fresh
  clockTimer = setInterval(() => {
    nowTs.value = Date.now()
  }, 30000)
  if (!turnstileRequired.value) {
    loadInitial()
  }
})

onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', onVisibilityChange)
  closeAllWs('closed')
  if (flushTimer) clearTimeout(flushTimer)
  if (clockTimer) clearInterval(clockTimer)
})
</script>

<style scoped>
.main-wrap {
  max-width: 1520px;
  margin: 0 auto;
  padding: 24px 20px 0;
  display: flex;
  flex-direction: column;
  gap: 18px;
}

/* Global Stand Command Strip — Official GW Ornate Cartouche */
.command-strip {
  position: relative;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 12px;
  backdrop-filter: blur(10px);
  border: 2px solid var(--border-gold);
  padding: 15px 20px;
  box-shadow: var(--comic-shadow);
}

.summary-block {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding-right: 14px;
  border-right: 1px solid var(--border-subtle);
}

.summary-block:last-child {
  border-right: none;
  padding-right: 0;
}

.summary-label {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  font-weight: 600;
  color: var(--ink-muted);
  letter-spacing: 0.03em;
}

.label-gem {
  font-size: 8px;
  color: var(--gold);
}

.label-gem--accent {
  color: var(--accent);
}

.summary-value {
  display: flex;
  align-items: baseline;
  gap: 10px;
  font-size: 16px;
  font-weight: 700;
  color: var(--ink);
  flex-wrap: wrap;
}

.val-emerald {
  color: var(--emerald);
}

.val-gold {
  color: var(--gold);
}

.val-slash {
  color: var(--ink-muted);
  margin: 0 -6px;
}

.val-retired {
  font-size: 12px;
  color: var(--crimson);
}

.alert-list {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* ASBR-style Skewed Slanted Alert Ribbon */
.alert-chip {
  display: inline-flex;
  align-items: center;
  padding: 3px 12px;
  font-size: 12px;
  cursor: pointer;
  border: 1.5px solid var(--gold);
  background: var(--accent);
  color: var(--ink-on-accent);
  transform: skewX(-12deg);
  box-shadow: 2px 2px 0 rgba(0, 0, 0, 0.38);
  transition: transform 0.16s ease, filter 0.16s ease;
}

.alert-chip:hover {
  filter: brightness(1.1);
  transform: skewX(-12deg) translateY(-1px);
}

.alert-chip__inner {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  transform: skewX(12deg);
}

.alert-chip.alert--warn {
  border-color: var(--warn);
  background: var(--warn);
  color: #140b02;
}

/* Filter bar — Golden Wind Baroque Cartouche Tabs */
.filter-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.group-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 9px;
}

.group-tab {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  font-size: 12.5px;
  font-weight: 700;
  color: var(--ink);
  background: var(--bg-panel);
  border: 1.5px solid var(--border-gold);
  box-shadow: inset 0 0 0 2px var(--border-inner), 2px 2px 0 rgba(0, 0, 0, 0.22);
  cursor: pointer;
  letter-spacing: 0.02em;
  transition: border-color 0.2s, color 0.2s, background-color 0.2s, transform 0.15s;
}

.tab-gem {
  font-size: 7.5px;
  color: var(--gold);
}

.group-tab:hover {
  border-color: var(--accent);
  color: var(--gold);
  transform: translateY(-1px);
}

.group-tab.is-active {
  border-color: var(--gold);
  color: var(--ink-on-accent);
  background: var(--accent);
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.22), 3px 3px 0 rgba(0, 0, 0, 0.35);
}

.group-tab.is-active .tab-gem {
  color: var(--gold-bright);
}

.tab-count {
  font-size: 11px;
  opacity: 0.85;
}

.search-input {
  width: 248px;
  max-width: 100%;
  padding: 7px 13px;
  font-size: 13px;
  color: var(--ink);
  background: var(--bg-panel);
  border: 1.5px solid var(--border-gold);
  box-shadow: inset 0 0 0 2px var(--border-inner);
  outline: none;
}

.search-input::placeholder {
  color: var(--ink-muted);
}

.search-input:focus {
  border-color: var(--accent);
}

/* Stand Grid: 4 columns on wide desktop, 3 on laptop, 2 on tablet, 1 on mobile */
.stand-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 20px 15px;
}

.state-panel {
  position: relative;
  padding: 56px 20px;
  text-align: center;
  border: 2px solid var(--border-gold);
  color: var(--ink-muted);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  box-shadow: var(--comic-shadow);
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
  border: 1.5px solid var(--gold);
  background: var(--accent);
  color: var(--ink-on-accent);
  font-weight: 700;
  cursor: pointer;
}

@media (max-width: 1380px) {
  .stand-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 1020px) {
  .stand-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .summary-block {
    border-right: none;
    padding-right: 0;
  }
}

@media (max-width: 680px) {
  .stand-grid {
    grid-template-columns: 1fr;
  }

  .main-wrap {
    padding: 16px 12px 0;
  }

  .search-input {
    width: 100%;
  }
}
</style>
