<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-logo">W</div>
      <h1>WWA 通联日志</h1>
      <p class="subtitle">World Wide Award · 业余无线电活动日志</p>

      <div class="tabs">
        <button
          :class="['tab', { active: mode === 'login' }]"
          @click="mode = 'login'"
        >登录</button>
        <button
          :class="['tab', { active: mode === 'register' }]"
          @click="mode = 'register'"
        >注册</button>
      </div>

      <form @submit.prevent="submit">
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
          <label>昵称（选填）</label>
          <input v-model="name" type="text" placeholder="例如 老王" />
        </div>

        <div class="form-field">
          <label>密码</label>
          <input
            v-model="password"
            type="password"
            placeholder="至少 8 位"
            autocomplete="current-password"
          />
        </div>

        <div v-if="mode === 'register'" class="form-field">
          <label>确认密码</label>
          <input
            v-model="password2"
            type="password"
            placeholder="再次输入密码"
            autocomplete="new-password"
          />
        </div>

        <div v-if="user.error" class="error-text form-error">{{ user.error }}</div>

        <button class="btn btn-block" type="submit" :disabled="user.loading">
          {{ user.loading ? '处理中…' : (mode === 'login' ? '登录' : '注册并登录') }}
        </button>
      </form>

      <p v-if="user.sessionLost" class="session-tip">{{ user.sessionLost.reason }}</p>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'
import { useUser } from '../stores/user'
import { useRouter, useRoute } from 'vue-router'
import { callsignProblem, normalizeCallsign, sanitizeCallsignInput } from '../lib/callsign'

const user = useUser()
const router = useRouter()
const route = useRoute()

const mode = ref('login')
const callsign = ref('')
const name = ref('')
const password = ref('')
const password2 = ref('')
const csError = ref('')

async function submit() {
  csError.value = callsignProblem(callsign.value)
  if (csError.value) return

  if (mode.value === 'register') {
    if (password.value.length < 8) {
      user.error = '密码长度至少 8 位'
      return
    }
    if (password.value !== password2.value) {
      user.error = '两次输入的密码不一致'
      return
    }
    const ok = await user.register(normalizeCallsign(callsign.value), password.value, name.value)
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

.session-tip {
  color: var(--warning);
  font-size: 13px;
  margin-top: 16px;
}
</style>
