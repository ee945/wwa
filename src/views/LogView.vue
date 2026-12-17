<template>
  <div class="log-view">
    <div class="page-head">
      <h2>通联日志</h2>
      <p class="page-desc">
        我的通联日志，一天 × 一个模式为一条记录
      </p>
    </div>

    <!-- 快速录入表单（单波段） -->
    <div class="card form-card">
      <h3 class="section-title">新增记录</h3>
      <div v-if="events.isLocked" class="lock-notice">
        🔒 当前活动已锁定，日志无法新增或修改。如需调整请联系管理员临时解锁。
      </div>
      <form @submit.prevent="saveQuick">
        <fieldset :disabled="events.isLocked">
          <div class="quick-row">
            <label>日期</label>
            <div class="quick-ctrl">
              <input v-model="quickForm.date" type="date" required :min="dateMin" :max="dateMax" />
            </div>
          </div>

          <div class="quick-row">
            <label>模式</label>
            <div class="quick-ctrl">
              <div class="radio-row">
                <label
                  v-for="m in quickModes"
                  :key="m"
                  class="radio-chip"
                  :class="{ checked: quickForm.mode === m }"
                >
                  <input type="radio" :value="m" v-model="quickForm.mode" />
                  <span>{{ m }}</span>
                </label>
              </div>
            </div>
          </div>

          <div class="quick-row">
            <label>波段</label>
            <div class="quick-ctrl">
              <div class="radio-row">
                <label
                  v-for="b in quickBands"
                  :key="b.key"
                  class="radio-chip"
                  :class="{ checked: quickForm.band === b.key }"
                >
                  <input type="radio" :value="b.key" v-model="quickForm.band" />
                  <span>{{ b.label }}</span>
                </label>
              </div>
            </div>
          </div>

          <div class="quick-row">
            <label>通联呼号</label>
            <div class="quick-ctrl">
              <CallsignSuggest
                :model-value="quickForm.calls"
                :candidates="events.activators"
                @update:model-value="onQuickCalls"
              />
            </div>
          </div>

          <div v-if="checkResult" :class="['check-result', checkResult.type]">{{ checkResult.text }}</div>
          <div v-if="quickNotice" :class="['check-result', quickNotice.type]">{{ quickNotice.text }}</div>
          <div v-if="logs.error" class="check-result dup">{{ logs.error }}</div>

          <div class="quick-foot">
            <button
              class="btn btn-check"
              type="button"
              :disabled="checking || quickQso === 0 || events.isLocked"
              @click="checkExisting"
            >{{ checking ? '验证中…' : '验证是否已通' }}</button>
            <button class="btn" type="submit" :disabled="savingQuick || events.isLocked">
              {{ savingQuick ? '保存中…' : '添加记录' }}
            </button>
            <span class="quick-preview">本次 {{ quickQso }} 个 QSO · {{ quickScore }} 分</span>
          </div>
        </fieldset>
      </form>
    </div>

    <!-- 日志列表 -->
    <div class="card">
      <h3 class="section-title">日志列表（{{ grouped.length }} 条）</h3>
      <div v-if="logs.loading && !logs.loaded" class="empty">加载中…</div>
      <div v-else-if="grouped.length === 0" class="empty">暂无日志记录</div>
      <div v-else class="table-wrap">
        <table>
          <thead>
            <tr>
              <th class="col-date">日期</th>
              <th class="col-mode">模式</th>
              <th v-for="b in visibleBands" :key="b.key" class="col-band">{{ b.label }}</th>
              <th class="col-qso">QSO</th>
              <th class="col-score">得分</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in grouped" :key="log.id">
              <td class="col-date">{{ formatDate(log.date) }}</td>
              <td class="col-mode">
                <span :class="['badge', modeBadge(log.mode)]">{{ log.mode }}</span>
              </td>
              <td v-for="b in visibleBands" :key="b.key" class="band-cell col-band">
                <button
                  class="band-num"
                  :class="{ zero: bandCount(log, b.key) === 0, active: isPopover(log, b.key), proxy: hasProxy(log, b.key) }"
                  type="button"
                  :disabled="bandCount(log, b.key) === 0"
                  @click.stop="togglePopover($event, log, b.key)"
                >{{ bandCount(log, b.key) }}</button>
              </td>
              <td class="col-qso">{{ log.qso }}</td>
              <td class="col-score score-cell">{{ log.score }}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr class="totals-row">
              <td :colspan="visibleBands.length + 2">总计</td>
              <td class="col-qso">{{ totals.qso }}</td>
              <td class="col-score">{{ totals.score }}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>

    <!-- 批量录入（折叠，置于列表下方） -->
    <div class="card batch-card">
      <button type="button" class="batch-toggle" :aria-expanded="batchOpen" @click="batchOpen = !batchOpen">
        <span>批量录入</span>
        <span class="batch-caret" :class="{ open: batchOpen }">▾</span>
      </button>
      <div v-show="batchOpen" class="batch-body">
        <div v-if="events.isLocked" class="lock-notice">
          🔒 当前活动已锁定，日志无法新增或修改。如需调整请联系管理员临时解锁。
        </div>
        <form @submit.prevent="save">
          <fieldset :disabled="events.isLocked">
            <div class="form-row">
              <div class="form-field">
                <label>日期</label>
                <input v-model="form.date" type="date" required :min="dateMin" :max="dateMax" />
              </div>
              <div class="form-field">
                <label>模式</label>
                <div class="mode-radio-group">
                  <label
                    v-for="m in MODES"
                    :key="m"
                    class="mode-radio"
                    :class="{ checked: form.mode === m }"
                  >
                    <input type="radio" :value="m" v-model="form.mode" />
                    <span>{{ m }}</span>
                  </label>
                </div>
              </div>
            </div>

            <div class="band-grid" :style="{ gridTemplateColumns: `repeat(${Math.min(visibleBands.length, 4)}, 1fr)` }">
              <div v-for="band in visibleBands" :key="band.key" class="form-field band-field">
                <label>{{ band.label }}</label>
                <textarea
                  v-model="form[band.key]"
                  placeholder="每行一个呼号"
                  rows="3"
                  @input="form[band.key] = sanitizeCallsignLines(form[band.key])"
                ></textarea>
              </div>
            </div>

            <div class="score-preview">
              <span>本次 QSO：<b>{{ previewQso }}</b> 个</span>
              <span>本次得分：<b>{{ previewScore }}</b> 分</span>
            </div>

            <div v-if="logs.error" class="check-result dup flush">{{ logs.error }}</div>

            <div class="form-actions">
              <button class="btn" type="submit" :disabled="saving || events.isLocked">
                {{ saving ? '保存中…' : '添加记录' }}
              </button>
            </div>
          </fieldset>
        </form>
      </div>
    </div>

    <!-- 通联明细（与往期活动共用组件） -->
    <LogDetailTable :rows="scopedRows" :self-call="user.callsign || ''" :by-map="byMap" />

    <!-- 呼号浮层 -->
    <CallsignPopover
      :show="popover.show"
      :x="popover.x"
      :y="popover.y"
      :title="popover.title"
      :entries="popoverEntries"
      :show-proxy="true"
      :self-id="selfId"
      :is-owner="true"
      :by-map="byMap"
      @close="closePopover"
      @save="onPopoverSave"
      @add="onPopoverAdd"
      @remove="onPopoverRemove"
    />
  </div>
