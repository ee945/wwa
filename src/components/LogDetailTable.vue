<template>
  <div class="card detail-card">
    <div class="detail-head">
      <h3 class="section-title">
        通联明细（{{ detailCountText }} 条）<template v-if="detailHasFilter">，已筛选</template>
      </h3>
      <button v-if="detailHasFilter" type="button" class="detail-reset" @click="resetDetailFilters">清空筛选</button>
    </div>
    <div v-if="detailAll.length === 0" class="empty">{{ emptyText }}</div>
    <div v-else-if="detailRows.length === 0" class="empty">没有符合筛选条件的记录</div>
    <div v-else class="detail-scroll">
      <table class="detail-table">
        <thead>
          <tr>
            <th>
              <div class="detail-th">
                <span>主控台呼号</span>
                <select v-model="detailFilters.call" class="detail-filter" aria-label="按主控台呼号筛选">
                  <option value="">全部</option>
                  <option v-for="c in detailOptions.calls" :key="c" :value="c">{{ c }}</option>
                </select>
              </div>
            </th>
            <th>
              <div class="detail-th">
                <span>波段</span>
                <select v-model="detailFilters.bandKey" class="detail-filter" aria-label="按波段筛选">
                  <option value="">全部</option>
                  <option v-for="b in detailOptions.bands" :key="b.value" :value="b.value">{{ b.label }}</option>
                </select>
              </div>
            </th>
            <th>
              <div class="detail-th">
                <span>模式</span>
                <select v-model="detailFilters.mode" class="detail-filter" aria-label="按模式筛选">
                  <option value="">全部</option>
                  <option v-for="m in detailOptions.modes" :key="m" :value="m">{{ m }}</option>
                </select>
              </div>
            </th>
            <th>
              <div class="detail-th">
                <span>日期</span>
                <select v-model="detailFilters.date" class="detail-filter" aria-label="按日期筛选">
                  <option value="">全部</option>
                  <option v-for="d in detailOptions.dates" :key="d" :value="d">{{ formatDate(d) }}</option>
                </select>
              </div>
            </th>
            <th>
              <div class="detail-th">
                <span>操作者呼号</span>
                <select v-model="detailFilters.operator" class="detail-filter" aria-label="按协助台筛选">
                  <option value="">全部</option>
                  <option v-for="o in detailOptions.operators" :key="o.value" :value="o.value">{{ o.label }}</option>
                </select>
              </div>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in detailRows" :key="row.id">
            <td class="detail-call">{{ row.call }}</td>
            <td class="detail-band">{{ row.bandLabel }}</td>
            <td class="detail-mode">
              <span :class="['badge', modeBadge(row.mode)]">{{ row.mode }}</span>
            </td>
            <td class="detail-date">{{ formatDate(row.date) }}</td>
            <td :class="['detail-op', { proxy: row.by }]" :title="row.by ? '协助台录入' : '本人录入'">
              {{ row.operator }}<span v-if="row.by" class="proxy-tag">协助</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { reactive, computed, watch } from 'vue'
import { BANDS, normalizeRow } from '../lib/scoring'

const props = defineProps({
  /** 窄表行（含 expand.by 时可直接显示协助台呼号） */
  rows: { type: Array, default: () => [] },
  /** 本人呼号（本人录入时的操作者显示） */
  selfCall: { type: String, default: '' },
  /** 录入者 id → 呼号 映射（补充 expand.by 缺失时的回退） */
  byMap: { type: Object, default: () => ({}) },
  emptyText: { type: String, default: '暂无通联记录' },
})

function formatDate(d) {
  return String(d || '').slice(0, 10)
}
function modeBadge(m) {
  return 'badge-' + String(m || '').toLowerCase()
}
function bandLabel(key) {
  const b = BANDS.find((x) => x.key === key)
  return b ? b.label : key
}

/**
 * 通联明细（核对用）：每条 QSO 一行。
 * - 日期倒序展示（同一天内按模式、波段、呼号排序，保证顺序稳定）
 * - 信号报告列按需求省略
 * - 操作者呼号：本人录入显示自己；协助台录入（有 by）显示协助台呼号
 */
const detailAll = computed(() => {
  const selfCall = props.selfCall || ''
  const bandIdx = new Map(BANDS.map((b, i) => [b.key, i]))
  const rows = []
  for (const raw of props.rows || []) {
    const n = normalizeRow(raw)
    if (!n) continue
    const byCall = n.by ? (raw.expand?.by?.callsign || props.byMap[n.by] || '') : ''
    rows.push({
      id: raw.id,
      call: n.call,
      bandKey: n.band,
      bandLabel: bandLabel(n.band).replace('米', 'm'),
      mode: n.mode,
      date: n.date,
      by: n.by,
      opKey: n.by ? 'by:' + n.by : 'self',
      operator: n.by ? (byCall || '协助台') : (selfCall || '—'),
    })
  }
  rows.sort((a, b) => {
    if (a.date !== b.date) return a.date < b.date ? 1 : -1
    if (a.mode !== b.mode) return a.mode < b.mode ? -1 : 1
    const ai = bandIdx.get(a.bandKey) ?? 99
    const bi = bandIdx.get(b.bandKey) ?? 99
    if (ai !== bi) return ai - bi
    return a.call < b.call ? -1 : a.call > b.call ? 1 : 0
  })
  return rows
})

