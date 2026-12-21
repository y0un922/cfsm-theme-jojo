<template>
  <article
    class="stand-card jojo-harlequin"
    :class="[
      { 'is-retired': !online, 'is-quota-warn': traffic.level === 'warn', 'is-quota-over': traffic.level === 'over' }
    ]"
    tabindex="0"
    role="button"
    @click="openDetail"
    @keydown.enter.prevent="openDetail"
  >
    <!-- Official JoJo Baroque Filigree Corners & Crown Crest -->
    <BaroqueFrame :crown="true" />

    <!-- Subtle Araki comic halftone accent in top-right corner -->
    <span class="halftone-corner" aria-hidden="true" />

    <!-- Header Row -->
    <header class="card-head">
      <div class="card-head-top">
        <div class="card-identity">
          <img
            v-if="flagUrl"
            :src="flagUrl"
            :alt="server.region"
            class="flag-icon"
            loading="lazy"
            @error="hideImg"
          />
          <h3 class="stand-name" :title="server.name || server.id">
            <span class="stand-bracket" aria-hidden="true">『</span>{{ server.name || server.id }}<span class="stand-bracket" aria-hidden="true">』</span>
          </h3>
        </div>

        <div class="status-cluster">
          <div v-if="!online" class="status-badge status-badge--retired">
            <span>RETIRED!</span>
            <small>{{ t(lang, 'standRetired') }}</small>
          </div>
          <div v-else-if="traffic.level === 'over'" class="status-badge status-badge--overdrive">
            <span class="badge-unskew">
              <MenacingMark variant="menacing" class="badge-menacing badge-menacing--light" />
              <span>OVERDRIVE</span>
            </span>
          </div>
          <div v-else class="status-badge status-badge--active">
            <span class="badge-unskew">
              <MenacingMark variant="menacing" class="badge-menacing" />
              <span>{{ t(lang, 'standActive') }}</span>
            </span>
          </div>
        </div>
      </div>

      <div class="sub-specs">
        <img :src="osIconUrl" :alt="server.os || 'OS'" class="os-icon" loading="lazy" @error="hideImg" />
        <span class="spec-text">{{ shortOs }}</span>
        <span v-if="server.cpu_cores" class="spec-sep">/</span>
        <span v-if="server.cpu_cores" class="spec-text">{{ server.cpu_cores }}C</span>
        <span v-if="server.ram_total" class="spec-text">{{ formatMiB(server.ram_total) }}</span>
        <span v-if="server.server_group" class="group-chip">{{ server.server_group }}</span>
      </div>

      <div class="head-divider" aria-hidden="true">
        <span class="divider-line" />
        <span class="divider-gem">◆</span>
        <span class="divider-line" />
      </div>
    </header>

    <!-- Core Split: Mini Stand Stat Wheel + Segmented Stand Power Gauges -->
    <div class="card-core">
      <div class="radar-col">
        <StandRadar
          :stats="standStats"
          :online="online"
          :lang="lang"
          :uid="server.id"
          size="mini"
        />
      </div>

      <div class="metrics-col">
        <!-- CPU -->
        <div class="meter-row">
          <div class="meter-label">
            <span>{{ t(lang, 'cpu') }}</span>
            <strong class="num">{{ cpuPct.toFixed(1) }}%</strong>
          </div>
          <SegmentedBar :percent="cpuPct" :segments="16" tone="gold" />
        </div>

        <!-- RAM -->
        <div class="meter-row">
          <div class="meter-label">
            <span>{{ t(lang, 'ram') }}</span>
            <strong class="num">
              {{ ramPct.toFixed(0) }}%
              <em class="sub-num">{{ formatMiB(server.ram_used) }}/{{ formatMiB(server.ram_total) }}</em>
            </strong>
          </div>
          <SegmentedBar :percent="ramPct" :segments="16" :tone="ramPct >= 88 ? 'crimson' : 'accent'" />
        </div>

        <!-- Disk -->
        <div class="meter-row">
          <div class="meter-label">
            <span>{{ t(lang, 'disk') }}</span>
            <strong class="num">
              {{ diskPct.toFixed(0) }}%
              <em class="sub-num">{{ formatMiB(server.disk_used) }}/{{ formatMiB(server.disk_total) }}</em>
            </strong>
          </div>
          <SegmentedBar :percent="diskPct" :segments="16" :tone="diskPct >= 88 ? 'crimson' : 'emerald'" />
        </div>

        <!-- Live Speed + Uptime -->
        <div class="live-io-row">
          <div class="io-pair">
            <span class="io-down num">↓{{ formatSpeed(server.net_in_speed) }}</span>
            <span class="io-up num">↑{{ formatSpeed(server.net_out_speed) }}</span>
          </div>
          <span class="uptime-chip num">{{ formatUptime(uptimeSec, lang) }}</span>
        </div>
      </div>
    </div>

    <!-- Highlighted Monthly Traffic & Reset Day Plaque -->
    <section v-if="showTraffic" class="traffic-plaque" :class="`level--${traffic.level}`">
      <div class="traffic-top">
        <div class="traffic-usage">
          <span class="calc-tag">{{ t(lang, `calc_${traffic.calcType}`) }}</span>
          <strong class="num usage-main">
            <template v-if="traffic.hasLimit">
              {{ formatGiB(traffic.usedGiB) }}
              <span class="usage-slash">/</span>
              {{ formatGiB(traffic.limitGiB) }}
            </template>
            <template v-else>
              {{ formatGiB(traffic.usedGiB) }}
              <span class="usage-slash">/</span>
              <span class="usage-inf">∞</span>
            </template>
          </strong>
        </div>

        <span v-if="traffic.hasLimit" class="usage-pct num">
          {{ traffic.percent.toFixed(1) }}%
        </span>
        <span v-else class="usage-pct usage-pct--inf">
          ∞ {{ t(lang, 'trafficUnlimited') }}
        </span>
      </div>

      <div v-if="traffic.hasResetDay" class="reset-badge" :class="{ 'is-soon': traffic.daysUntilReset <= 5 }">
        <span class="reset-day-text">{{ t(lang, 'resetEveryDay', { day: traffic.resetDay }) }}</span>
        <span class="reset-countdown num">
          {{
            traffic.daysUntilReset === 0
              ? t(lang, 'resetToday')
              : t(lang, 'resetCountdown', { days: traffic.daysUntilReset, date: traffic.nextResetShort })
          }}
        </span>
      </div>

      <div v-if="traffic.hasLimit" class="traffic-bar-wrap">
        <SegmentedBar
          :percent="traffic.percent"
          :segments="20"
          :tone="traffic.level === 'over' ? 'crimson' : traffic.level === 'warn' ? 'warn' : 'gold'"
        />
        <div class="traffic-subline num">
          <span>↓{{ formatGiB(traffic.rxGiB) }} ↑{{ formatGiB(traffic.txGiB) }}</span>
          <span v-if="traffic.overageGiB > 0" class="overage-flag">
            {{ t(lang, 'trafficOver', { over: formatGiB(traffic.overageGiB) }) }}
          </span>
          <span v-else>
            {{ t(lang, 'trafficRemaining') }} {{ formatGiB(traffic.remainingGiB) }}
          </span>
        </div>
      </div>

      <!-- Balanced Infinity Strip for unmetered servers so card heights align cleanly -->
      <div v-else class="traffic-bar-wrap">
        <div class="inf-bar" aria-hidden="true">
          <span v-for="i in 20" :key="i" class="inf-seg" />
        </div>
        <div class="traffic-subline num">
          <span>↓{{ formatGiB(traffic.rxGiB) }} ↑{{ formatGiB(traffic.txGiB) }}</span>
          <span class="inf-flag">{{ lang === 'zh' ? '本月累计 · 不限额' : 'Monthly · No cap' }}</span>
        </div>
      </div>
    </section>

    <!-- Junimo-style Rectangular Three-Carrier Latency & Loss Blocks (from servers[].ping/loss only) -->
    <section v-if="channels.length" class="latency-strip">
      <LatencyBlocks
        :channels="channels"
        :ping-window="server.ping || []"
        :loss-window="server.loss || []"
        :show-history-blocks="showThreeNetBlocks"
        :lang="lang"
      />
    </section>

    <!-- Footer Metadata: Billing, Expiry & Tags -->
    <footer v-if="hasFooterMeta" class="card-foot">
      <div v-if="(showPrice && priceLabel) || (showExpire && expireInfo)" class="meta-billing">
        <span v-if="showPrice && priceLabel" class="meta-pill meta-pill--gold">
          {{ priceLabel }}
          <em v-if="server.auto_renewal === '1' || server.auto_renewal === true" class="auto-flag">↻</em>
        </span>
        <span
          v-if="showExpire && expireInfo"
          class="meta-pill"
          :class="{ 'meta-pill--danger': expireInfo.expired || expireInfo.expiringSoon }"
        >
          {{ expireInfo.dateStr }}
          <em class="num">
            ({{ expireInfo.expired ? t(lang, 'expired') : t(lang, 'daysLeft', { days: expireInfo.daysLeft }) }})
          </em>
        </span>
      </div>

      <div v-if="tagList.length" class="tag-row">
        <span v-for="tag in tagList.slice(0, 3)" :key="tag" class="tag-chip">{{ tag }}</span>
      </div>
    </footer>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import StandRadar from './StandRadar.vue'