</template>

<script setup>
import { ref, computed, onMounted, onBeforeUnmount } from 'vue'
import { useLogs } from '../stores/logs'
import { useEvents } from '../stores/events'
import { useHelpers } from '../stores/helpers'
import { useUser } from '../stores/user'
import { BANDS, MODES, modePoints, aggregate, groupRows, normalizeRow } from '../lib/scoring'
import { sanitizeCallsignLines } from '../lib/callsign'
import { currentDateStr, dateInRange, rowsInEventRange } from '../lib/date'
import CallsignPopover from '../components/CallsignPopover.vue'
import CallsignSuggest from '../components/CallsignSuggest.vue'
import LogDetailTable from '../components/LogDetailTable.vue'

const logs = useLogs()
const events = useEvents()
const helpers = useHelpers()
const user = useUser()

const selfId = computed(() => user.user?.id || '')

/**
 * 录入者 id → 呼号 映射（本人视角浮层小字用）。
 * 主来源是日志记录自带的 by 关联（expand.by.callsign）——这是已写入的历史事实，
 * 即使协助台授权被移除、对方账号状态变化，记录里的 by 和呼号依然在，标注不会消失。
 * 当前授权列表仅作补充（覆盖本活动暂无录入记录、但已授权的协助台），且不覆盖历史事实。
 */
