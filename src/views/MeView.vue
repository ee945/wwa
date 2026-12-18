<template>
  <div class="me-view">
    <div class="page-head">
      <h2>用户设置</h2>
      <p class="page-desc">{{ user.callsign }} · 当前角色：{{ roleLabel }}</p>
    </div>

    <!-- 个人资料 -->
    <div class="card section">
      <h3 class="section-title">个人资料</h3>
      <p class="section-desc">
        呼号是登录与通联记录的唯一标识，不可修改。昵称不做唯一性校验、仅自己可见，只用于显示，随时可改，且不影响已录入的通联记录。
      </p>
      <div class="profile-row">
        <div class="profile-field">
          <label>呼号</label>
          <input class="profile-call" :value="user.callsign" type="text" disabled />
        </div>
        <div class="profile-field">
          <label>昵称</label>
          <input v-model="nickInput" type="text" placeholder="例如 老王（选填）" maxlength="40" @keyup.enter="saveNickname" />
        </div>
      </div>
      <div class="profile-actions">
        <button class="btn" :disabled="nickSaving" @click="saveNickname">
          {{ nickSaving ? '保存中…' : '保存昵称' }}
        </button>
        <span v-if="nickMsg" class="pref-msg">{{ nickMsg }}</span>
      </div>
      <label class="profile-toggle">
        <input
          type="checkbox"
          :checked="showNickname"
          :disabled="nickSaving || toggleSaving"
          @change="onToggleShowNickname"
        />
        <span>用昵称替代右上角呼号显示</span>
        <span v-if="toggleSaving" class="toggle-hint">保存中…</span>
        <span v-else-if="toggleMsg" class="toggle-hint">{{ toggleMsg }}</span>
      </label>
      <p v-if="showNickname && !user.nickname" class="toggle-hint warn">
        你还没有设置昵称，填写并保存昵称后右上角才会显示昵称。
      </p>
    </div>

    <!-- 账号安全 -->
    <div class="card section">
      <h3 class="section-title">账号安全</h3>
      <p class="section-desc">
        登录仍使用呼号；邮箱用于接收密码重置和邮箱变更确认邮件。修改邮箱需要新邮箱收信确认，确认前原邮箱仍然有效。
      </p>
      <p class="current-email">当前邮箱：{{ user.user?.email || '未设置' }}</p>

      <div class="security-grid">
        <div class="security-block">
          <h4>修改密码</h4>
          <input v-model="oldPassword" type="password" placeholder="当前密码" autocomplete="current-password" />
          <input v-model="newPassword" type="password" placeholder="新密码（至少 8 位）" autocomplete="new-password" />
          <input v-model="newPassword2" type="password" placeholder="确认新密码" autocomplete="new-password" />
          <button class="btn" :disabled="pwdSaving" @click="changePassword">
            {{ pwdSaving ? '保存中…' : '修改密码' }}
          </button>
          <span v-if="pwdMsg" class="pref-msg">{{ pwdMsg }}</span>
        </div>

        <div class="security-block">
          <h4>修改邮箱</h4>
          <input v-model="newEmail" type="email" placeholder="新邮箱地址" autocomplete="email" />
          <button class="btn" :disabled="emailSaving" @click="changeEmail">
            {{ emailSaving ? '发送中…' : '发送确认邮件' }}
          </button>
          <span v-if="emailMsg" class="pref-msg">{{ emailMsg }}</span>
        </div>
      </div>
    </div>

    <!-- 录入偏好 -->
    <div class="card section">
      <h3 class="section-title">录入偏好</h3>
      <p class="section-desc">
        勾选常用模式与波段，只有选中的才会出现在「新增记录 / 协助录入」的快速录入里；
        拖动或点箭头调整顺序，常用的排前面。全部取消 = 显示全部。
      </p>

      <div class="pref-group">
        <div class="pref-label">模式</div>
        <div class="pref-chips">
          <div
            v-for="(c, i) in modeChips"
            :key="c.key"
            class="pref-chip"
            :class="{ on: c.on, dragging: drag.group === 'mode' && drag.index === i }"
            draggable="true"
            @dragstart="onDragStart('mode', i)"
            @dragover.prevent
            @drop.prevent="onDrop('mode', i)"
            @dragend="onDragEnd"
          >
            <button type="button" class="chip-move" :disabled="i === 0" title="前移" @click.stop="moveChip('mode', i, -1)">‹</button>
            <span class="chip-body" @click="c.on = !c.on">{{ c.label }}</span>
            <button type="button" class="chip-move" :disabled="i === modeChips.length - 1" title="后移" @click.stop="moveChip('mode', i, 1)">›</button>
          </div>
        </div>
      </div>

      <div class="pref-group">
        <div class="pref-label">波段</div>
        <div class="pref-chips">
          <div
            v-for="(c, i) in bandChips"
            :key="c.key"
            class="pref-chip"
            :class="{ on: c.on, dragging: drag.group === 'band' && drag.index === i }"
            draggable="true"
            @dragstart="onDragStart('band', i)"
            @dragover.prevent
            @drop.prevent="onDrop('band', i)"
            @dragend="onDragEnd"
          >
            <button type="button" class="chip-move" :disabled="i === 0" title="前移" @click.stop="moveChip('band', i, -1)">‹</button>
            <span class="chip-body" @click="c.on = !c.on">{{ c.label }}</span>
            <button type="button" class="chip-move" :disabled="i === bandChips.length - 1" title="后移" @click.stop="moveChip('band', i, 1)">›</button>
          </div>
        </div>
      </div>

      <div class="pref-actions">
        <button class="btn" :disabled="prefsSaving" @click="savePrefs">
          {{ prefsSaving ? '保存中…' : '保存偏好' }}
        </button>
        <button class="btn btn-secondary" :disabled="prefsSaving" @click="resetPrefs">重置</button>
        <span v-if="prefsMsg" class="pref-msg">{{ prefsMsg }}</span>
      </div>
    </div>

    <!-- 协助台授权 -->
    <div class="card section">
      <h3 class="section-title">授权协助台</h3>
      <p class="section-desc">
        添加协助台后，对方可以在「协助通联」里以客席方式为本台呼号协助通联并添加 QSO记录。
        绿色 = 生效，灰色 = 你已暂停对方协助本呼号（点呼号切换），对方将无法为你新增或修改记录，但仍可查看日志。
      </p>

      <div class="grant-form">
        <input
          v-model="newHelperCallsign"
          type="text"
          placeholder="输入协助台呼号，如 BA4ABC"
          @input="newHelperCallsign = sanitizeCallsignInput(newHelperCallsign)"
          @keyup.enter="addHelper"
        />
        <button class="btn" :disabled="adding" @click="addHelper">
          {{ adding ? '添加中…' : '添加协助台' }}
        </button>
      </div>
      <div v-if="grantError" class="error-text">{{ grantError }}</div>

      <div v-if="helpers.myHelpers.length" class="helper-list">
        <div
          v-for="h in helpers.myHelpers"
          :key="h.grantId"
          class="helper-item"
          :class="{ inactive: !h.active }"
        >
          <span
            class="helper-dot"
            :class="{ active: h.active }"
            :title="h.active ? '点击暂停对方协助本呼号' : '点击恢复对方协助'"
            @click="toggleGrant(h)"
          ></span>
          <span class="helper-callsign" @click="toggleGrant(h)">{{ h.callsign }}</span>
          <span class="helper-role">{{ h.role === 'admin' ? '管理员' : '协助台' }}</span>
          <span class="helper-state" :class="{ paused: !h.active }">{{ h.active ? '生效中' : '已暂停' }}</span>
          <button class="btn btn-danger btn-sm" @click="revoke(h.grantId)">移除</button>
        </div>
      </div>
      <div v-else class="empty-hint">还没有授权任何协助台</div>
    </div>

    <!-- 申请成为协助台 -->
    <div class="card section">
      <h3 class="section-title">申请成为协助台</h3>
      <p class="section-desc">
        成为协助台后，可以帮其他授权你的呼号代通联。白名单内的呼号申请后立即生效；否则需管理员审核。
      </p>

      <div v-if="user.isHelper" class="already-helper">
        ✅ 你已经是协助台{{ user.isAdmin ? '（管理员）' : '' }}
        <span v-if="approvedAt" class="helper-approved-at">（通过于 {{ approvedAt }}）</span>
      </div>
      <template v-else>
        <div v-if="appStatus" class="app-status" :class="'status-' + appStatus">
          {{ appStatusText }}
        </div>
        <button v-if="!appStatus || appStatus === 'rejected'" class="btn" :disabled="applying" @click="apply">
          {{ applying ? '提交中…' : (appStatus === 'rejected' ? '重新申请' : '申请成为协助台') }}
        </button>

        <!-- 申请历史记录 -->
        <div v-if="helpers.myApplications.length" class="app-history">
          <h4 class="history-title">申请记录</h4>
          <ul class="history-list">
            <li v-for="a in helpers.myApplications" :key="a.id" class="history-item">
              <span class="history-status" :class="'status-' + a.status">{{ statusLabel(a.status) }}</span>
              <span class="history-time">申请于 {{ formatTime(a.created) }}</span>
              <span v-if="a.reviewed_at" class="history-time">· 审核于 {{ formatTime(a.reviewed_at) }}</span>
            </li>
          </ul>
        </div>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, computed, onMounted } from 'vue'
