<template>
  <div class="settings">
    <div class="page-head">
      <h2>活动设置</h2>
      <p class="page-desc">管理每场 WWA 活动：起止日期、波段显隐</p>
    </div>

    <!-- 新建活动 -->
    <div class="card form-card">
      <h3 class="section-title">新建活动</h3>
      <form @submit.prevent="createEvent">
        <div class="form-row">
          <div class="form-field">
            <label>活动名称</label>
            <input v-model="newName" type="text" placeholder="例如 2027-01" required />
          </div>
          <div class="form-field">
            <label>开始日期</label>
            <input v-model="newStart" type="date" />
          </div>
          <div class="form-field">
            <label>结束日期</label>
            <input v-model="newEnd" type="date" />
          </div>
        </div>
        <div class="form-field">
          <label>主控台呼号 activator（可选，每行一个，供快速录入呼号时自动提示）</label>
          <textarea
            v-model="newActivator"
            rows="3"
            placeholder="每行一个呼号，如 BH4HAE"
            @input="newActivator = sanitizeActivatorInput(newActivator)"
          ></textarea>
        </div>
        <div v-if="createError" class="form-error">{{ createError }}</div>
        <button class="btn" type="submit" :disabled="events.loading">创建活动</button>
      </form>
    </div>

    <!-- 活动列表 -->
    <div class="card">
      <h3 class="section-title">活动列表（{{ events.events.length }} 场）</h3>
      <div v-if="events.events.length === 0" class="empty">暂无活动，请先创建一个</div>
      <div v-else class="event-list">
        <div v-for="e in events.events" :key="e.id" class="event-item" :class="{ active: e.id === events.currentId }">
          <div class="event-main">
            <div class="event-name">
              {{ e.name }}
              <span v-if="e.is_current" class="current-tag">当前活动</span>
              <span v-if="e.locked" class="lock-tag">🔒 已锁定</span>
            </div>
            <div class="event-meta">
              <span v-if="e.start_date">起 {{ fmtDate(e.start_date) }}</span>
              <span v-if="e.end_date">止 {{ fmtDate(e.end_date) }}</span>
              <span v-if="!e.start_date && !e.end_date" class="muted">未设日期</span>
            </div>
            <div class="event-bands">
              <span v-for="b in visibleBands(e)" :key="b.key" class="band-tag">{{ b.label }}</span>
              <span class="muted" v-if="hiddenCount(e) > 0">（隐藏 {{ hiddenCount(e) }} 个波段）</span>
            </div>
            <div v-if="activatorList(e).length" class="event-activators">
              <button type="button" class="btn btn-sm activator-btn" @click="openActivators(e)">
                主控台（{{ activatorList(e).length }}）
              </button>
            </div>
          </div>
          <div class="event-actions">
            <button
              v-if="!e.is_current"
              class="btn btn-sm btn-set-current"
              @click="setCurrent(e)"
            >
              设为当前
            </button>
            <button
              v-else
              class="btn btn-sm btn-secondary"
              @click="unsetCurrent(e)"
            >
              取消当前
            </button>
            <button class="btn btn-secondary btn-sm" @click="editEvent(e)">编辑</button>
            <button
              class="btn btn-sm"
              :class="e.locked ? 'btn-lock-unlock' : 'btn-lock'"
              @click="toggleLock(e)"
            >
              {{ e.locked ? '解锁' : '锁定' }}
            </button>
            <button class="btn btn-danger btn-sm" @click="deleteEvent(e)">删除</button>
          </div>
        </div>
      </div>
    </div>

    <!-- 编辑弹窗 -->
    <div v-if="editing" class="modal-mask" @click.self="editing = null">
      <div class="modal">
        <h3 class="section-title">编辑活动：{{ editing.name }}</h3>
        <div class="form-field">
          <label>活动名称</label>
          <input v-model="editing.name" type="text" />
        </div>
        <div class="form-row">
          <div class="form-field">
            <label>开始日期</label>
            <input v-model="editing.start_date" type="date" />
          </div>
          <div class="form-field">
            <label>结束日期</label>
            <input v-model="editing.end_date" type="date" />
          </div>
        </div>

        <div class="form-field">
          <label>日期口径</label>
          <div class="utc-toggle">
            <button
              type="button"
              class="utc-btn"
              :class="{ active: editing.use_utc }"
              @click="editing.use_utc = !editing.use_utc"
            >
              <span class="utc-indicator">{{ editing.use_utc ? '●' : '○' }}</span>
              UTC 时间计日期
            </button>
            <span class="utc-hint">
              {{ editing.use_utc ? '按 UTC 时间确定「今天」（推荐，赛事标准）' : '按系统本地时间确定「今天」' }}
            </span>
          </div>
        </div>

        <div class="form-field">
          <label>波段显隐（取消勾选 = 隐藏该波段）</label>
          <div class="band-checkboxes">
            <label v-for="b in BANDS" :key="b.key" class="band-check">
              <input type="checkbox" :value="b.key" v-model="editing.visibleBandKeys" />
              <span>{{ b.label }}</span>
              <span v-if="b.warc" class="warc-tag">WARC</span>
            </label>
          </div>
        </div>

        <div class="form-field">
          <label>主控台呼号 activator（每行一个，供快速录入呼号时自动提示）</label>
          <textarea
            v-model="editing.activator"
            rows="4"
            placeholder="每行一个呼号，如 BH4HAE"
            @input="editing.activator = sanitizeActivatorInput(editing.activator)"
          ></textarea>
        </div>

        <div v-if="editError" class="form-error">{{ editError }}</div>
        <div class="form-actions">
          <button class="btn" @click="saveEdit">保存</button>
          <button class="btn btn-secondary" @click="editing = null">取消</button>
        </div>
      </div>
    </div>

    <!-- 主控台呼号浮层（可筛选） -->
    <div v-if="activatorModal" class="modal-mask" @click.self="closeActivators">
      <div class="modal activator-modal">
        <h3 class="section-title">
          {{ activatorModal.name }} · 主控台呼号（{{ activatorModal.list.length }}）
        </h3>
        <input
          v-model="activatorFilter"
          class="activator-search"
          type="text"
          placeholder="输入呼号模糊筛选，如 BA 可匹配 B…A 呼号"
          @input="activatorFilter = sanitizeActivatorFilter(activatorFilter)"
        />
        <div v-if="filteredActivators.length" class="activator-grid">
          <span v-for="c in filteredActivators" :key="c" class="activator-tag">{{ c }}</span>
        </div>
        <div v-else class="empty-hint">没有匹配的呼号</div>
        <div class="form-actions">
          <button class="btn btn-secondary" type="button" @click="closeActivators">关闭</button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted, computed } from 'vue'
