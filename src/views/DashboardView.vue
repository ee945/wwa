<template>
  <div class="dashboard">
    <div class="page-head">
      <h2>实时战况</h2>
      <p class="page-desc">
        我的 WWA 通联总览
      </p>
    </div>

    <!-- 本人总览卡片 -->
    <div class="stat-grid">
      <div class="card stat-card">
        <div class="stat-label">我的 QSO 数</div>
        <div class="stat-value">{{ mineSummary.qso }}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">我的得分</div>
        <div class="stat-value" :class="achievementColor(mineSummary.score)">{{ mineSummary.score }}<span v-if="achievementIcon(mineSummary.score)" class="ach-icon">{{ achievementIcon(mineSummary.score) }}</span></div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">我的记录数</div>
        <div class="stat-value">{{ scopedMyLogs.length }}</div>
      </div>
      <div class="card stat-card">
        <div class="stat-label">我的排名</div>
        <div class="stat-value">{{ myRank > 0 ? '#' + myRank : '—' }}</div>
      </div>
    </div>

    <!-- 呼号排行（全站） -->
    <div class="card section">
      <h3 class="section-title">呼号排行</h3>
      <div v-if="ranking.length === 0" class="empty">暂无数据，快去记录第一条通联吧</div>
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
          <tr v-for="(r, i) in ranking" :key="r.callsign" :class="{ 'is-me': r.callsign === user.callsign }">
            <td>
              <span :class="['rank', achievementColor(r.score)]">{{ i + 1 }}</span>
            </td>
            <td class="callsign-cell">{{ r.callsign }}</td>
            <td>{{ r.qso }}</td>
            <td :class="['score-cell', achievementColor(r.score)]">{{ r.score }}<span v-if="achievementIcon(r.score)" class="ach-icon">{{ achievementIcon(r.score) }}</span></td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 分波段 / 分模式统计（本人） -->
    <div class="stat-grid-2">
      <div class="card section">
        <h3 class="section-title">我的分波段统计</h3>
        <table class="table-wrap">
          <thead>
            <tr><th>波段</th><th>QSO 数</th><th>得分</th></tr>
          </thead>
          <tbody>
            <tr v-for="band in visibleBands" :key="band.key">
              <td>{{ band.label }}</td>
              <td>{{ mineSummary.byBand[band.key].count }}</td>
              <td>{{ mineSummary.byBand[band.key].score }}</td>
            </tr>
          </tbody>
        </table>
      </div>

      <div class="card section">
        <h3 class="section-title">我的分模式统计</h3>
        <table class="table-wrap">
          <thead>
            <tr><th>模式</th><th>QSO 数</th><th>得分</th></tr>
          </thead>
          <tbody>
            <tr v-for="m in usedModes" :key="m">
              <td><span :class="['badge', modeBadge(m)]">{{ m }}</span></td>
              <td>{{ mineSummary.byMode[m].count }}</td>
              <td>{{ mineSummary.byMode[m].score }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="refresh-row">
      <button class="btn btn-secondary" :disabled="loading" @click="refresh">
        {{ loading ? '刷新中…' : '刷新数据' }}
      </button>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { pb } from '../lib/pb'
import { useUser } from '../stores/user'
import { useEvents } from '../stores/events'
import { useLogs } from '../stores/logs'
import { aggregate, recordScore, achievementColor, achievementIcon, normalizeRow, BANDS, MODES } from '../lib/scoring'
import { rowsInEventRange } from '../lib/date'

const user = useUser()
const events = useEvents()
const logs = useLogs()

const loading = ref(false)
const myLogs = ref([])     // 本人的日志（实时战况本人数据）
const allLogs = ref([])    // 全站日志（排行用）

/** 只看活动日期范围内的行：范围外不计分、不显示 */
const scopedMyLogs = computed(() => rowsInEventRange(myLogs.value, events.current))
const scopedAllLogs = computed(() => rowsInEventRange(allLogs.value, events.current))

const mineSummary = computed(() => aggregate(scopedMyLogs.value))
const ranking = computed(() => buildRanking(scopedAllLogs.value))
const myRank = computed(() => {
  const idx = ranking.value.findIndex((r) => r.callsign === user.callsign)
  return idx === -1 ? 0 : idx + 1
})
const visibleBands = computed(() => BANDS.filter((b) => !events.hiddenBands.has(b.key)))
const usedModes = computed(() => MODES.filter((m) => mineSummary.value.byMode[m].count > 0))

function buildRanking(records) {
  const map = {}
  const seen = new Set()
  for (const raw of records) {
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

function modeBadge(m) {
  return 'badge-' + m.toLowerCase()
}

async function refresh() {
  loading.value = true
  try {
    const me = pb.authStore.record.id
    const evFilter = events.currentId
      ? pb.filter('event = {:e}', { e: events.currentId })
      : ''

    // 本人的日志
    const myParts = [pb.filter('user = {:me}', { me })]
    if (events.currentId) {
      myParts.push(pb.filter('event = {:e}', { e: events.currentId }))
    }
    const myFilter = myParts.join(' && ')
    const myRecords = await pb.collection('wwa_logs').getFullList({
      sort: '-date', filter: myFilter, expand: 'user',
    })
    myLogs.value = myRecords.map((r) => ({ ...r, callsign: r.expand?.user?.callsign || '' }))

    // 全站日志（排行）
    const allRecords = await pb.collection('wwa_logs').getFullList({
      sort: '-date', filter: evFilter, expand: 'user',
    })
    allLogs.value = allRecords
  } finally {
    loading.value = false
  }
}

onMounted(async () => {
  if (!events.loaded) await events.load()
  refresh()
})
</script>

<style scoped>
.page-head {
  margin-bottom: 20px;
}

.page-head h2 {
  margin: 0 0 4px;
  font-size: 22px;
}

.page-desc {
  color: var(--text-muted);
  font-size: 14px;
  margin: 0;
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 16px;
  margin-bottom: 20px;
}

.stat-card {
  text-align: center;
}

.stat-label {
  color: var(--text-muted);
  font-size: 13px;
  margin-bottom: 6px;
}

.stat-value {
  font-size: 32px;
  font-weight: 800;
}

.section {
  margin-bottom: 20px;
}

.section-title {
  margin: 0 0 14px;
  font-size: 16px;
}

.stat-grid-2 {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  margin-bottom: 20px;
}

.rank {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  font-size: 13px;
  font-weight: 700;
  background: var(--bg-hover);
  color: var(--text-muted);
}

/* 排名圆标按「分数是否达标」变色（而非名次） */
.rank.ach-gold { background: var(--ach-gold); color: #fff; }
.rank.ach-silver { background: var(--ach-silver); color: #fff; }
.rank.ach-bronze { background: var(--ach-bronze); color: #fff; }

.callsign-cell {
  font-weight: 600;
}

.score-cell {
  font-weight: 700;
  color: var(--text-muted);
}

tr.is-me td {
  background: rgba(245, 166, 35, 0.10);
}

tr.is-me .callsign-cell {
  color: var(--primary);
}

.empty {
  color: var(--text-muted);
  text-align: center;
  padding: 40px 0;
  font-size: 14px;
}

.refresh-row {
  text-align: center;
}

@media (max-width: 768px) {
  .stat-grid { grid-template-columns: repeat(2, 1fr); }
  .stat-grid-2 { grid-template-columns: 1fr; }
}
</style>