const byMap = computed(() => {
  const m = {}
  for (const r of logs.logs) {
    const id = normalizeRow(r)?.by
    const call = r.expand?.by?.callsign
    if (id && call) m[id] = call
  }
  for (const h of helpers.myHelpers) {
    if (h.userId && h.callsign && !m[h.userId]) m[h.userId] = h.callsign
  }
  return m
})

const saving = ref(false)
const form = ref(emptyForm())
const savingQuick = ref(false)
const quickNotice = ref(null) // { type: 'ok'|'dup'|'mixed', text }
const checking = ref(false)
const checkResult = ref(null) // { type: 'ok'|'dup'|'mixed', text }
const batchOpen = ref(false) // 批量录入默认折叠
const quickForm = ref({ date: '', mode: 'CW', band: '', calls: '' }) // 真实初值在 onMounted 里按偏好设置

/** 快速录入呼号变更（来自提示输入组件）：同步值并清掉上一次的验证/保存提示 */
function onQuickCalls(v) {
  quickForm.value.calls = v
  quickNotice.value = null
  checkResult.value = null
}

function emptyForm() {
  const f = { date: defaultDate(), mode: 'CW' }
  for (const band of BANDS) f[band.key] = ''
  return f
}

function emptyQuickForm() {
  const modes = quickModes.value
  const bands = quickBands.value
  return {
    date: defaultDate(),
    mode: modes.includes('CW') ? 'CW' : (modes[0] || 'CW'),
    band: bands.length ? bands[0].key : (BANDS[0]?.key || ''),
    calls: '',
  }
}

/** 快速录入可选模式 = 用户偏好（有序）；空偏好由 getter 兜底为全部 */
const quickModes = computed(() => user.prefModes)

/** 快速录入可选波段 = 用户偏好 ∩ 活动可见波段，按偏好顺序；交集为空则回退到全部可见 */
const quickBands = computed(() => {
  const visible = visibleBands.value
  const result = []
  for (const key of user.prefBands) {
    const b = visible.find((x) => x.key === key)
    if (b) result.push(b)
  }
  return result.length ? result : visible
})

/** 默认日期按活动设置取「今天」：use_utc 开启按 UTC，否则按本地时间 */
function todayStr() {
  return currentDateStr(events.useUtc)
}

function defaultDate() {
  const s = events.current?.start_date
  if (s) {
    const start = String(s).slice(0, 10)
    const today = todayStr()
    const end = events.current?.end_date ? String(events.current.end_date).slice(0, 10) : ''
    if (end && dateInRange(today, start, end)) return today
    return start
  }
  return todayStr()
}

const dateMin = computed(() => {
  const s = events.current?.start_date
  return s ? String(s).slice(0, 10) : ''
})
const dateMax = computed(() => {
  const e = events.current?.end_date
  return e ? String(e).slice(0, 10) : ''
})

const visibleBands = computed(() => BANDS.filter((b) => !events.hiddenBands.has(b.key)))

/** 活动日期范围内的行（计分/可见口径：范围外不计分、不显示） */
const scopedRows = computed(() => rowsInEventRange(logs.logs, events.current))

/** 把窄表行聚合成「日期×模式」表格视图 */
const grouped = computed(() => groupRows(scopedRows.value))

const previewQso = computed(() => {
  let n = 0
  for (const band of BANDS) {
    n += (form.value[band.key] || '').split('\n').map((s) => s.trim()).filter(Boolean).length
  }
  return n
})
const previewScore = computed(() => previewQso.value * modePoints(form.value.mode))
const totals = computed(() => aggregate(scopedRows.value))