import { useEvents } from '../stores/events'
import { BANDS } from '../lib/scoring'
import { filterCallsignCandidates } from '../lib/callsign'

const events = useEvents()

const newName = ref('')
const newStart = ref('')
const newEnd = ref('')
const newActivator = ref('')
const editing = ref(null)
const createError = ref('')
const editError = ref('')

/** 主控台呼号（activator）输入实时清洗：转大写，逗号/分号/空白统一成换行，只留字母数字斜杠与换行 */
function sanitizeActivatorInput(v) {
  return String(v || '')
    .toUpperCase()
    .replace(/[\s,，;；]+/g, '\n')
    .replace(/[^A-Z0-9/\n]/g, '')
}

/** 解析 activator 文本为去重数组（大写） */
function parseActivators(raw) {
  const seen = new Set()
  const list = []
  for (const part of String(raw || '').split(/[\s,，;；]+/)) {
    const cs = part.trim().toUpperCase().replace(/[^A-Z0-9/]/g, '')
    if (cs && !seen.has(cs)) {
      seen.add(cs)
      list.push(cs)
    }
  }
  return list
}

/** 规范化保存值：每行一个 */
function normalizeActivators(raw) {
  return parseActivators(raw).join('\n')
}

function activatorList(e) {
  return parseActivators(e.activator)
}

/** 主控台呼号浮层：只展示当前活动的清单，顶部输入前缀实时筛选 */
const activatorModal = ref(null) // { name, list }
const activatorFilter = ref('')

/** 前缀筛选输入清洗：仅大写字母、数字、斜杠 */
function sanitizeActivatorFilter(v) {
  return String(v || '').toUpperCase().replace(/[^A-Z0-9/]/g, '')
}

