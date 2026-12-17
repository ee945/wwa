<template>
  <div class="assist-view">
    <div class="page-head">
      <h2>协助通联</h2>
      <p class="page-desc">
        客席友台呼号协助其完成通联
      </p>
    </div>

    <!-- 第一层暂停：管理员停用了本协助台资格 -->
    <div v-if="selfSuspended" class="card suspend-card">
      <h3 class="section-title">协助功能暂停</h3>
      <p class="suspend-text">暂无法使用协助通联。如需恢复，请联系管理员。</p>
    </div>

    <template v-if="!selfSuspended">
    <!-- 被协助人选择 -->
    <div class="card target-card">
      <div class="target-select">
        <label>选择要协助的呼号</label>
        <select v-model="targetUserId" @change="onTargetChange">
          <option value="" disabled>请选择呼号</option>
          <option v-for="t in helpers.myTargets" :key="t.userId" :value="t.userId">
            {{ t.callsign }}{{ t.active === false ? '（已暂停协助）' : '' }}
          </option>
        </select>
      </div>
      <div v-if="!helpers.myTargets.length" class="empty-hint">
        你还没有被授权协助任何呼号。请让对方在「用户设置」里把你添加为协助台。
      </div>
    </div>

    <!-- 第二层暂停：被协助者暂停了对本呼号的授权 -->
    <div v-if="targetUserId && targetPaused" class="card suspend-card">
      <h3 class="section-title">
        {{ targetCallsign }} · {{ targetRevoked ? '协助授权已移除' : '协助已暂停' }}
      </h3>
      <p v-if="targetRevoked" class="suspend-text">
        该呼号已移除对你的协助授权。你仍可查看其通联日志，但无法新增、修改或删除记录。
      </p>
      <p v-else class="suspend-text">
        当前呼号正处于自行通联状态，协助功能暂停。你仍可查看其通联日志，但无法新增、修改或删除记录。
      </p>
    </div>

    <!-- 快速录入表单（单波段）—— 授权被暂停时不显示 -->
    <div v-if="targetUserId && !targetPaused" class="card form-card">
      <h3 class="section-title">为 {{ targetCallsign }} 新增记录</h3>
      <div v-if="events.isLocked" class="lock-notice">
        🔒 当前活动已锁定，无法代通联录入。如需调整请联系管理员临时解锁。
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
            <span class="quick-preview">
              本次 {{ quickQso }} 个 QSO · {{ quickScore }} 分 · 代 {{ targetCallsign }} 记录
            </span>
          </div>
        </fieldset>
      </form>
    </div>

    <!-- 被协助人的当天通联情况 -->
    <div v-if="targetUserId" class="card">
      <h3 class="section-title">
        {{ targetCallsign }}
        <small v-if="targetRevoked" class="assist-mark paused">授权已移除 · 只读</small>
        <small v-else-if="targetPaused" class="assist-mark paused">自行通联中 · 协助暂停</small>
        <small v-else class="assist-mark">由 {{ selfCallsign }} 协助</small>
        <span class="log-count">的日志（{{ grouped.length }} 条）</span>
      </h3>
      <div v-if="grouped.length === 0" class="empty">该呼号暂无日志记录</div>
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

    <!-- 批量录入（折叠，置于列表下方）—— 授权被暂停时不显示 -->
    <div v-if="targetUserId && !targetPaused" class="card batch-card">
      <button type="button" class="batch-toggle" :aria-expanded="batchOpen" @click="batchOpen = !batchOpen">
        <span>为 {{ targetCallsign }} 批量录入</span>
        <span class="batch-caret" :class="{ open: batchOpen }">▾</span>
      </button>
      <div v-show="batchOpen" class="batch-body">
        <div v-if="events.isLocked" class="lock-notice">
          🔒 当前活动已锁定，无法代通联录入。如需调整请联系管理员临时解锁。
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
              <span class="proxy-tag">代 {{ targetCallsign }} 记录</span>
            </div>

            <div v-if="mergeNotice" :class="['merge-notice', mergeNotice.type]">{{ mergeNotice.text }}</div>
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

    </template>

    <!-- 呼号浮层 -->
    <CallsignPopover
      :show="popover.show"
      :x="popover.x"
      :y="popover.y"
      :title="popover.title"
      :entries="popoverEntries"
      :show-proxy="true"
      :self-id="selfId"
      :is-owner="false"
      :readonly="targetPaused"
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
import { pb } from '../lib/pb'
import { useLogs } from '../stores/logs'
import { useEvents } from '../stores/events'
import { useHelpers } from '../stores/helpers'
import { useUser } from '../stores/user'
import { BANDS, MODES, modePoints, aggregate, groupRows, normalizeRow } from '../lib/scoring'
import { sanitizeCallsignLines } from '../lib/callsign'
import { currentDateStr, dateInRange, rowsInEventRange } from '../lib/date'
import CallsignPopover from '../components/CallsignPopover.vue'
import CallsignSuggest from '../components/CallsignSuggest.vue'