import LatencyBlocks from './LatencyBlocks.vue'
import SegmentedBar from './SegmentedBar.vue'
import MenacingMark from './MenacingMark.vue'
import BaroqueFrame from './BaroqueFrame.vue'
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
  isServerOnline,
  parseExpireInfo
} from '../utils/metrics.js'
import { t } from '../utils/i18n.js'

const props = defineProps({
  server: { type: Object, required: true },
  siteConfig: { type: Object, default: () => ({}) },
  sysConfig: { type: Object, default: () => ({}) },
  lang: { type: String, default: 'zh' },
  nowTs: { type: Number, default: () => Date.now() }
})

const router = useRouter()

const online = computed(() => isServerOnline(props.server, props.nowTs))
const flagUrl = computed(() => getFlagUrl(props.server.region))
const osIconUrl = computed(() => getOsIconUrl(props.server.os))

const shortOs = computed(() => {
  const s = String(props.server.os || '').trim()
  if (!s) return 'Linux'
  return s.replace(/\s+LTS$/i, '').slice(0, 22)
})

const cpuPct = computed(() => Math.min(100, Math.max(0, Number(props.server.cpu) || 0)))
const ramPct = computed(() => {
  const tot = Number(props.server.ram_total) || 0
  const used = Number(props.server.ram_used) || 0
  return tot > 0 ? Math.min(100, (used / tot) * 100) : 0
})
const diskPct = computed(() => {
  const tot = Number(props.server.disk_total) || 0
  const used = Number(props.server.disk_used) || 0
  return tot > 0 ? Math.min(100, (used / tot) * 100) : 0
})

