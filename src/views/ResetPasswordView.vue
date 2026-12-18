<template>
  <div class="login-page">
    <div class="login-card">
      <div class="login-logo">W</div>
      <h1>重置密码</h1>
      <p class="subtitle">设置新的 WWA 通联日志账号密码</p>

      <div v-if="done" class="done-box">
        <p>密码已重置，请使用新密码登录。</p>
        <router-link to="/login" class="btn btn-block">前往登录</router-link>
      </div>

      <form v-else @submit.prevent="submit">
        <div class="form-field">
          <label>新密码</label>
          <input
            v-model="password"
            type="password"
            placeholder="至少 8 位"
            autocomplete="new-password"
          />
        </div>
        <div class="form-field">
          <label>确认新密码</label>
          <input
            v-model="password2"
            type="password"
            placeholder="再次输入新密码"
            autocomplete="new-password"
          />
        </div>
        <div v-if="error" class="error-text">{{ error }}</div>
        <button class="btn btn-block" type="submit" :disabled="busy">
          {{ busy ? '提交中…' : '确认重置' }}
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
const password2 = ref('')
const error = ref('')
const busy = ref(false)
const done = ref(false)

onMounted(() => {
  if (!route.query.token) error.value = '重置链接无效或已过期，请重新申请。'
})

async function submit() {
  error.value = ''
  if (!route.query.token) return
  if (password.value.length < 8) {
    error.value = '密码长度至少 8 位'
    return
  }
  if (password.value !== password2.value) {
    error.value = '两次输入的密码不一致'
    return
  }
  busy.value = true
  try {
    await user.resetPassword(String(route.query.token), password.value)
    user.logout()
    done.value = true
  } catch (e) {
    error.value = e?.message || '重置失败，链接可能已过期'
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