import { useUser } from '../stores/user'
import { useHelpers } from '../stores/helpers'
import { useEvents } from '../stores/events'
import { sanitizeCallsignInput } from '../lib/callsign'
import { MODES, BANDS } from '../lib/scoring'

const user = useUser()
const helpers = useHelpers()
const events = useEvents()

// ---- 个人资料：昵称编辑 ----
const nickInput = ref('')
const nickSaving = ref(false)
const nickMsg = ref('')
const showNickname = ref(false)
const toggleSaving = ref(false)
const toggleMsg = ref('')

function initNickname() {
  // name 字段才是昵称；user.name getter 会优先返回 callsign，这里直接取原始字段
  nickInput.value = user.user?.name || ''
  showNickname.value = !!user.user?.show_nickname
}

async function onToggleShowNickname(e) {
  const next = !!e.target.checked
  toggleSaving.value = true
  toggleMsg.value = ''
  try {
    await user.saveShowNickname(next)
    showNickname.value = next
    toggleMsg.value = next ? '已开启昵称显示' : '已恢复呼号显示'
  } catch (err) {
    // 失败时回滚勾选状态
    e.target.checked = !next
    toggleMsg.value = err?.message || '保存失败，请稍后重试'
  } finally {
    toggleSaving.value = false
  }
}

