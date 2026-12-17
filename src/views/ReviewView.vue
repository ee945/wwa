<template>
  <div class="review-view">
    <div class="page-head">
      <h2>协助台审核</h2>
      <p class="page-desc">审核协助台申请 · 维护白名单（白名单内申请自动生效）</p>
    </div>

    <!-- 待审核申请 -->
    <div class="card section">
      <h3 class="section-title">待审核申请（{{ helpers.pendingApplications.length }}）</h3>
      <div v-if="helpers.pendingApplications.length === 0" class="empty">暂无待审核申请</div>
      <table v-else class="table-wrap">
        <thead>
          <tr><th>呼号</th><th>申请时间</th><th>操作</th></tr>
        </thead>
        <tbody>
          <tr v-for="app in helpers.pendingApplications" :key="app.id">
            <td class="callsign-cell">{{ app.callsign }}</td>
            <td>{{ formatTime(app.created) }}</td>
            <td>
              <div class="ops">
                <button class="btn btn-sm" @click="review(app, true)">通过</button>
                <button class="btn btn-danger btn-sm" @click="review(app, false)">拒绝</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 当前协助台 -->
    <div class="card section">
      <h3 class="section-title">当前协助台（{{ helpers.helperAccounts.length }}）</h3>
      <p class="section-desc">绿色 = 已生效 · 灰色 = 已停用（点击切换）· × 删除资格降为普通参赛台</p>

      <div v-if="helpers.helperAccounts.length" class="helper-list">
        <div
          v-for="h in helpers.helperAccounts"
          :key="h.userId"
          class="helper-item"
          :class="{ inactive: !h.active }"
        >
          <span
            class="helper-dot"
            :class="{ active: h.active }"
            :title="h.active ? '点击停用' : '点击恢复激活'"
            @click="toggleHelper(h)"
          ></span>
          <span class="helper-callsign" @click="toggleHelper(h)">{{ h.callsign }}</span>
          <button
            v-if="!h.active"
            class="helper-del"
            type="button"
            title="删除协助台资格，降为普通参赛台"
            @click="demoteHelper(h)"
          >×</button>
        </div>
      </div>
      <div v-else class="empty-hint">暂无协助台</div>
    </div>

    <!-- 白名单维护（可折叠） -->
    <div class="card section fold-card">
      <button type="button" class="batch-toggle" :aria-expanded="whitelistOpen" @click="whitelistOpen = !whitelistOpen">
        <span>协助台白名单（{{ helpers.whitelist.length }}）</span>
        <span class="batch-caret" :class="{ open: whitelistOpen }">▾</span>
      </button>
      <div v-show="whitelistOpen" class="batch-body">
        <p class="section-desc">白名单内的呼号申请协助台时自动生效，无需审核。</p>

        <div class="grant-form">
          <input
            v-model="newWhitelistCallsign"
            type="text"
            placeholder="输入呼号，如 BA4ABC"
            @input="newWhitelistCallsign = sanitizeCallsignInput(newWhitelistCallsign)"
            @keyup.enter="addWhitelist"
          />
          <button class="btn" :disabled="adding" @click="addWhitelist">
            {{ adding ? '添加中…' : '加入白名单' }}
          </button>
        </div>
        <div v-if="wlError" class="error-text">{{ wlError }}</div>

        <div v-if="helpers.whitelist.length" class="whitelist">
          <div v-for="w in helpers.whitelist" :key="w.id" class="wl-item">
            <span class="wl-callsign">{{ w.callsign }}</span>
            <button class="btn btn-danger btn-sm" @click="removeWhitelist(w)">移除</button>
          </div>
        </div>
        <div v-else class="empty-hint">白名单为空</div>
      </div>
    </div>

    <!-- 已审核历史（可折叠，置于最下） -->
    <div class="card section fold-card">
      <button type="button" class="batch-toggle" :aria-expanded="reviewedOpen" @click="reviewedOpen = !reviewedOpen">
        <span>已审核记录（{{ helpers.reviewedApplications.length }}）</span>
        <span class="batch-caret" :class="{ open: reviewedOpen }">▾</span>
      </button>
      <div v-show="reviewedOpen" class="batch-body">
        <div v-if="helpers.reviewedApplications.length === 0" class="empty-hint">暂无已审核记录</div>
        <table v-else class="table-wrap">
          <thead>
            <tr><th>呼号</th><th>结果</th><th>审核时间</th><th>操作</th></tr>
          </thead>
          <tbody>
            <tr v-for="app in helpers.reviewedApplications" :key="app.id">
              <td class="callsign-cell">{{ app.callsign }}</td>
              <td>
                <span class="review-badge" :class="app.status === 'approved' ? 'is-approved' : 'is-rejected'">
                  {{ app.status === 'approved' ? '已通过' : '已拒绝' }}
                </span>
              </td>
              <td>{{ formatTime(app.reviewed_at) }}</td>
              <td>
                <button
                  class="helper-del"
                  type="button"
                  title="删除该条已审核记录"
                  @click="removeReviewed(app)"
                >×</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useHelpers } from '../stores/helpers'