const uptimeSec = computed(() => calcUptimeSeconds(props.server.boot_time, props.nowTs))
const traffic = computed(() => calcTrafficCycle(props.server, new Date(props.nowTs)))
const channels = computed(() => getCarrierChannels(props.server, props.siteConfig, props.sysConfig))

const showTraffic = computed(() => props.sysConfig?.show_tf !== false)
const showPrice = computed(() => props.sysConfig?.show_price !== false)
const showExpire = computed(() => props.sysConfig?.show_expire !== false)

const showThreeNetBlocks = computed(
  () =>
    props.sysConfig?.show_three_net_details === true &&
    Array.isArray(props.server.ping) &&
    props.server.ping.length > 0
)

const standStats = computed(() =>
  computeStandStats(props.server, online.value, props.siteConfig, props.sysConfig)
)

const priceLabel = computed(() => formatBillingPrice(props.server, props.lang))
const expireInfo = computed(() => parseExpireInfo(props.server.expire_date, new Date(props.nowTs)))

const tagList = computed(() =>
  String(props.server.tags || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
)

const hasFooterMeta = computed(
  () => (showPrice.value && priceLabel.value) || (showExpire.value && expireInfo.value) || tagList.value.length > 0
)

function openDetail() {
  router.push({
    name: 'server-detail',
    params: { id: props.server.id },
    query: props.server.__apiBase ? { base: props.server.__apiBase } : undefined
  })
}

function hideImg(e) {
  e.target.style.display = 'none'
}
</script>

<style scoped>
.stand-card {
  position: relative;
  backdrop-filter: blur(10px);
  border: 2px solid var(--border-gold);
  padding: 15px 14px 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: pointer;
  box-shadow: var(--comic-shadow);
  transition: border-color 0.18s ease, background-color 0.18s ease, box-shadow 0.18s ease, transform 0.18s ease;
  outline: none;
  overflow: visible;
}

.stand-card:hover,
.stand-card:focus-visible {
  border-color: var(--gold);
  background-color: var(--bg-panel-hover);
  transform: translateY(-2px);
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.45), 5px 5px 0 color-mix(in srgb, var(--accent) 55%, var(--gold));
}