async function saveNickname() {
  nickSaving.value = true
  nickMsg.value = ''
  try {
    await user.saveName(nickInput.value)
    nickMsg.value = '昵称已保存'
  } catch (e) {
    nickMsg.value = e?.message || '保存失败，请稍后重试'
  } finally {
    nickSaving.value = false
  }
}

// ---- 账号安全：密码 / 邮箱 ----
const oldPassword = ref('')
const newPassword = ref('')
const newPassword2 = ref('')
const pwdSaving = ref(false)
const pwdMsg = ref('')
const newEmail = ref('')
const emailSaving = ref(false)
const emailMsg = ref('')

async function changePassword() {
  pwdMsg.value = ''
  if (newPassword.value.length < 8) {
    pwdMsg.value = '新密码至少 8 位'
    return
  }
  if (newPassword.value !== newPassword2.value) {
    pwdMsg.value = '两次输入的新密码不一致'
    return
  }
  pwdSaving.value = true
  try {
    await user.changePassword(oldPassword.value, newPassword.value)
    oldPassword.value = ''
    newPassword.value = ''
    newPassword2.value = ''
    pwdMsg.value = '密码已修改'
  } catch (e) {
    pwdMsg.value = e?.message || '修改失败，请稍后重试'
  } finally {
    pwdSaving.value = false
  }
}