import { sanitizeCallsignInput } from '../lib/callsign'

const helpers = useHelpers()

const newWhitelistCallsign = ref('')
const adding = ref(false)
const wlError = ref('')

const whitelistOpen = ref(false) // 白名单默认折叠
const reviewedOpen = ref(false) // 已审核记录默认折叠

function formatTime(t) {
  return t ? new Date(t).toLocaleString('zh-CN') : ''
}

async function review(app, approve) {
  if (!approve && !confirm('确定拒绝 ' + app.callsign + ' 的申请吗？')) return
  await helpers.reviewApplication(app.id, approve)
}

async function removeReviewed(app) {
  if (!confirm('确定删除 ' + app.callsign + ' 的这条已审核记录吗？')) return
  await helpers.removeReviewedApplication(app.id)
}

async function addWhitelist() {
  wlError.value = ''
  const cs = newWhitelistCallsign.value.trim()
  if (!cs) return
  adding.value = true
  try {
    await helpers.addWhitelist(cs)
    newWhitelistCallsign.value = ''
  } catch (e) {
    wlError.value = e?.message || '添加失败'
  } finally {
    adding.value = false
  }
}

async function removeWhitelist(w) {
  if (!confirm('确定将 ' + w.callsign + ' 移出白名单吗？')) return
  await helpers.removeWhitelist(w.id)
}

async function toggleHelper(h) {
  await helpers.toggleHelperActive(h.userId, !h.active)
}

async function demoteHelper(h) {
  if (!confirm('确定删除 ' + h.callsign + ' 的协助台资格，降为普通参赛台吗？')) return
  await helpers.demoteHelper(h.userId)
}

onMounted(async () => {
  await helpers.loadPendingApplications()
  await helpers.loadReviewedApplications()
  await helpers.loadWhitelist()
  await helpers.loadHelperAccounts()
})
</script>

<style scoped>
.page-head { margin-bottom: 20px; }
.page-head h2 { margin: 0 0 4px; font-size: 22px; }
.page-desc { color: var(--text-muted); font-size: 14px; margin: 0; }

.section { margin-bottom: 20px; }
.section-title { margin: 0 0 6px; font-size: 16px; }
.section-desc { color: var(--text-muted); font-size: 13px; margin: 0 0 16px; }

/* ---- 折叠区块：与批量录入一致 ---- */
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

.callsign-cell { font-weight: 600; }
.ops { display: flex; gap: 8px; }

.review-badge { padding: 2px 8px; border-radius: 4px; font-size: 12px; font-weight: 600; }
.review-badge.is-approved { background: rgba(76, 175, 80, 0.16); color: #81c784; }
.review-badge.is-rejected { background: rgba(229, 57, 53, 0.16); color: #ef9a9a; }

.grant-form { display: flex; gap: 12px; margin-bottom: 8px; }
.grant-form input {
  flex: 1; max-width: 320px;
  padding: 9px 12px; border: 1px solid var(--border);
  border-radius: 8px; font-size: 14px;
}

.whitelist { margin-top: 16px; display: flex; flex-direction: column; gap: 10px; }
.wl-item {
  display: flex; align-items: center; gap: 12px;
  padding: 10px 14px; border: 1px solid var(--border); border-radius: 8px;
}
.wl-callsign { font-weight: 600; font-size: 15px; }
.wl-item .btn { margin-left: auto; }

/* 当前协助台 */
.helper-list { margin-top: 8px; display: flex; flex-direction: column; gap: 10px; }
.helper-item {
  display: flex; align-items: center; gap: 10px;
  padding: 10px 14px; border: 1px solid var(--border); border-radius: 8px;
  cursor: pointer;
  transition: border-color 0.15s, background 0.15s;
}
.helper-item.inactive { opacity: 0.72; }
.helper-dot {
  flex: none;
  width: 10px; height: 10px; border-radius: 50%;
  background: #6b7280;
  transition: background 0.15s;
}
.helper-dot.active { background: #4caf50; box-shadow: 0 0 6px rgba(76, 175, 80, 0.6); }
.helper-callsign { flex: 1; font-weight: 600; font-size: 15px; }
.helper-item.inactive .helper-callsign { color: var(--text-muted); }
.helper-del {
  flex: none;
  border: none; background: transparent;
  color: var(--text-muted);
  font-size: 16px; line-height: 1;
  cursor: pointer;
  padding: 2px 6px; border-radius: 4px;
  transition: color 0.15s, background 0.15s;
}
.helper-del:hover { color: #ef9a9a; background: rgba(229, 57, 53, 0.18); }

.empty { color: var(--text-muted); text-align: center; padding: 40px 0; font-size: 14px; }
.empty-hint { color: var(--text-muted); font-size: 14px; }

@media (max-width: 768px) {
  .grant-form { flex-direction: column; }
}
</style>
