<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-logo">W</div>
      <h1>WWA 通联日志</h1>
      <p class="subtitle">World Wide Award · 业余无线电活动日志</p>

      <div v-if="mode !== 'forgot'" class="tabs">
        <button
          :class="['tab', { active: mode === 'login' }]"
          @click="switchMode('login')"
        >登录</button>
        <button
          :class="['tab', { active: mode === 'register' }]"
          @click="switchMode('register')"
        >注册</button>
      </div>

      <form @submit.prevent="submit">
        <template v-if="mode !== 'forgot'">
          <div class="form-field">
            <label>呼号</label>
            <input
              v-model="callsign"
              type="text"
              placeholder="例如 BA4ABC"
              autocomplete="username"
              @input="callsign = sanitizeCallsignInput(callsign)"
            />
            <div v-if="csError" class="error-text">{{ csError }}</div>
          </div>

          <div v-if="mode === 'register'" class="form-field">
            <label>邮箱</label>
            <input
              v-model="email"
              type="email"
              placeholder="用于找回密码"
              autocomplete="email"
            />
          </div>

          <div v-if="mode === 'register'" class="form-field">
            <label>昵称（选填）</label>
            <input v-model="name" type="text" placeholder="例如 老王" />
          </div>

          <div class="form-field">
            <label>密码</label>
            <input
              v-model="password"
              type="password"
              placeholder="至少 8 位"
              :autocomplete="mode === 'register' ? 'new-password' : 'current-password'"
            />
          </div>
          <button
            v-if="mode === 'login'"
            type="button"
            class="link-btn"
            @click="switchMode('forgot')"
          >忘记密码？</button>

          <div v-if="mode === 'register'" class="form-field">
            <label>确认密码</label>
            <input
              v-model="password2"
              type="password"
              placeholder="再次输入密码"
              autocomplete="new-password"
            />
          </div>
        </template>

        <template v-else>
          <p class="forgot-desc">输入注册时填写的邮箱，我们会发送重置密码链接。</p>
          <div class="form-field">
            <label>邮箱</label>
            <input
              v-model="email"
              type="email"
              placeholder="例如 you@example.com"
              autocomplete="email"
            />
          </div>
          <button type="button" class="link-btn" @click="switchMode('login')">返回登录</button>
        </template>

        <div v-if="user.error" class="error-text form-error">{{ user.error }}</div>
        <div v-if="formMsg" class="form-msg">{{ formMsg }}</div>

        <button class="btn btn-block" type="submit" :disabled="user.loading">
          {{ submitLabel }}
        </button>
      </form>

      <p v-if="user.sessionLost" class="session-tip">{{ user.sessionLost.reason }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref, computed } from 'vue'
import { useUser } from '../stores/user'
import { useRouter, useRoute } from 'vue-router'
import { callsignProblem, normalizeCallsign, sanitizeCallsignInput } from '../lib/callsign'

const user = useUser()
const router = useRouter()
const route = useRoute()

const mode = ref('login')
const callsign = ref('')
const email = ref('')
const name = ref('')
const password = ref('')
const password2 = ref('')
const csError = ref('')
const formMsg = ref('')

const submitLabel = computed(() => {
  if (mode.value === 'forgot') return '发送重置邮件'
  if (mode.value === 'register') return '注册并登录'
  return '登录'
})

function switchMode(next) {
  mode.value = next
  user.error = ''
  formMsg.value = ''
  csError.value = ''
}

async function submit() {
  csError.value = ''
  formMsg.value = ''

  if (mode.value === 'forgot') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
      user.error = '请填写有效的邮箱地址'
      return
    }
    try {
      await user.requestPasswordReset(email.value)
      formMsg.value = '如果邮箱已注册，重置链接已发送，请查收邮件。'
    } catch (e) {
      user.error = e?.message || '发送失败，请稍后重试'
    }
    return
  }

  csError.value = callsignProblem(callsign.value)
  if (csError.value) return

  if (mode.value === 'register') {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) {
      user.error = '请填写有效的邮箱地址'
      return
    }
    if (password.value.length < 8) {
      user.error = '密码长度至少 8 位'
      return
    }
    if (password.value !== password2.value) {
      user.error = '两次输入的密码不一致'
      return
    }
    const ok = await user.register(
      normalizeCallsign(callsign.value), password.value, name.value, email.value
    )
    if (ok) router.push(route.query.redirect || '/')
  } else {
    const ok = await user.login(normalizeCallsign(callsign.value), password.value)
    if (ok) router.push(route.query.redirect || '/')
  }
}
</script>

<style scoped>
.login-page {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.login-card {
  width: 100%;
  max-width: 400px;
  background: var(--bg-card);
  border-radius: 16px;
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.5);
  padding: 36px 32px;
  text-align: center;
}

.login-logo {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background: var(--primary);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 30px;
  font-weight: 800;
  margin: 0 auto 16px;
}

h1 {
  font-size: 22px;
  margin: 0 0 4px;
}

.subtitle {
  color: var(--text-muted);
  font-size: 13px;
  margin: 0 0 24px;
}

.tabs {
  display: flex;
  gap: 4px;
  background: var(--bg);
  border-radius: 10px;
  padding: 4px;
  margin-bottom: 20px;
}

.tab {
  flex: 1;
  padding: 8px;
  border: none;
  background: transparent;
  border-radius: 8px;
  font-size: 14px;
  color: var(--text-muted);
  font-weight: 500;
}

.tab.active {
  background: var(--bg-card-2);
  color: var(--text);
  box-shadow: var(--shadow);
  font-weight: 600;
}

.form-field {
  text-align: left;
}

.btn-block {
  width: 100%;
  padding: 11px;
  font-size: 15px;
}

.form-error {
  text-align: left;
  margin-bottom: 12px;
}

.link-btn {
  display: inline-block;
  border: none;
  background: transparent;
  color: var(--primary);
  font-size: 13px;
  padding: 0;
  margin: -4px 0 14px;
  cursor: pointer;
}
.link-btn:hover { text-decoration: underline; }
.forgot-desc { color: var(--text-muted); font-size: 13px; margin: 0 0 18px; line-height: 1.6; }
.form-msg { color: var(--primary); font-size: 13px; margin: 0 0 12px; text-align: left; line-height: 1.6; }

.session-tip {
  color: var(--warning);
  font-size: 13px;
  margin-top: 16px;
}
</style>