const logs = useLogs()
const events = useEvents()
const helpers = useHelpers()
const user = useUser()

const selfId = computed(() => user.user?.id || '')
/** 当前协助台自己的呼号，用于日志标题「由 XX 协助」标注 */
const selfCallsign = computed(() => user.callsign || '')
/**
 * 浮层小字映射：只放「自己」这一个 id→呼号。
 * 协助台看的是被协助人的账本，只想标出「由我录入」的呼号，
 * 所以 byMap 里只有自己的 id，浮层 showProxy 只会给自己的行显示小字。
 */
const byMap = computed(() => {
  const m = {}
  if (selfId.value) m[selfId.value] = selfCallsign.value
  return m
})

/**
 * 写操作守卫：每次写前实时回源校验，不依赖进页面时的一次性快照。
 * 这样即使管理员/被协助者在别处暂停或移除，已登录且未刷新的页面也会被即时拦下。
 *  1) 刷新登录态：用户仍在、role 仍是 helper/admin、且 helper_active 未被管理员暂停；
 *  2) 刷新授权列表：当前目标的授权仍存在、且未被被协助者暂停。
 * 顺序很重要——先确认资格，再看具体授权。
 */
async function assertWritable() {
  // 第一层：回源登录态
  await user.verify()
  if (!user.logged) throw new Error('登录状态已失效，请重新登录')
  if (user.role === 'helper' && user.user?.helper_active === false) {
    throw new Error('协助功能已被管理员暂停，无法操作')
  }
  if (user.role !== 'helper' && user.role !== 'admin') {
    throw new Error('你的协助台资格已被移除，无法操作')
  }

  // 第二层：回源授权关系
  await helpers.loadMyTargets()
  const t = helpers.myTargets.find((x) => x.userId === targetUserId.value)
  if (!t) throw new Error('该呼号的协助授权已被移除，无法继续操作')
  if (t.active === false) throw new Error('当前呼号正处于自行通联状态，协助功能暂停')

  // 第三层：回源校验当前活动未被管理员切换（已切换会弹提示并刷新页面）
  if (!(await events.verifyCurrentOrReload())) {
    throw new Error('当前活动已切换，页面正在刷新…')
  }
}

const targetUserId = ref('')
const targetRows = ref([])
const saving = ref(false)
const mergeNotice = ref(null)
const form = ref(emptyForm())
const savingQuick = ref(false)
const quickNotice = ref(null)
const checking = ref(false)
const checkResult = ref(null) // { type: 'ok'|'dup'|'mixed', text }
const batchOpen = ref(false) // 批量录入默认折叠
const quickForm = ref({ date: '', mode: 'CW', band: '', calls: '' }) // 真实初值在 onMounted / onTargetChange 里按偏好设置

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

const dateMin = computed(() => (events.current?.start_date ? String(events.current.start_date).slice(0, 10) : ''))
const dateMax = computed(() => (events.current?.end_date ? String(events.current.end_date).slice(0, 10) : ''))

const targetCallsign = computed(() => {
  const t = helpers.myTargets.find((x) => x.userId === targetUserId.value)
  if (t?.callsign) return t.callsign
  // 授权被移除后 myTargets 里已无此项，用日志记录里的归属人呼号兜底（记录仍在）
  return targetRows.value[0]?.expand?.user?.callsign || ''
})

/**
 * 第一层暂停：管理员停用了当前协助台资格。
 * 仅 role=helper 受 helper_active 约束；admin 是管理方，不受此限。
 * 生效时整个协助功能不可用（无下拉、无表单）。
 */
const selfSuspended = computed(() =>
  user.role === 'helper' && user.user?.helper_active === false
)

/** 当前选中目标对应的授权记录 */
const selectedTarget = computed(() =>
  helpers.myTargets.find((x) => x.userId === targetUserId.value) || null
)

