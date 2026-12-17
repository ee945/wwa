<template>
  <div class="history-view">
    <div class="page-head">
      <h2>往期活动</h2>
      <p class="page-desc" v-if="event">
        {{ event.name }}
        <span v-if="event.start_date">· 起 {{ fmtDate(event.start_date) }}</span>
        <span v-if="event.end_date">· 止 {{ fmtDate(event.end_date) }}</span>
        <span v-if="event.locked" class="lock-hint">· 🔒 已锁定（只读）</span>
        <span v-else class="unlock-hint">· 未锁定</span>
      </p>
    </div>

    <!-- 战绩汇总 -->
    <div class="stat-grid">
      <div class="card stat-card">
        <div class="stat-label">总 QSO 数</div>
        <div class="stat-value">{{ summary.qso }}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">总得分</div>
        <div class="stat-value">{{ summary.score }}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">记录数</div>
        <div class="stat-value">{{ scopedLogs.length }}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">参与呼号</div>
        <div class="stat-value">{{ ranking.length }}</div>
      </div>
    </div>

    <!-- 呼号排行 -->
    <div class="card section">
      <h3 class="section-title">呼号排行</h3>
      <div v-if="ranking.length === 0" class="empty">该活动暂无通联数据</div>
      <table v-else class="table-wrap">
        <thead>
          <tr>
            <th>排名</th>
            <th>呼号</th>
            <th>QSO 数</th>
            <th>得分</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(r, i) in ranking" :key="r.callsign">
            <td><span :class="['rank', achievementColor(r.score)]">{{ i + 1 }}</span></td>
            <td class="callsign-cell">{{ r.callsign }}</td>
            <td>{{ r.qso }}</td>
            <td :class="['score-cell', achievementColor(r.score)]">{{ r.score }}<span v-if="achievementIcon(r.score)" class="ach-icon">{{ achievementIcon(r.score) }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 日志列表（只读，仅本人） -->
    <div class="card section">
      <h3 class="section-title">我的通联日志（{{ myGroups.length }} 条）</h3>
      <div v-if="loading" class="empty">加载中…</div>
      <div v-else-if="myGroups.length === 0" class="empty">你在该活动暂无日志记录</div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>日期</th>
              <th>模式</th>
              <th v-for="b in visibleBands" :key="b.key">{{ b.label }}</th>
              <th>QSO</th>
              <th>得分</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in myGroups" :key="log.id">
              <td>{{ formatDate(log.date) }}</td>
              <td><span :class="['badge', modeBadge(log.mode)]">{{ log.mode }}</span></td>
              <td v-for="b in visibleBands" :key="b.key" class="band-cell">
                <button
                  class="band-num"
                  :class="{ zero: bandCount(log, b.key) === 0, active: isPopover(log, b.key) }"
                  type="button"
                  :disabled="bandCount(log, b.key) === 0"
                  @click.stop="togglePopover($event, log, b.key)"
                >{{ bandCount(log, b.key) }}</button>
              </td>
              <td>{{ log.qso }}</td>
              <td class="score-cell">{{ log.score }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 通联明细（与通联日志页共用组件） -->
    <LogDetailTable :rows="scopedMyRows" :self-call="myCallsign" />

    <!-- 主控台 × 波段 模式通联汇总 -->
    <div class="card section matrix-card">
      <h3 class="section-title">主控台通联汇总</h3>
      <div v-if="matrixRows.length === 0" class="empty">该活动暂无主控台通联数据</div>
      <div v-else class="matrix-scroll">
        <table class="matrix-table">
          <thead>
            <tr>
              <th class="mx-self">{{ myCallsign || '呼号' }}</th>
              <th v-for="b in matrixBands" :key="b.key">{{ b.label }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in matrixRows" :key="row.call">
              <th class="mx-call">{{ row.call }}</th>
              <td v-for="b in matrixBands" :key="b.key">
                <span v-for="m in row.cells[b.key]" :key="m" class="mx-mode">{{ m }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- 呼号浮层 -->
    <Teleport to="body">
      <div
        v-if="popover.show"
        class="callsign-popover"
        :style="{ left: popover.x + 'px', top: popover.y + 'px' }"
        @click.stop
      >
        <div class="pop-head">
          <span>{{ popover.title }}</span>
          <button class="pop-close" type="button" @click="closePopover">×</button>
        </div>
        <ul class="pop-list">
          <li v-for="cs in popover.callsigns" :key="cs">{{ cs }}</li>
        </ul>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRoute } from 'vue-router'
import { pb } from '../lib/pb'
import { useEvents } from '../stores/events'
import { useUser } from '../stores/user'
import { aggregate, recordScore, achievementColor, achievementIcon, groupRows, normalizeRow, BANDS, MODES } from '../lib/scoring'
import { rowsInEventRange } from '../lib/date'
import LogDetailTable from '../components/LogDetailTable.vue'

const route = useRoute()
const events = useEvents()
const user = useUser()

const logs = ref([])      // 该活动的全站窄表行（用于呼号排行 + 战绩汇总）
const myRows = ref([])    // 本人窄表行（用于日志列表）
const loading = ref(false)
const event = ref(null)

const eventId = computed(() => route.params.id)

/** 该活动的可见波段 */
const visibleBands = computed(() => {
  if (!event.value) return BANDS
  const hidden = new Set((event.value.hidden_bands || '').split(',').map((s) => s.trim()).filter(Boolean))
  return BANDS.filter((b) => !hidden.has(b.key))
})

/** 只看该活动日期范围内的行：范围外不计分、不显示 */
const scopedLogs = computed(() => rowsInEventRange(logs.value, event.value))
const scopedMyRows = computed(() => rowsInEventRange(myRows.value, event.value))

const summary = computed(() => aggregate(scopedLogs.value))
const ranking = computed(() => buildRanking(scopedLogs.value))
const myGroups = computed(() => groupRows(scopedMyRows.value))

/** 本人呼号（汇总表头左上角显示） */
const myCallsign = computed(() => user.callsign || '')

/** 汇总列：全部波段，按 10m → 80m 排列（与官网矩阵一致） */
const matrixBands = computed(() => [...BANDS].reverse().map((b) => ({
  key: b.key,
  label: b.label.replace('米', 'm'),
})))

/** 该活动的主控台呼号（events.activator，规范化大写去重） */
const activatorCalls = computed(() => {
  const raw = event.value?.activator || ''
  const seen = new Set()
  const list = []
  for (const part of String(raw).split(/[\s,，;；]+/)) {
    const cs = part.trim().toUpperCase()
    if (cs && !seen.has(cs)) {
      seen.add(cs)
      list.push(cs)
    }
  }
  return list
})

/**
 * 汇总数据：行 = 主控台呼号（活动 activator 清单，字母排序；日志中出现但不在清单里的呼号也补一行，避免漏计），
 * 单元格 = 本人在该波段通过该呼号的模式（有序去重；没有则不显示任何标签 = 为空）。
 */
const matrixRows = computed(() => {
  const cellMap = new Map() // call -> bandKey -> Set(mode)
  for (const raw of scopedMyRows.value) {
    const n = normalizeRow(raw)
    if (!n) continue
    let byBand = cellMap.get(n.call)
    if (!byBand) { byBand = new Map(); cellMap.set(n.call, byBand) }
    let modes = byBand.get(n.band)
    if (!modes) { modes = new Set(); byBand.set(n.band, modes) }
    modes.add(n.mode)
  }
  const calls = new Set(activatorCalls.value)
  for (const c of cellMap.keys()) calls.add(c)
  const bands = matrixBands.value
  return [...calls].sort().map((call) => {
    const cells = {}
    for (const b of bands) {
      const set = cellMap.get(call)?.get(b.key)
      cells[b.key] = set
        ? [...MODES.filter((m) => set.has(m)), ...[...set].filter((m) => !MODES.includes(m)).sort()]
        : []
    }
    return { call, cells }
  })
})

function buildRanking(rows) {
  const map = {}
  const seen = new Set()
  for (const raw of rows) {
    const r = normalizeRow(raw)
    if (!r) continue
    const key = [r.user, r.event, r.date, r.mode, r.band, r.call].join('\u0000')
    if (seen.has(key)) continue
    seen.add(key)
    const cs = raw.expand?.user?.callsign || raw.callsign || '未知'
    if (!map[cs]) map[cs] = { callsign: cs, qso: 0, score: 0 }
    map[cs].qso += 1
    map[cs].score += recordScore(r)
  }
  return Object.values(map).sort((a, b) => b.score - a.score)
}

function fmtDate(d) { return String(d || '').slice(0, 10) }
function formatDate(d) { return String(d || '').slice(0, 10) }
function modeBadge(m) { return 'badge-' + m.toLowerCase() }
function bandCount(group, key) { return (group.byBands?.[key] || []).length }

// ---- 呼号浮层 ----
const popover = ref({ show: false, x: 0, y: 0, date: '', mode: '', bandKey: null, callsigns: [], title: '' })

function isPopover(group, bandKey) {
  return popover.value.show && popover.value.date === group.date && popover.value.mode === group.mode && popover.value.bandKey === bandKey
}

function bandLabel(key) {
  const b = BANDS.find((x) => x.key === key)
  return b ? b.label : key
}

function togglePopover(ev, group, bandKey) {
  if (isPopover(group, bandKey)) { closePopover(); return }
  const callsigns = group.byBands?.[bandKey] || []
  const rect = ev.currentTarget.getBoundingClientRect()
  const popW = 180
  const popH = Math.min(40 + callsigns.length * 26, 320)
  let x = rect.left + rect.width / 2 - popW / 2
  let y = rect.bottom + 8
  if (x < 8) x = 8
  if (x + popW > window.innerWidth - 8) x = window.innerWidth - popW - 8
  if (y + popH > window.innerHeight - 8) y = rect.top - popH - 8
  popover.value = { show: true, x, y, date: group.date, mode: group.mode, bandKey, callsigns, title: `${formatDate(group.date)} · ${group.mode} · ${bandLabel(bandKey)}` }
}

function closePopover() { popover.value.show = false }

function onDocClick(e) {
  if (popover.value.show) {
    const el = e.target
    if (el && el.closest && el.closest('.callsign-popover')) return
    closePopover()
  }
}

async function loadData() {
  loading.value = true
  try {
    const ev = events.events.find((e) => e.id === eventId.value) || null
    event.value = ev

    // 1) 全站窄表行：用于呼号排行 + 战绩汇总
    const allFilter = pb.filter('event = {:e}', { e: eventId.value })
    const allRecords = await pb.collection('wwa_logs').getFullList({
      sort: '-date', filter: allFilter, expand: 'user',
    })
    logs.value = allRecords.map((r) => ({ ...r, callsign: r.expand?.user?.callsign || '' }))

    // 2) 本人窄表行：日志列表只看自己
    const me = pb.authStore.record?.id
    const myParts = [pb.filter('event = {:e}', { e: eventId.value })]
    if (me) {
      myParts.push(pb.filter('user = {:me}', { me }))
    }
    const myFilter = myParts.join(' && ')
    const myRecords = await pb.collection('wwa_logs').getFullList({
      sort: '-date', filter: myFilter, expand: 'user,by',
    })
    myRows.value = myRecords.map((r) => ({ ...r, callsign: r.expand?.user?.callsign || '' }))
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (!events.loaded) {
    events.load().then(() => loadData())
  } else {
    loadData()
  }
  document.addEventListener('click', onDocClick)
})

watch(eventId, () => {
  if (events.loaded) loadData()
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
})
</script>

<style scoped>
.page-head { margin-bottom: 20px; }
.page-head h2 { margin: 0 0 4px; font-size: 22px; }
.page-desc { color: var(--text-muted); font-size: 14px; margin: 0; }
.lock-hint { color: #ffc247; font-weight: 600; }
.unlock-hint { color: var(--primary); font-weight: 600; }

.stat-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 20px; }
.stat-card { text-align: center; }
.stat-label { color: var(--text-muted); font-size: 13px; margin-bottom: 6px; }
.stat-value { font-size: 32px; font-weight: 800; }

.section { margin-bottom: 20px; }
.section-title { margin: 0 0 14px; font-size: 16px; }

.rank { display: inline-flex; align-items: center; justify-content: center; width: 26px; height: 26px; border-radius: 50%; font-size: 13px; font-weight: 700; background: var(--bg-hover); color: var(--text-muted); }
.rank.ach-gold { background: var(--ach-gold); color: #fff; }
.rank.ach-silver { background: var(--ach-silver); color: #fff; }
.rank.ach-bronze { background: var(--ach-bronze); color: #fff; }

.callsign-cell { font-weight: 600; }
.score-cell { font-weight: 700; color: var(--text-muted); }
.band-cell { text-align: center; padding: 4px 2px; }
.band-num {
  display: inline-block; min-width: 26px; padding: 3px 8px;
  border: none; border-radius: 6px; background: transparent;
  font-size: 14px; font-weight: 700; color: var(--primary); cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.band-num:hover { background: var(--bg-hover); }
.band-num.zero { color: var(--text-muted); font-weight: 400; opacity: 0.45; }
.band-num.zero:hover { background: transparent; }
.band-num.zero:disabled { cursor: default; }
.band-num.active { background: var(--primary); color: #fff; }
.proxy-mark { font-size: 12px; color: #b39ddb; font-weight: 600; }
.text-muted { color: var(--text-muted); font-size: 13px; }
.empty { color: var(--text-muted); text-align: center; padding: 40px 0; font-size: 14px; }

/* ---- 主控台 × 波段 模式汇总矩阵 ---- */
.matrix-card { margin-bottom: 20px; }
.matrix-scroll {
  max-height: 520px;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card);
}
.matrix-table {
  width: 100%;
  min-width: 720px;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 13px;
}
.matrix-table th,
.matrix-table td {
  padding: 8px 10px;
  border-right: 1px solid var(--border);
  border-bottom: 1px solid var(--border);
  text-align: center;
  white-space: nowrap;
}
.matrix-table tr > *:last-child { border-right: none; }
.matrix-table tbody tr:last-child > * { border-bottom: none; }
.matrix-table thead th {
  position: sticky;
  top: 0;
  z-index: 2;
  background: #202429;
  color: var(--text);
  font-weight: 600;
}
.matrix-table thead th.mx-self {
  left: 0;
  z-index: 3;
  min-width: 104px;
  background: var(--primary);
  color: #1c1400;
  font-weight: 800;
  text-align: left;
}
.matrix-table tbody th.mx-call {
  position: sticky;
  left: 0;
  z-index: 1;
  background: var(--bg-card);
  color: var(--text);
  font-weight: 700;
  letter-spacing: 0.3px;
  text-align: left;
  border-right: 1px solid var(--border);
}
.matrix-table tbody tr:hover td,
.matrix-table tbody tr:hover th.mx-call { background: var(--bg-hover); }
.mx-mode {
  display: inline-block;
  margin: 1px 2px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--primary);
  color: #1a1400;
  font-size: 11px;
  font-weight: 800;
  line-height: 1.5;
}

.callsign-popover {
  position: fixed; z-index: 1000; width: 180px;
  background: var(--bg-card); border: 1px solid var(--border);
  border-radius: 10px; box-shadow: 0 8px 24px rgba(0, 0, 0, 0.5); overflow: hidden;
}
.pop-head { display: flex; align-items: center; justify-content: space-between; padding: 8px 12px; background: #202429; border-bottom: 1px solid var(--border); font-size: 12px; color: var(--text-muted); }
.pop-close { border: none; background: transparent; font-size: 18px; line-height: 1; color: var(--text-muted); cursor: pointer; padding: 0 2px; }
.pop-list { list-style: none; margin: 0; padding: 6px 0; max-height: 280px; overflow-y: auto; }
.pop-list li { padding: 5px 12px; font-size: 14px; font-weight: 600; font-family: 'SF Mono', Menlo, Consolas, monospace; color: var(--text); letter-spacing: 0.5px; }
.pop-list li + li { border-top: 1px solid var(--border-light); }

@media (max-width: 768px) {
  .stat-grid { grid-template-columns: repeat(2, 1fr); }
}
</style>