async function changeEmail() {
  emailMsg.value = ''
  const next = newEmail.value.trim().toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(next)) {
    emailMsg.value = '请填写有效的邮箱地址'
    return
  }
  if (next === String(user.user?.email || '').toLowerCase()) {
    emailMsg.value = '新邮箱与当前邮箱相同'
    return
  }
  emailSaving.value = true
  try {
    await user.requestEmailChange(next)
    emailMsg.value = '确认邮件已发往新邮箱，请点击邮件中的链接完成修改'
  } catch (e) {
    emailMsg.value = e?.message || '发送失败，请稍后重试'
  } finally {
    emailSaving.value = false
  }
}

// ---- 录入偏好：模式 / 波段 多选 + 拖拽排序 ----
// chip = { key, label, on }；数组顺序即按钮显示顺序
const modeChips = ref([])
const bandChips = ref([])
const drag = ref({ group: '', index: -1 })
const prefsSaving = ref(false)
const prefsMsg = ref('')

function initPrefChips() {
  // user.prefModes/prefBands 已按偏好排序、非法值过滤、空则全集
  modeChips.value = user.prefModes.map((key) => ({ key, label: key, on: true }))
  // 未出现在偏好里的项补到末尾、默认不选中（用户可再勾选）
  const modeSet = new Set(modeChips.value.map((c) => c.key))
  for (const m of MODES) if (!modeSet.has(m)) modeChips.value.push({ key: m, label: m, on: false })

  // 当前活动隐藏的波段不参与录入偏好：与快速录入页的 visibleBands 口径保持一致。
  // 注意 user.prefBands 在「未设置偏好」时返回全集，这里也要按隐藏集合过滤。
  const hidden = events.hiddenBands
  const availableBands = BANDS.filter((b) => !hidden.has(b.key))
  const availableKeys = new Set(availableBands.map((b) => b.key))
  const bandMap = Object.fromEntries(BANDS.map((b) => [b.key, b.label]))
  bandChips.value = user.prefBands
    .filter((key) => availableKeys.has(key))
    .map((key) => ({ key, label: bandMap[key] || key, on: true }))
  const bandSet = new Set(bandChips.value.map((c) => c.key))
  for (const b of availableBands) if (!bandSet.has(b.key)) bandChips.value.push({ key: b.key, label: b.label, on: false })
}

function onDragStart(group, index) {
  drag.value = { group, index }
}
function onDragOver() {
  // 允许放置：需要 preventDefault，交由模板上的 @dragover.prevent 处理
}
function onDrop(group, index) {
  const fromGroup = drag.value.group
  const from = drag.value.index
  drag.value = { group: '', index: -1 }
  if (fromGroup !== group || from < 0 || from === index) return
  const list = group === 'mode' ? modeChips.value : bandChips.value
  const [moved] = list.splice(from, 1)
  list.splice(index, 0, moved)
  prefsMsg.value = ''
}
function onDragEnd() {
  drag.value = { group: '', index: -1 }
}
/** 移动端兜底：箭头微调顺序 */
function moveChip(group, index, delta) {
  const list = group === 'mode' ? modeChips.value : bandChips.value
  const to = index + delta
  if (to < 0 || to >= list.length) return
  const [moved] = list.splice(index, 1)
  list.splice(to, 0, moved)
  prefsMsg.value = ''
}
function resetPrefs() {
  initPrefChips()
  prefsMsg.value = '已恢复为当前保存的设置'
}

async function savePrefs() {
  prefsSaving.value = true
  prefsMsg.value = ''
  try {
    const modes = modeChips.value.filter((c) => c.on).map((c) => c.key)
    const bands = bandChips.value.filter((c) => c.on).map((c) => c.key)
    await user.savePrefs(modes, bands)
    // 保存后重排：选中的按当前顺序置前，未选中的留在末尾
    reorderAfterSave(modeChips.value)
    reorderAfterSave(bandChips.value)
    prefsMsg.value = '已保存，录入页立即生效'
  } catch (e) {
    prefsMsg.value = e?.message || '保存失败'
  } finally {
    prefsSaving.value = false
  }
}
function reorderAfterSave(list) {
  const picked = list.filter((c) => c.on)
  const rest = list.filter((c) => !c.on)
  list.splice(0, list.length, ...picked, ...rest)
}

const newHelperCallsign = ref('')
const adding = ref(false)
const grantError = ref('')
const applying = ref(false)