/** 表头筛选条件（空串 = 不筛选） */
const detailFilters = reactive({ call: '', bandKey: '', mode: '', date: '', operator: '' })

/** 表头筛选下拉的可选项：只列当前数据里实际出现的值 */
const detailOptions = computed(() => {
  const calls = new Set()
  const bands = new Set()
  const modes = new Set()
  const dates = new Set()
  const ops = new Map()
  for (const r of detailAll.value) {
    calls.add(r.call)
    bands.add(r.bandKey)
    modes.add(r.mode)
    dates.add(r.date)
    if (!ops.has(r.opKey)) ops.set(r.opKey, r.operator)
  }
  const bandIdx = new Map(BANDS.map((b, i) => [b.key, i]))
  return {
    calls: [...calls].sort(),
    bands: [...bands]
      .sort((a, b) => (bandIdx.get(a) ?? 99) - (bandIdx.get(b) ?? 99))
      .map((k) => ({ value: k, label: bandLabel(k).replace('米', 'm') })),
    modes: [...modes].sort(),
    dates: [...dates].sort().reverse(),
    operators: [...ops.entries()]
      .map(([value, call]) => ({
        value,
        label: value === 'self' ? `${call}（本人）` : `${call}（协助）`,
      }))
      .sort((a, b) => (a.value === 'self' ? -1 : 0) - (b.value === 'self' ? -1 : 0) || a.label.localeCompare(b.label)),
  }
})

/** 当前生效的明细行（在明细基础上应用表头筛选） */
const detailRows = computed(() => {
  const f = detailFilters
  return detailAll.value.filter((r) =>
    (!f.call || r.call === f.call) &&
    (!f.bandKey || r.bandKey === f.bandKey) &&
    (!f.mode || r.mode === f.mode) &&
    (!f.date || r.date === f.date) &&
    (!f.operator || r.opKey === f.operator)
  )
})

const detailHasFilter = computed(() =>
  !!(detailFilters.call || detailFilters.bandKey || detailFilters.mode || detailFilters.date || detailFilters.operator)
)
const detailCountText = computed(() =>
  detailHasFilter.value ? `${detailRows.value.length} / ${detailAll.value.length}` : String(detailAll.value.length)
)

function resetDetailFilters() {
  detailFilters.call = ''
  detailFilters.bandKey = ''
  detailFilters.mode = ''
  detailFilters.date = ''
  detailFilters.operator = ''
}

/** 数据变化（删除记录、切换活动）后，清掉已不存在的筛选值，避免卡在空结果 */
watch(detailOptions, (opt) => {
  if (detailFilters.call && !opt.calls.includes(detailFilters.call)) detailFilters.call = ''
  if (detailFilters.bandKey && !opt.bands.some((b) => b.value === detailFilters.bandKey)) detailFilters.bandKey = ''
  if (detailFilters.mode && !opt.modes.includes(detailFilters.mode)) detailFilters.mode = ''
  if (detailFilters.date && !opt.dates.includes(detailFilters.date)) detailFilters.date = ''
  if (detailFilters.operator && !opt.operators.some((o) => o.value === detailFilters.operator)) detailFilters.operator = ''
})
</script>

<style scoped>
.detail-card { margin-top: 20px; }
.detail-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 6px 12px;
  margin-bottom: 12px;
}
.detail-head .section-title { margin: 0; font-size: 16px; }
.detail-reset {
  margin-left: auto;
  background: none;
  border: none;
  color: var(--primary);
  cursor: pointer;
  font-size: 12px;
  padding: 0;
}
.detail-reset:hover { text-decoration: underline; }
.detail-th {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 96px;
}
.detail-filter {
  width: 100%;
  padding: 3px 6px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--bg-card-2);
  color: var(--text);
  font-size: 12px;
  font-weight: 400;
  cursor: pointer;
}
.detail-filter:focus {
  outline: none;
  border-color: var(--primary);
}
.detail-filter option {
  background: var(--bg-card-2);
  color: var(--text);
}
.detail-scroll {
  max-height: 520px;
  overflow: auto;
  border: 1px solid var(--border);
  border-radius: 8px;
}
.detail-table { width: 100%; border-collapse: collapse; font-size: 14px; }
.detail-table thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: #202429;
}
.detail-table th,
.detail-table td {
  padding: 8px 12px;
  border-bottom: 1px solid var(--border);
  text-align: left;
  white-space: nowrap;
}
.detail-table tbody tr:last-child td { border-bottom: none; }
.detail-call { font-weight: 700; letter-spacing: 0.3px; }
.detail-band,
.detail-date {
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}
.detail-mode .badge { padding: 2px 7px; }
.detail-op { font-weight: 600; }
.detail-op.proxy { color: #b39ddb; }
.proxy-tag {
  display: inline-block;
  margin-left: 6px;
  padding: 1px 5px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  background: rgba(179, 157, 219, 0.18);
  color: #b39ddb;
  vertical-align: 1px;
}
.empty { color: var(--text-muted); text-align: center; padding: 40px 0; font-size: 14px; }
</style>
