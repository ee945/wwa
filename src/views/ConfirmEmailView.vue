<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-logo">W</div>
      <h1>确认新邮箱</h1>
      <p class="subtitle">输入当前账号密码，完成邮箱变更</p>

      <div v-if="done" class="done-box">
        <p>邮箱已更新，请使用呼号和新邮箱登录。</p>
        <router-link to="/login" class="btn btn-block">前往登录</router-link>
      </div>

      <form v-else @submit.prevent="submit">
        <div class="form-field">
          <label>账号密码</label>
          <input
            v-model="password"
            type="password"
            placeholder="当前登录密码"
            autocomplete="current-password"
          />
        </div>
        <div v-if="error" class="error-text">{{ error }}</div>
        <button class="btn btn-block" type="submit" :disabled="busy">
          {{ busy ? '提交中…' : '确认变更' }}
        </button>
        <router-link to="/login" class="back-link">返回登录</router-link>
      </form>
    </div>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { useUser } from '../stores/user'

const route = useRoute()
const user = useUser()

const password = ref('')
const error = ref('')
const busy = ref(false)
const done = ref(false)

onMounted(() => {
  if (!route.query.token) error.value = '确认链接无效或已过期，请重新申请。'
})

async function submit() {
  error.value = ''
  if (!route.query.token) return
  if (!password.value) {
    error.value = '请输入账号密码'
    return
  }
  busy.value = true
  try {
    await user.confirmEmailChange(String(route.query.token), password.value)
    user.logout()
    done.value = true
  } catch (e) {
    error.value = e?.message || '确认失败，链接可能已过期'
  } finally {
    busy.value = false
  }
}
</script>

<style scoped>
.login-page { min-height: 100vh; display: flex; align-items: center; justify-content: center; padding: 20px; }
.login-card { width: 100%; max-width: 400px; background: var(--bg-card); border-radius: 16px; box-shadow: 0 4px 20px rgba(0,0,0,.5); padding: 36px 32px; text-align: center; }
.login-logo { width: 56px; height: 56px; border-radius: 14px; background: var(--primary); color: #fff; display: flex; align-items: center; justify-content: center; font-size: 30px; font-weight: 800; margin: 0 auto 16px; }
h1 { font-size: 22px; margin: 0 0 4px; }
.subtitle { color: var(--text-muted); font-size: 13px; margin: 0 0 24px; }
.form-field { text-align: left; margin-bottom: 12px; }
.form-field label { display: block; font-size: 13px; font-weight: 600; color: var(--text-muted); margin-bottom: 6px; }
.form-field input { width: 100%; box-sizing: border-box; padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--bg-card-2); color: var(--text); font-size: 14px; }
.btn-block { width: 100%; padding: 11px; font-size: 15px; margin-top: 8px; }
.back-link { display: inline-block; margin-top: 16px; font-size: 13px; color: var(--primary); text-decoration: none; }
.done-box p { color: var(--text-muted); font-size: 14px; }
</style>