const quickQso = computed(() =>
  (quickForm.value.calls || '').split('\n').map((s) => s.trim()).filter(Boolean).length
)
const quickScore = computed(() => quickQso.value * modePoints(quickForm.value.mode))

function formatDate(d) {
  return String(d || '').slice(0, 10)
}
function modeBadge(m) {
  return 'badge-' + m.toLowerCase()
}

function bandCount(group, key) {
  return (group.byBands?.[key] || []).length
}

/** 该单元格是否含协助台录入（用于列表高亮） */
function hasProxy(group, key) {
  return rowsOf(group, key).some((r) => r.by)
}

/** 找到某分组某波段对应的窄表行（含录入者信息） */
function rowsOf(group, key) {
  return scopedRows.value.filter((r) => {
    const n = normalizeRow(r)
    if (!n) return false
    return n.date === group.date && n.mode === group.mode && n.band === key
  })
}

// ---- 呼号浮层 ----
const popover = ref({
  show: false,
  x: 0,
  y: 0,
  date: '',
  mode: '',
  bandKey: null,
  title: '',
})

/** 当前浮层所在单元格的呼号条目（实时从 scopedRows 计算，编辑后立即刷新） */
const popoverEntries = computed(() => {
  if (!popover.value.show || !popover.value.bandKey) return []
  return scopedRows.value
    .filter((r) => {
      const n = normalizeRow(r)
      if (!n) return false
      return n.date === popover.value.date && n.mode === popover.value.mode && n.band === popover.value.bandKey
    })
    .map((r) => {
      const n = normalizeRow(r)
      return { key: r.id, call: n.call, by: n.by }
    })
})

function isPopover(group, bandKey) {
  return popover.value.show && popover.value.date === group.date && popover.value.mode === group.mode && popover.value.bandKey === bandKey
}

function bandLabel(key) {
  const b = BANDS.find((x) => x.key === key)
  return b ? b.label : key
}

function togglePopover(event, group, bandKey) {
  if (isPopover(group, bandKey)) {
    closePopover()
    return
  }
  const rows = rowsOf(group, bandKey)
  const rect = event.currentTarget.getBoundingClientRect()
  const popW = 220
  const popH = Math.min(52 + (rows.length + 1) * 30, 340)
  let x = rect.left + rect.width / 2 - popW / 2
  let y = rect.bottom + 8
  if (x < 8) x = 8
  if (x + popW > window.innerWidth - 8) x = window.innerWidth - popW - 8
  if (y + popH > window.innerHeight - 8) y = rect.top - popH - 8
  popover.value = {
    show: true,
    x,
    y,
    date: group.date,
    mode: group.mode,
    bandKey,
    title: `${formatDate(group.date)} · ${group.mode} · ${bandLabel(bandKey)}`,
  }
}

function closePopover() {
  popover.value.show = false
}

/** 修改某个呼号（窄表行级 update） */
async function onPopoverSave({ key, call }) {
  try {
    if (!(await events.verifyCurrentOrReload())) return
    await logs.update(key, { call }, true)
    await logs.loadMine()
  } catch (e) {
    logs.error = e?.message || '操作失败，请稍后重试'
  }
}

/** 新增一个呼号（窄表行级 create） */
async function onPopoverAdd({ call, by }) {
  try {
    if (!(await events.verifyCurrentOrReload())) return
    if (!events.currentId) return
    await logs.addRecordMerged(selfId.value, {
      date: popover.value.date,
      mode: popover.value.mode,
      [popover.value.bandKey]: call,
    }, by)
  } catch (e) {
    logs.error = e?.message || '保存失败，请稍后重试'
  }
}

/** 删除一个呼号（窄表行级 delete） */
async function onPopoverRemove({ key }) {
  try {
    if (!(await events.verifyCurrentOrReload())) return
    await logs.remove(key)
    if (!logs.logs.some((r) => r.id === key)) closePopover()
  } catch (e) {
    logs.error = e?.message || '操作失败，请稍后重试'
  }
}

function onDocClick(e) {
  if (popover.value.show) {
    const el = e.target
    if (el && el.closest && el.closest('.callsign-popover')) return
    closePopover()
  }
}