.stand-card.is-retired {
  border-color: var(--crimson);
  opacity: 0.9;
}

.stand-card.is-quota-over {
  border-color: var(--accent);
  box-shadow: 0 10px 26px rgba(230, 0, 126, 0.24), 4px 4px 0 color-mix(in srgb, var(--accent) 72%, #000);
}

.halftone-corner {
  position: absolute;
  top: 5px;
  right: 5px;
  width: 136px;
  height: 66px;
  pointer-events: none;
  background-image: radial-gradient(var(--halftone-dot) 1.5px, transparent 1.5px);
  background-size: 7px 7px;
  mask-image: linear-gradient(225deg, rgba(0, 0, 0, 0.9) 0%, transparent 72%);
  -webkit-mask-image: linear-gradient(225deg, rgba(0, 0, 0, 0.9) 0%, transparent 72%);
}

.card-head {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.card-head-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-identity {
  display: flex;
  align-items: center;
  gap: 7px;
  min-width: 0;
}

.flag-icon {
  width: 24px;
  height: 17px;
  object-fit: cover;
  border: 1.5px solid var(--border-gold);
  flex-shrink: 0;
}

.stand-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 14.5px;
  font-weight: 800;
  color: var(--ink) !important;
  letter-spacing: 0.02em;
  line-height: 1.2;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.stand-bracket {
  color: var(--accent);
  font-weight: 900;
  margin: 0 1px;
}

.sub-specs {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--ink-muted);
  white-space: nowrap;
  overflow: hidden;
}

.group-chip {
  font-size: 10px;
  font-weight: 700;
  padding: 0 6px;
  border: 1px solid var(--border-gold);
  color: var(--gold);
  background: var(--bg-elevated);
  margin-left: auto;
  flex-shrink: 0;
}

.head-divider {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-top: 2px;
}

.divider-line {
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, transparent, var(--border-gold), transparent);
}

.divider-gem {
  font-size: 7px;
  color: var(--accent);
  line-height: 1;
}

.os-icon {
  width: 14px;
  height: 14px;
  object-fit: contain;
}

.spec-sep {
  opacity: 0.4;
}

.status-cluster {
  flex-shrink: 0;
}

/* ASBR-inspired Skewed Status Ribbons */
.status-badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  font-size: 10px;
  font-weight: 800;
  border: 1.5px solid transparent;
  white-space: nowrap;
  letter-spacing: 0.03em;
}

.badge-unskew {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  transform: skewX(11deg);
}

.status-badge--active {
  color: var(--emerald);
  border-color: color-mix(in srgb, var(--emerald) 65%, transparent);
  background: color-mix(in srgb, var(--emerald) 12%, var(--bg-panel-solid));
  transform: skewX(-11deg);
}

.status-badge--overdrive {
  color: var(--ink-on-accent);
  border-color: var(--gold-bright);
  background: var(--accent);
  font-family: var(--font-display);
  letter-spacing: 0.04em;
  transform: skewX(-11deg);
  box-shadow: 2px 2px 0 rgba(0, 0, 0, 0.45);
}

.badge-menacing {
  width: 24px;
  height: 11px;
  color: var(--accent);
}

.badge-menacing--light {
  color: var(--gold-bright);
}

.status-badge--retired {
  flex-direction: column;
  align-items: center;
  line-height: 1.05;
  padding: 3px 9px;
  color: #ffffff;
  border: 2px solid var(--gold);
  background: var(--crimson);
  transform: rotate(-5deg);
  font-family: var(--font-display);
  letter-spacing: 0.06em;
  box-shadow: 2px 2px 0 rgba(0, 0, 0, 0.65);
}

.status-badge--retired small {
  font-family: var(--font-ui);
  font-size: 9px;
  letter-spacing: 0.08em;
}

/* Core two-column split */
.card-core {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 124px 1fr;
  gap: 10px;
  align-items: center;
}

.radar-col {
  display: flex;
  justify-content: center;
}

.metrics-col {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 0;
}