const filteredActivators = computed(() => {
  const list = activatorModal.value?.list || []
  const q = activatorFilter.value.trim().toUpperCase()
  return q ? filterCallsignCandidates(list, q) : list
})

function openActivators(e) {
  activatorModal.value = { name: e.name, list: activatorList(e) }
  activatorFilter.value = ''
}

function closeActivators() {
  activatorModal.value = null
  activatorFilter.value = ''
}

/** 校验起止日期：开始不得晚于结束。返回错误文案，合法返回空串 */
function validateRange(start, end) {
  const s = String(start || '').slice(0, 10)
  const e = String(end || '').slice(0, 10)
  if (s && e && s > e) return '开始日期不能晚于结束日期，请修改后再保存'
  return ''
}

function fmtDate(d) {
  return String(d || '').slice(0, 10)
}

function visibleBands(e) {
  const hidden = new Set((e.hidden_bands || '').split(',').map((s) => s.trim()).filter(Boolean))
  return BANDS.filter((b) => !hidden.has(b.key))
}

function hiddenCount(e) {
  const hidden = new Set((e.hidden_bands || '').split(',').map((s) => s.trim()).filter(Boolean))
  return BANDS.filter((b) => hidden.has(b.key)).length
}

async function createEvent() {
  createError.value = validateRange(newStart.value, newEnd.value)
  if (createError.value) return
  await events.create({
    name: newName.value.trim(),
    start_date: newStart.value || '',
    end_date: newEnd.value || '',
    hidden_bands: '',
    activator: normalizeActivators(newActivator.value),
  })
  newName.value = ''
  newStart.value = ''
  newEnd.value = ''
  newActivator.value = ''
  createError.value = ''
}

function editEvent(e) {
  const hidden = new Set((e.hidden_bands || '').split(',').map((s) => s.trim()).filter(Boolean))
  editing.value = {
    id: e.id,
    name: e.name,
    start_date: fmtDate(e.start_date),
    end_date: fmtDate(e.end_date),
    use_utc: e.use_utc !== false,
    visibleBandKeys: BANDS.filter((b) => !hidden.has(b.key)).map((b) => b.key),
    activator: normalizeActivators(e.activator),
  }
}

async function saveEdit() {
  editError.value = validateRange(editing.value.start_date, editing.value.end_date)
  if (editError.value) return
  const visible = new Set(editing.value.visibleBandKeys)
  const hidden = BANDS.filter((b) => !visible.has(b.key)).map((b) => b.key)
  await events.update(editing.value.id, {
    name: editing.value.name,
    start_date: editing.value.start_date,
    end_date: editing.value.end_date,
    use_utc: editing.value.use_utc,
    hidden_bands: hidden.join(','),
    activator: normalizeActivators(editing.value.activator),
  })
  editing.value = null
  editError.value = ''
}

async function deleteEvent(e) {
  if (!confirm(`确定删除活动「${e.name}」吗？该活动下的日志不会被删除，但会失去活动归属。`)) return
  await events.remove(e.id)
}

async function toggleLock(e) {
  const target = e.locked ? '解锁' : '锁定'
  const tip = e.locked
    ? `确定解锁活动「${e.name}」吗？解锁后该活动日志可重新修改。`
    : `确定锁定活动「${e.name}」吗？锁定后该活动下的所有日志将无法新增、修改或删除（仅管理员可临时解锁）。`
  if (!confirm(tip)) return
  await events.setLock(e.id, !e.locked)
}

async function setCurrent(e) {
  if (!confirm(`确定将「${e.name}」设为当前活动吗？所有用户将默认看到这场活动。`)) return
  await events.setCurrent(e.id)
}

async function unsetCurrent(e) {
  if (!confirm(`确定取消「${e.name}」的当前活动状态吗？取消后全站进入「无进行中活动」状态，用户只能查看往期活动。`)) return
  await events.unsetCurrent()
}

onMounted(() => {
  if (!events.loaded) events.load()
})
</script>

<style scoped>
.page-head { margin-bottom: 20px; }
.page-head h2 { margin: 0 0 4px; font-size: 22px; }
.page-desc { color: var(--text-muted); font-size: 14px; margin: 0; }