/**
 * 第二层暂停：被协助者暂停了对本呼号的授权（grant.active=false），
 * 或授权已被整个移除（selectedTarget 为 null）——两种情况都只保留日志查看，禁止写入。
 * 注意 targetUserId 为空（还没选呼号）时不应算暂停。
 */
const targetPaused = computed(() =>
  !!targetUserId.value && (!selectedTarget.value || selectedTarget.value.active === false)
)
/** 授权是否已被移除（区别于临时暂停），用于暂停卡显示不同文案 */
const targetRevoked = computed(() => !!targetUserId.value && !selectedTarget.value)

const visibleBands = computed(() => BANDS.filter((b) => !events.hiddenBands.has(b.key)))
const previewQso = computed(() => {
  let n = 0
  for (const band of BANDS) {
    n += (form.value[band.key] || '').split('\n').map((s) => s.trim()).filter(Boolean).length
  }
  return n
})
const previewScore = computed(() => previewQso.value * modePoints(form.value.mode))

const quickQso = computed(() =>
  (quickForm.value.calls || '').split('\n').map((s) => s.trim()).filter(Boolean).length
)
const quickScore = computed(() => quickQso.value * modePoints(quickForm.value.mode))

/** 活动日期范围内的行（计分/可见口径：范围外不计分、不显示） */
const scopedRows = computed(() => rowsInEventRange(targetRows.value, events.current))

/** 被协助人的窄表行聚合成「日期×模式」表格视图 */
const grouped = computed(() => groupRows(scopedRows.value))
const totals = computed(() => aggregate(scopedRows.value))

function formatDate(d) {
  return String(d || '').slice(0, 10)
}
function modeBadge(m) {
  return 'badge-' + m.toLowerCase()
}
function bandCount(group, key) {
  return (group.byBands?.[key] || []).length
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

/** 当前浮层所在单元格的呼号条目（实时从 targetRows 计算，编辑后立即刷新） */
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

function bandLabel(key) {
  const b = BANDS.find((x) => x.key === key)
  return b ? b.label : key
}

function isPopover(group, bandKey) {
  return popover.value.show && popover.value.date === group.date && popover.value.mode === group.mode && popover.value.bandKey === bandKey
}

/** 找到某分组某波段对应的窄表行 */
function rowsOf(group, key) {
  return scopedRows.value.filter((r) => {
    const n = normalizeRow(r)
    if (!n) return false
    return n.date === group.date && n.mode === group.mode && n.band === key
  })
}

/**
 * 该「日期×模式×波段」单元格是否含「由本协助台自己录入」的行。
 * 口径与浮层小字一致（normalizeRow().by === selfId），因此数字突出与小字同步出现。
 */
function hasProxy(group, key) {
  return rowsOf(group, key).some((r) => normalizeRow(r)?.by === selfId.value)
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
    await assertWritable()
    await logs.update(key, { call }, true)
    await loadTargetRows()
  } catch (e) {
    logs.error = e?.message || '操作失败，请稍后重试'
  }
}

/** 新增一个呼号（协助台录入，by = 我） */
async function onPopoverAdd({ call, by }) {
  try {
    await assertWritable()
    if (!targetUserId.value) return
    await logs.addRecordMerged(targetUserId.value, {
      date: popover.value.date,
      mode: popover.value.mode,
      [popover.value.bandKey]: call,
    }, by || selfId.value)
    await loadTargetRows()
  } catch (e) {
    logs.error = e?.message || '操作失败，请稍后重试'
  }
}