.meter-row {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.meter-label {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  font-size: 11px;
  color: var(--ink-muted);
  gap: 4px;
}

.meter-label strong {
  color: var(--ink);
  font-weight: 700;
  white-space: nowrap;
}

.sub-num {
  font-style: normal;
  font-weight: 400;
  font-size: 10px;
  color: var(--ink-muted);
  margin-left: 3px;
}

.live-io-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 4px;
  padding-top: 4px;
  border-top: 1px dashed var(--border-subtle);
  font-size: 11px;
}

.io-pair {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
}

.io-down {
  color: var(--emerald);
  font-weight: 700;
}

.io-up {
  color: var(--gold);
  font-weight: 700;
}

.uptime-chip {
  color: var(--ink-muted);
  font-size: 10.5px;
  white-space: nowrap;
}

/* Traffic & Reset Day Plaque */
.traffic-plaque {
  position: relative;
  z-index: 1;
  background: var(--bg-elevated);
  border: 1.5px solid var(--border-gold);
  border-left: 3.5px solid var(--gold);
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.traffic-plaque.level--warn {
  border-left-color: var(--warn);
}

.traffic-plaque.level--over {
  border-color: color-mix(in srgb, var(--accent) 75%, transparent);
  border-left: 3.5px solid var(--accent);
  background: color-mix(in srgb, var(--accent) 11%, var(--bg-elevated));
}

.traffic-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.traffic-usage {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.calc-tag {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 5px;
  background: var(--bg-panel-solid);
  border: 1px solid var(--border-gold);
  color: var(--gold);
  flex-shrink: 0;
}

.usage-main {
  font-size: 12px;
  color: var(--ink);
  white-space: nowrap;
}

.usage-slash {
  color: var(--ink-muted);
  margin: 0 1px;
}

.usage-inf {
  color: var(--gold);
  font-family: var(--font-display);
  font-size: 13px;
}

.usage-pct {
  color: var(--gold);
  font-size: 12px;
  font-weight: 700;
  flex-shrink: 0;
}

.usage-pct--inf {
  font-size: 11px;
  color: var(--accent);
}

.level--over .usage-pct {
  color: var(--accent);
}

.reset-badge {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 2px 8px;
  background: var(--bg-panel-solid);
  border: 1px solid var(--border-gold);
  font-size: 11px;
}

.reset-badge.is-soon {
  border-color: var(--accent);
}

.reset-day-text {
  color: var(--gold);
  font-weight: 700;
}

.reset-countdown {
  color: var(--ink);
  font-size: 11px;
}

.traffic-bar-wrap {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.inf-bar {
  display: grid;
  grid-template-columns: repeat(20, 1fr);
  gap: 2px;
  height: 7px;
}

.inf-seg {
  display: block;
  height: 100%;
  background: linear-gradient(180deg, color-mix(in srgb, var(--gold) 52%, transparent), color-mix(in srgb, var(--accent) 32%, transparent));
  border: 1px solid color-mix(in srgb, var(--gold) 35%, transparent);
}

.traffic-subline {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  color: var(--ink-muted);
  gap: 8px;
}

.overage-flag {
  color: var(--accent);
  font-weight: 700;
}

.inf-flag {
  color: var(--gold);
  font-weight: 600;
}

/* Latency block strip */
.latency-strip {
  position: relative;
  z-index: 1;
  padding-top: 4px;
  border-top: 1px dashed var(--border-subtle);
}

/* Footer */
.card-foot {
  position: relative;
  z-index: 1;
  margin-top: auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  flex-wrap: wrap;
  padding-top: 8px;
  border-top: 1px solid var(--border-subtle);
  font-size: 11px;
}

.meta-billing {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.meta-pill {
  color: var(--ink-muted);
}

.meta-pill em {
  font-style: normal;
}

.meta-pill--gold {
  color: var(--gold);
  font-weight: 700;
}

.auto-flag {
  margin-left: 2px;
  color: var(--emerald);
}

.meta-pill--danger {
  color: var(--crimson);
  font-weight: 700;
}

.tag-row {
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}

.tag-chip {
  font-size: 10.5px;
  padding: 1px 6px;
  border: 1px solid var(--border-subtle);
  color: var(--ink-muted);
  background: var(--bg-panel-solid);
}

@media (max-width: 480px) {
  .card-core {
    grid-template-columns: 1fr;
    justify-items: center;
  }

  .metrics-col {
    width: 100%;
  }
}
</style>