.form-card { margin-bottom: 20px; }
.section-title { margin: 0 0 16px; font-size: 16px; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
.form-field { margin-bottom: 16px; }

.event-list { display: flex; flex-direction: column; gap: 12px; }
.event-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 14px 16px;
  border: 1px solid var(--border);
  border-radius: 10px;
}
.event-item.active { border-color: var(--primary); background: rgba(245, 166, 35, 0.10); }
.event-name { font-weight: 700; font-size: 15px; display: flex; align-items: center; gap: 8px; }
.lock-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(245, 166, 35, 0.16);
  color: #ffc247;
  font-size: 12px;
  font-weight: 600;
}
.current-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(245, 166, 35, 0.16);
  color: #ffc247;
  font-size: 12px;
  font-weight: 600;
}
.event-meta { color: var(--text-muted); font-size: 13px; margin-top: 2px; display: flex; gap: 12px; }
.event-bands { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.event-activators { margin-top: 6px; display: flex; flex-wrap: wrap; gap: 4px; align-items: center; }
.activator-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(76, 175, 80, 0.14);
  color: #81c784;
  font-size: 12px;
  font-weight: 600;
}
.activator-btn {
  background: rgba(76, 175, 80, 0.16);
  color: #81c784;
  border: 1px solid rgba(76, 175, 80, 0.4);
}
.activator-btn:hover {
  background: rgba(76, 175, 80, 0.28);
  color: #a5d6a7;
}

/* 主控台呼号浮层：顶部筛选 + 呼号网格 */
.activator-modal { max-width: 560px; }
.activator-search {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--bg-card-2);
  color: var(--text);
  margin-bottom: 14px;
}
.activator-search:focus {
  outline: none;
  border-color: var(--primary);
  box-shadow: 0 0 0 3px rgba(245, 166, 35, 0.18);
}
.activator-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  max-height: 46vh;
  overflow-y: auto;
  margin-bottom: 16px;
}
.activator-grid .activator-tag { font-size: 13px; padding: 4px 10px; }
.empty-hint { color: var(--text-muted); font-size: 14px; padding: 8px 0 16px; }
.band-tag {
  display: inline-block;
  padding: 2px 8px;
  border-radius: 4px;
  background: rgba(245, 166, 35, 0.14);
  color: #ffc247;
  font-size: 12px;
}
.event-actions { display: flex; gap: 6px; }
.btn-lock { background: rgba(245, 166, 35, 0.16); color: #ffc247; border: 1px solid rgba(245, 166, 35, 0.4); }
.btn-lock-unlock { background: rgba(76, 175, 80, 0.16); color: #81c784; border: 1px solid rgba(76, 175, 80, 0.4); }
.btn-set-current { background: rgba(245, 166, 35, 0.16); color: #ffc247; border: 1px solid rgba(245, 166, 35, 0.4); }
.muted { color: var(--text-muted); font-size: 12px; }
.empty { color: var(--text-muted); text-align: center; padding: 40px 0; }

.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 20px;
}
.modal {
  background: var(--bg-card);
  border-radius: 14px;
  padding: 24px;
  width: 100%;
  max-width: 520px;
  max-height: 90vh;
  overflow-y: auto;
}
.band-checkboxes { display: flex; flex-wrap: wrap; gap: 10px; }
.band-check {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
}
.band-check input { cursor: pointer; }
.warc-tag { font-size: 11px; color: var(--warning); }
.form-actions { display: flex; gap: 12px; margin-top: 16px; }
.form-error {
  color: #ef9a9a;
  background: rgba(229, 57, 53, 0.12);
  border: 1px solid rgba(229, 57, 53, 0.35);
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 13px;
  margin-bottom: 12px;
}

.utc-toggle { display: flex; align-items: center; gap: 12px; }
.utc-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 8px 16px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card-2);
  font-size: 14px;
  font-weight: 600;
  color: var(--text-muted);
  cursor: pointer;
  transition: all 0.15s;
}
.utc-btn .utc-indicator { font-size: 12px; }
.utc-btn.active {
  background: rgba(245, 166, 35, 0.16);
  border-color: var(--primary);
  color: #ffc247;
}
.utc-hint { color: var(--text-muted); font-size: 12px; }

@media (max-width: 768px) {
  .form-row { grid-template-columns: 1fr; }
}
</style>