const roleLabel = computed(() => {
  if (user.isAdmin) return '管理员'
  if (user.isHelper) return '协助台'
  return '参赛台'
})

const appStatus = computed(() => helpers.myApplication?.status || '')
const appStatusText = computed(() => {
  switch (appStatus.value) {
    case 'pending': return '申请已提交，等待管理员审核…'
    case 'approved': return '已通过，你已是协助台'
    case 'rejected': return '申请被拒绝'
    default: return ''
  }
})

/** 最近一次审核通过的时间（用于协助台身份提示） */
const approvedAt = computed(() => {
  const approved = helpers.myApplications.find((a) => a.status === 'approved')
  return approved?.reviewed_at ? formatTime(approved.reviewed_at) : ''
})

function statusLabel(status) {
  switch (status) {
    case 'pending': return '待审核'
    case 'approved': return '已通过'
    case 'rejected': return '已拒绝'
    default: return status
  }
}

function formatTime(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return iso
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function addHelper() {
  grantError.value = ''
  const cs = newHelperCallsign.value.trim()
  if (!cs) return
  adding.value = true
  try {
    await helpers.grantHelper(cs)
    newHelperCallsign.value = ''
  } catch (e) {
    grantError.value = e?.message || '添加失败'
  } finally {
    adding.value = false
  }
}

async function toggleGrant(h) {
  await helpers.toggleGrantActive(h.grantId, !h.active)
}

async function revoke(grantId) {
  if (!confirm('确定移除这位协助台吗？')) return
  await helpers.revokeHelper(grantId)
}

async function apply() {
  applying.value = true
  try {
    const r = await helpers.applyForHelper()
    if (r.approved) {
      // 白名单内直接生效，刷新用户信息
      alert('申请已通过，你已成为协助台！')
      location.reload()
    } else if (r.alreadyPending) {
      alert('你已有待审核的申请，请耐心等待')
    } else {
      alert('申请已提交，等待管理员审核')
    }
  } catch (e) {
    alert(e?.message || '申请失败')
  } finally {
    applying.value = false
  }
}

onMounted(async () => {
  initNickname()
  // 波段偏好要按当前活动的隐藏波段过滤，先确保活动数据就绪，避免竞态读到空集合。
  if (!events.loaded) await events.load()
  initPrefChips()
  await helpers.loadMyHelpers()
  await helpers.loadMyApplication()
})
</script>

<style scoped>
.page-head { margin-bottom: 20px; }
.page-head h2 { margin: 0 0 4px; font-size: 22px; }
.page-desc { color: var(--text-muted); font-size: 14px; margin: 0; }

.section { margin-bottom: 20px; }
.section-title { margin: 0 0 6px; font-size: 16px; }
.section-desc { color: var(--text-muted); font-size: 13px; margin: 0 0 16px; }

/* ---- 个人资料 ---- */
.profile-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
  align-items: start;
  margin-bottom: 14px;
}
.profile-field label {
  display: block;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 6px;
}
.profile-field input {
  width: 100%;
  box-sizing: border-box;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--bg-card-2);
  color: var(--text);
}
.profile-field input:focus { outline: none; border-color: var(--primary); }
.profile-call { opacity: 0.7; cursor: not-allowed; }
.profile-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.profile-toggle {
  display: inline-flex; align-items: center; gap: 8px;
  margin-top: 14px; font-size: 14px; color: var(--text); cursor: pointer;
}
.profile-toggle input { width: 16px; height: 16px; cursor: pointer; accent-color: var(--primary); }
.toggle-hint { font-size: 12px; color: var(--text-muted); }
.toggle-hint.warn { display: block; margin-top: 6px; color: #ffc247; }

/* ---- 账号安全 ---- */
.current-email { font-size: 13px; color: var(--text-muted); margin: 0 0 16px; }
.security-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
.security-block {
  display: flex; flex-direction: column; gap: 10px; align-items: flex-start;
  padding: 16px; border: 1px solid var(--border); border-radius: 10px;
  background: var(--bg-card-2);
}
.security-block h4 { margin: 0 0 2px; font-size: 14px; }
.security-block input {
  width: 100%; box-sizing: border-box; padding: 9px 12px;
  border: 1px solid var(--border); border-radius: 8px;
  font-size: 14px; background: var(--bg); color: var(--text);
}
.security-block input:focus { outline: none; border-color: var(--primary); }
@media (max-width: 600px) {
  .profile-row { grid-template-columns: 1fr; }
  .security-grid { grid-template-columns: 1fr; }
}

.grant-form { display: flex; gap: 12px; margin-bottom: 8px; }
.grant-form input {
  flex: 1;
  max-width: 320px;
  padding: 9px 12px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
}

.helper-list { margin-top: 16px; display: flex; flex-direction: column; gap: 10px; }
.helper-item {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 14px; border: 1px solid var(--border); border-radius: 8px;
}
.helper-item.inactive { opacity: 0.72; }
.helper-dot {
  flex: none; width: 10px; height: 10px; border-radius: 50%;
  background: #6b7280; cursor: pointer; transition: background 0.15s;
}
.helper-dot.active { background: #4caf50; box-shadow: 0 0 6px rgba(76, 175, 80, 0.6); }
.helper-callsign { font-weight: 600; font-size: 15px; cursor: pointer; }
.helper-item.inactive .helper-callsign { color: var(--text-muted); }
.helper-role {
  font-size: 12px; color: #ffc247; background: rgba(245, 166, 35, 0.16);
  padding: 2px 8px; border-radius: 999px;
}
.helper-state { font-size: 12px; color: var(--success); }
.helper-state.paused { color: #ffc247; }
.helper-item .btn { margin-left: auto; }

.empty-hint { color: var(--text-muted); font-size: 14px; }

/* ---- 录入偏好 ---- */
.pref-group { margin-bottom: 16px; }
.pref-label {
  font-size: 13px; font-weight: 600; color: var(--text-muted); margin-bottom: 8px;
}
.pref-chips { display: flex; flex-wrap: wrap; gap: 8px; }
.pref-chip {
  display: inline-flex; align-items: center;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--bg-card-2);
  font-size: 13px;
  user-select: none;
  cursor: grab;
  overflow: hidden;
  transition: background 0.15s, border-color 0.15s, opacity 0.15s;
}
.pref-chip:active { cursor: grabbing; }
.pref-chip.dragging { opacity: 0.4; }
.pref-chip .chip-body {
  padding: 6px 10px;
  cursor: pointer;
  color: var(--text-muted);
}
.pref-chip.on {
  border-color: var(--primary);
  background: rgba(245, 166, 35, 0.16);
}
.pref-chip.on .chip-body { color: #ffc247; font-weight: 600; }
.chip-move {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 16px;
  line-height: 1;
  padding: 6px 7px;
  cursor: pointer;
}
.chip-move:hover:not(:disabled) { color: var(--primary); }
.chip-move:disabled { opacity: 0.25; cursor: default; }
.pref-actions { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
.pref-msg { font-size: 13px; color: var(--primary); }

.already-helper {
  padding: 12px 16px; background: rgba(76, 175, 80, 0.14); color: #81c784;
  border-radius: 8px; font-size: 14px;
}
.helper-approved-at { color: var(--text-muted); font-size: 12px; }

.app-status { margin-bottom: 12px; padding: 10px 14px; border-radius: 8px; font-size: 14px; }
.status-pending { background: rgba(245, 166, 35, 0.14); color: #ffc247; }
.status-approved { background: rgba(76, 175, 80, 0.14); color: #81c784; }
.status-rejected { background: rgba(229, 57, 53, 0.14); color: #ef9a9a; }

.app-history { margin-top: 16px; }
.history-title { margin: 0 0 8px; font-size: 13px; color: var(--text-muted); font-weight: 600; }
.history-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
.history-item {
  display: flex; align-items: center; flex-wrap: wrap; gap: 8px;
  padding: 8px 12px; border: 1px solid var(--border); border-radius: 6px;
  font-size: 13px;
}
.history-status { font-weight: 600; }
.history-time { color: var(--text-muted); font-size: 12px; }

@media (max-width: 768px) {
  .grant-form { flex-direction: column; }
}
</style>