onMounted(async () => {
  if (!events.loaded) await events.load()
  logs.setEvent(events.currentId)
  form.value = emptyForm()
  quickForm.value = emptyQuickForm()
  await helpers.loadMyHelpers()
  if (!logs.loaded) await logs.loadMine()
  document.addEventListener('click', onDocClick)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
})

/** 校验日期是否在活动范围内，返回错误串或空串 */
function validateDateStr(dateStr) {
  if (!dateStr) return '请选择日期'
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || Number.isNaN(new Date(dateStr + 'T00:00:00').getTime())) {
    return '日期格式无效'
  }
  const startStr = events.current.start_date ? String(events.current.start_date).slice(0, 10) : ''
  const endStr = events.current.end_date ? String(events.current.end_date).slice(0, 10) : ''
  if (!dateInRange(dateStr, startStr, endStr)) {
    return `日期必须在活动范围内（${startStr} ~ ${endStr}）`
  }
  return ''
}

/**
 * 验证呼号在「当天+模式+波段」下是否已通（通联前查重）。
 * 本人录入：归属人 = 自己。
 */
async function checkExisting() {
  checking.value = true
  checkResult.value = null
  logs.error = ''
  quickNotice.value = null
  try {
    if (!(await events.verifyCurrentOrReload())) return
    if (!events.current) {
      logs.error = '当前没有可用的活动，无法验证'
      return
    }
    const dateErr = validateDateStr(quickForm.value.date)
    if (dateErr) {
      logs.error = dateErr
      return
    }
    if (!quickForm.value.band) {
      logs.error = '请选择波段'
      return
    }
    if (quickQso.value === 0) {
      logs.error = '请先输入要验证的呼号'
      return
    }
    const { existing, fresh } = await logs.checkExisting(selfId.value, {
      date: quickForm.value.date,
      mode: quickForm.value.mode,
      band: quickForm.value.band,
      calls: quickForm.value.calls,
    })
    if (existing.length === 0) {
      checkResult.value = { type: 'ok', text: `✅ 均可通联：${fresh.join('、')} 今天在 ${quickForm.value.mode}/${bandLabel(quickForm.value.band)} 尚无记录。` }
    } else if (fresh.length === 0) {
      checkResult.value = { type: 'dup', text: `⛔ 请勿重复：${existing.join('、')} 今天在 ${quickForm.value.mode}/${bandLabel(quickForm.value.band)} 已通。` }
    } else {
      checkResult.value = { type: 'mixed', text: `⚠️ 已通请勿重复：${existing.join('、')}；尚可通联：${fresh.join('、')}。` }
    }
  } catch (e) {
    logs.error = e?.message || '验证失败，请稍后重试'
  } finally {
    checking.value = false
  }
}

/** 快速录入：单波段 + 多行呼号，复用幂等写入 */
async function saveQuick() {
  savingQuick.value = true
  logs.error = ''
  quickNotice.value = null
  try {
    if (!(await events.verifyCurrentOrReload())) return
    if (!events.current) {
      logs.error = '当前没有可用的活动，无法新增记录'
      return
    }
    const dateErr = validateDateStr(quickForm.value.date)
    if (dateErr) {
      logs.error = dateErr
      return
    }
    if (quickQso.value === 0) {
      logs.error = '请填写通联呼号'
      return
    }
    const payload = { date: quickForm.value.date, mode: quickForm.value.mode }
    payload[quickForm.value.band] = quickForm.value.calls
    const result = await logs.addRecordMerged(selfId.value, payload, '')
    const scope = `${quickForm.value.mode}/${bandLabel(quickForm.value.band)}`
    if (result.skipped === 0) {
      // 全部成功入库，可安全清空，便于录入下一批
      quickNotice.value = { type: 'ok', text: `✅ 已录入 ${result.added} 个 QSO（${scope}）` }
      quickForm.value.calls = ''
    } else if (result.added === 0) {
      // 全部重复：保留文本框，给用户改正拼写/日期/模式/波段的机会
      quickNotice.value = { type: 'dup', text: `⛔ 本次 ${result.skipped} 个在 ${scope} 均已存在，未重复计入。` }
    } else {
      quickNotice.value = { type: 'mixed', text: `⚠️ 已录入 ${result.added} 个；${result.skipped} 个在 ${scope} 已存在未计入。` }
    }
    checkResult.value = null
  } catch (e) {
    logs.error = e?.message || '保存失败，请稍后重试'
  } finally {
    savingQuick.value = false
  }
}