/** 删除一个呼号（窄表行级 delete） */
async function onPopoverRemove({ key }) {
  try {
    await assertWritable()
    await logs.remove(key)
    await loadTargetRows()
    if (!targetRows.value.some((r) => r.id === key)) closePopover()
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

async function onTargetChange() {
  form.value = emptyForm()
  quickForm.value = emptyQuickForm()
  mergeNotice.value = null
  quickNotice.value = null
  checkResult.value = null
  await loadTargetRows()
}

async function loadTargetRows() {
  if (!targetUserId.value) return
  const parts = [pb.filter('user = {:u}', { u: targetUserId.value })]
  if (events.currentId) {
    parts.push(pb.filter('event = {:e}', { e: events.currentId }))
  }
  const filter = parts.join(' && ')
  const records = await pb.collection('wwa_logs').getFullList({
    sort: '-date', filter, expand: 'user,by',
  })
  targetRows.value = records
}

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
 * 协助台录入：归属人 = 被协助人。
 */
async function checkExisting() {
  checking.value = true
  checkResult.value = null
  logs.error = ''
  quickNotice.value = null
  try {
    await assertWritable()
    if (!events.current) {
      logs.error = '当前没有可用的活动，无法验证'
      return
    }
    if (!targetUserId.value) {
      logs.error = '请先选择要协助的呼号'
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
    const { existing, fresh } = await logs.checkExisting(targetUserId.value, {
      date: quickForm.value.date,
      mode: quickForm.value.mode,
      band: quickForm.value.band,
      calls: quickForm.value.calls,
    })
    const scope = `${quickForm.value.mode}/${bandLabel(quickForm.value.band)}`
    if (existing.length === 0) {
      checkResult.value = { type: 'ok', text: `✅ 均可通联：${fresh.join('、')} 今天在 ${scope} 尚无记录，可计入 ${targetCallsign.value}。` }
    } else if (fresh.length === 0) {
      checkResult.value = { type: 'dup', text: `⛔ 请勿重复：${existing.join('、')} 今天在 ${scope} 已通，${targetCallsign.value} 已有记录。` }
    } else {
      checkResult.value = { type: 'mixed', text: `⚠️ 已通请勿重复：${existing.join('、')}；尚可通联：${fresh.join('、')}。` }
    }
  } catch (e) {
    logs.error = e?.message || '验证失败，请稍后重试'
  } finally {
    checking.value = false
  }
}

/** 快速录入：单波段 + 多行呼号，代理写入（by = 我） */
async function saveQuick() {
  savingQuick.value = true
  logs.error = ''
  quickNotice.value = null
  try {
    await assertWritable()
    if (!events.current) {
      logs.error = '当前没有可用的活动，无法新增记录'
      return
    }
    if (!targetUserId.value) {
      logs.error = '请先选择要协助的呼号'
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
    const result = await logs.addRecordMerged(targetUserId.value, payload, selfId.value)
    const scope = `${quickForm.value.mode}/${bandLabel(quickForm.value.band)}`
    if (result.skipped === 0) {
      quickNotice.value = { type: 'ok', text: `✅ 已为 ${targetCallsign.value} 录入 ${result.added} 个 QSO（${scope}）` }
    } else if (result.added === 0) {
      quickNotice.value = { type: 'dup', text: `⛔ 本次 ${result.skipped} 个在 ${scope} 均已存在，未重复计入。` }
    } else {
      quickNotice.value = { type: 'mixed', text: `⚠️ 已为 ${targetCallsign.value} 录入 ${result.added} 个；${result.skipped} 个在 ${scope} 已存在未计入。` }
    }
    checkResult.value = null
    // 只要有重复被跳过就保留文本框，给用户改正拼写/日期/模式/波段的机会
    if (result.skipped === 0) quickForm.value.calls = ''
    await loadTargetRows()
  } catch (e) {
    logs.error = e?.message || '保存失败，请稍后重试'
  } finally {
    savingQuick.value = false
  }
}

async function save() {
  saving.value = true
  logs.error = ''
  mergeNotice.value = null
  try {
    await assertWritable()
    if (!events.current) {
      logs.error = '当前没有可用的活动，无法新增记录'
      return
    }
    if (!targetUserId.value) {
      logs.error = '请先选择要协助的呼号'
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

    // 协助台录入：逐呼号幂等写入（by = 我）
    const result = await logs.addRecordMerged(targetUserId.value, payload, selfId.value)
    if (result.added > 0) {
      mergeNotice.value = {
        type: 'merged',
        text: `已写入 ${result.added} 个新 QSO（${result.skipped} 个已存在跳过），计入 ${targetCallsign.value}`,
      }
    } else if (result.skipped > 0) {
      mergeNotice.value = {
        type: 'warn',
        text: `本次 ${result.skipped} 个 QSO 均已存在，未重复计入`,
      }
    }
    form.value = emptyForm()
    await loadTargetRows()
  } catch (e) {
    logs.error = e?.message || '保存失败，请稍后重试'
  } finally {
    saving.value = false
  }
}

/** 定时回源刷新资格与授权，让页面停留时也能感知别处的暂停/移除 */
let statusTimer = null
async function refreshStatus() {
  try {
    // 记录刷新前当前目标是否处于暂停/移除，用于捕捉"恢复"这一跳变
    const wasPaused = targetPaused.value
    await user.verify()
    await helpers.loadMyTargets()
    // 从暂停/移除恢复到可协助时，清掉暂停期间写守卫抛出的残留红字，
    // 否则"当前呼号正处于自行通联状态…"会在恢复后仍挂在表单上。
    if (wasPaused && !targetPaused.value) {
      logs.error = ''
      checkResult.value = null
      quickNotice.value = null
      mergeNotice.value = null
    }
  } catch {
    // 网络抖动时静默跳过，下次 tick 或写操作守卫仍会再校验
  }
}
function onVisibilityChange() {
  if (document.visibilityState === 'visible') refreshStatus()
}

onMounted(async () => {
  // 刷新登录态：让管理员对协助台资格的暂停/恢复即时生效（不依赖 token 续期时机）
  await user.verify()
  if (!events.loaded) await events.load()
  logs.setEvent(events.currentId)
  form.value = emptyForm()
  quickForm.value = emptyQuickForm()
  await helpers.loadMyTargets()
  document.addEventListener('click', onDocClick)
  document.addEventListener('visibilitychange', onVisibilityChange)
  // 每 20 秒回源一次；只是刷新状态，不碰用户正在填写的表单
  statusTimer = setInterval(refreshStatus, 20000)
})

onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  document.removeEventListener('visibilitychange', onVisibilityChange)
  if (statusTimer) clearInterval(statusTimer)
})
</script>

<style scoped>
.page-head { margin-bottom: 20px; }
.page-head h2 { margin: 0 0 4px; font-size: 22px; }
.page-desc { color: var(--text-muted); font-size: 14px; margin: 0; }
.event-hint { color: var(--primary); font-weight: 600; }

.target-card { margin-bottom: 20px; }

/* 暂停提示卡片 */
.suspend-card { margin-bottom: 20px; border-left: 3px solid #ffc247; }
.suspend-text { margin: 0; font-size: 14px; color: var(--text-muted); line-height: 1.6; }
.assist-mark {
  font-size: 11px; font-weight: 500;
  padding: 2px 8px; border-radius: 999px;
  vertical-align: middle; margin: 0 6px;
  color: var(--text-muted); background: var(--bg-card-2);
}
.assist-mark.paused { color: #ffc247; background: rgba(245, 166, 35, 0.16); }
.log-count { vertical-align: middle; }
.target-select label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 6px;
}
.target-select select {
  width: 100%;
  max-width: 320px;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--bg-card-2);
  color: var(--text);
}
.empty-hint { color: var(--text-muted); font-size: 14px; margin-top: 12px; }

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
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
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
  display: flex; gap: 24px; align-items: center;
  padding: 12px 16px; background: rgba(245, 166, 35, 0.12); border-radius: 8px;
  margin-bottom: 16px; font-size: 14px;
}
.score-preview b { color: var(--text); font-size: 16px; }
.proxy-tag {
  margin-left: auto;
  background: rgba(245, 166, 35, 0.16); color: #ffc247;
  padding: 3px 10px; border-radius: 999px; font-size: 12px; font-weight: 600;
}

.merge-notice {
  margin-bottom: 12px;
  padding: 10px 14px;
  border-radius: 8px;
  font-size: 13px;
  line-height: 1.5;
  background: var(--bg-card-2);
  color: var(--text-muted);
  border-left: 3px solid var(--primary);
}
.merge-notice.warn { border-left-color: #ffc247; color: #ffc247; }

.form-error { margin-bottom: 12px; }
.form-actions { display: flex; gap: 12px; }

.band-cell { text-align: center; padding: 4px 2px; }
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

.col-date,
.col-mode { white-space: nowrap; width: 1%; padding: 8px 6px; }
.col-date { font-variant-numeric: tabular-nums; color: var(--text-muted); font-size: 13px; }
.col-mode { text-align: center; }
.col-mode .badge { padding: 2px 7px; }
.col-band { text-align: center; }
.col-qso { text-align: center; font-weight: 600; }
.col-score { text-align: center; }
.text-muted { color: var(--text-muted); font-size: 13px; }
.empty { color: var(--text-muted); text-align: center; padding: 40px 0; font-size: 14px; }

@media (max-width: 768px) {
  .form-row { grid-template-columns: 1fr; }
}
@media (max-width: 560px) {
  .quick-row { grid-template-columns: 1fr; gap: 5px; margin-bottom: 14px; }
  .quick-row > label { padding-top: 0; }
  .quick-ctrl input[type="date"] { max-width: 100%; }
  .check-result,
  .quick-foot { margin-left: 0; }
}
</style>