async function save() {
  saving.value = true
  logs.error = ''
  try {
    if (!(await events.verifyCurrentOrReload())) return
    if (!events.current) {
      logs.error = '当前没有可用的活动，无法新增记录'
      return
    }
    const dateErr = validateDateStr(form.value.date)
    if (dateErr) {
      logs.error = dateErr
      return
    }
    if (previewQso.value === 0) {
      logs.error = '请至少在一个波段填入呼号'
      return
    }

    const payload = { date: form.value.date, mode: form.value.mode }
    for (const band of BANDS) payload[band.key] = form.value[band.key]

    // 本人录入：逐呼号幂等写入（by 为空 = 本人）
    await logs.addRecordMerged(selfId.value, payload, '')
    form.value = emptyForm()
  } catch (e) {
    logs.error = e?.message || '保存失败，请稍后重试'
  } finally {
    saving.value = false
  }
}
</script>

<style scoped>
.page-head { margin-bottom: 20px; }
.page-head h2 { margin: 0 0 4px; font-size: 22px; }
.page-desc { color: var(--text-muted); font-size: 14px; margin: 0; }
.event-hint { color: var(--primary); font-weight: 600; }

.form-card { margin-bottom: 20px; }

/* ---- 快速录入：紧凑自适应 ---- */
.quick-row {
  display: grid;
  grid-template-columns: 72px minmax(0, 1fr);
  gap: 12px;
  align-items: start;
  margin-bottom: 12px;
}
.quick-row > label {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  padding-top: 9px;
  white-space: nowrap;
}
.quick-ctrl { min-width: 0; }
.quick-ctrl input,
.quick-ctrl textarea {
  width: 100%;
  min-width: 0;
  max-width: 100%;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--bg-card-2);
  color: var(--text);
}
.quick-ctrl input:focus,
.quick-ctrl textarea:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.18);
}
.quick-ctrl input[type="date"] { display: block; width: 100%; max-width: 260px; }
.radio-row { display: flex; flex-wrap: wrap; gap: 6px; }
.radio-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 6px 11px;
  border: 1px solid var(--border);
  border-radius: 8px;
  cursor: pointer;
  font-size: 13px;
  white-space: nowrap;
  user-select: none;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.radio-chip input { display: none; }
.radio-chip:hover { border-color: var(--primary); }
.radio-chip.checked { background: var(--primary); border-color: var(--primary); color: #fff; }
.radio-chip.checked span { font-weight: 700; }
.quick-call {
  width: 100%;
  min-height: 52px;
  resize: vertical;
  font-family: inherit;
  box-sizing: border-box;
}
.quick-notice {
  font-size: 13px;
  color: var(--primary);
  margin: 0 0 10px 84px;
}
.check-result {
  margin: 0 0 10px 84px;
  padding: 9px 12px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
  border-left: 3px solid transparent;
}
.check-result.ok { background: rgba(76, 175, 80, 0.12); color: var(--success); border-left-color: var(--success); }
.check-result.dup { background: rgba(229, 57, 53, 0.12); color: var(--danger); border-left-color: var(--danger); }
.check-result.mixed { background: rgba(217, 119, 6, 0.12); color: var(--warning); border-left-color: var(--warning); }
.check-result.flush { margin-left: 0; }
.btn-check {
  background: var(--bg-card-2);
  color: var(--text);
  border: 1px solid var(--border);
}
.btn-check:hover:not(:disabled) { border-color: var(--primary); color: var(--primary); }
.quick-foot {
  display: flex;
  align-items: center;
  gap: 16px;
  flex-wrap: wrap;
  margin-left: 84px;
}
.quick-preview { font-size: 13px; color: var(--text-muted); }

/* ---- 批量录入：折叠 ---- */
.batch-card { margin-top: 20px; }
.batch-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  background: none;
  border: none;
  cursor: pointer;
  color: var(--text);
  font-size: 16px;
  font-weight: 600;
  padding: 0;
  text-align: left;
}
.batch-toggle:hover { color: var(--primary); }
.batch-caret {
  font-size: 14px;
  color: var(--text-muted);
  transition: transform 0.2s;
}
.batch-caret.open { transform: rotate(180deg); }
.batch-body { margin-top: 16px; }
.lock-notice {
  padding: 12px 16px;
  background: rgba(245, 166, 35, 0.14);
  color: #ffc247;
  border-radius: 8px;
  font-size: 14px;
  margin-bottom: 16px;
}
.section-title { margin: 0 0 16px; font-size: 16px; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; align-items: start; }
.mode-radio-group { display: flex; flex-wrap: wrap; gap: 8px; }
.mode-radio {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  user-select: none;
  transition: background 0.15s, border-color 0.15s, color 0.15s;
}
.mode-radio input { display: none; }
.mode-radio:hover { border-color: var(--primary); }
.mode-radio.checked {
  background: var(--primary);
  border-color: var(--primary);
  color: #fff;
}
.mode-radio.checked span { font-weight: 700; }
.band-grid { display: grid; gap: 12px; }
.band-field textarea { resize: vertical; min-height: 56px; font-family: inherit; }

.score-preview {
  display: flex; gap: 24px; padding: 12px 16px;
  background: rgba(245, 166, 35, 0.12); border-radius: 8px; margin-bottom: 16px; font-size: 14px;
}
.score-preview b { color: var(--text); font-size: 16px; }

.form-error { margin-bottom: 12px; }
.form-actions { display: flex; gap: 12px; }

.band-cell { text-align: center; padding: 4px 2px; }

.col-date,
.col-mode { white-space: nowrap; width: 1%; padding: 8px 6px; }
.col-date { font-variant-numeric: tabular-nums; color: var(--text-muted); font-size: 13px; }
.col-mode { text-align: center; }
.col-mode .badge { padding: 2px 7px; }
.col-band { text-align: center; }
.col-qso { text-align: center; font-weight: 600; }
.col-score { text-align: center; }

.band-num {
  display: inline-block;
  min-width: 26px;
  padding: 3px 8px;
  border: none;
  border-radius: 6px;
  background: transparent;
  font-size: 14px;
  font-weight: 700;
  color: var(--primary);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.band-num:hover { background: var(--bg-hover); }
.band-num.zero { color: var(--text-muted); font-weight: 400; opacity: 0.45; }
.band-num.zero:hover { background: transparent; }
.band-num.zero:disabled { cursor: default; }
.band-num.active { background: var(--primary); color: #fff; }
.band-num.proxy {
  background: rgba(179, 157, 219, 0.18);
  color: var(--primary);
  box-shadow: inset 0 0 0 1px rgba(179, 157, 219, 0.45);
}
.band-num.proxy:hover { background: rgba(179, 157, 219, 0.30); }
.band-num.proxy.active { background: var(--primary); color: #fff; }
.score-cell { font-weight: 700; color: var(--text-muted); }
.totals-row td {
  padding-top: 12px;
  border-top: 2px solid var(--border);
  background: var(--bg-card-2);
  font-weight: 700;
}
.totals-row td:first-child { text-align: right; color: var(--text-muted); }
.totals-row .col-qso,
.totals-row .col-score { color: var(--primary); font-size: 15px; }
.text-muted { color: var(--text-muted); font-size: 13px; }
.empty { color: var(--text-muted); text-align: center; padding: 40px 0; font-size: 14px; }

@media (max-width: 900px) {
  .form-row { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .quick-row { grid-template-columns: 1fr; gap: 5px; margin-bottom: 14px; }
  .quick-row > label { padding-top: 0; }
  .quick-ctrl input[type="date"] { max-width: 100%; }
  .quick-notice,
  .check-result,
  .quick-foot { margin-left: 0; }
}
</style>
