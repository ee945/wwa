import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHistory } from 'vue-router'
import App from './App.vue'
import './styles/theme.css'
import { useUser } from './stores/user'
import { useEvents } from './stores/events'

import LoginView from './views/LoginView.vue'
import DashboardView from './views/DashboardView.vue'
import LogView from './views/LogView.vue'
import AssistView from './views/AssistView.vue'
import SettingsView from './views/SettingsView.vue'
import MeView from './views/MeView.vue'
import ReviewView from './views/ReviewView.vue'
import HistoryView from './views/HistoryView.vue'
import ResetPasswordView from './views/ResetPasswordView.vue'
import ConfirmEmailView from './views/ConfirmEmailView.vue'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/login', name: 'login', component: LoginView },
    { path: '/reset-password', name: 'reset-password', component: ResetPasswordView },
    { path: '/confirm-email', name: 'confirm-email', component: ConfirmEmailView },
    { path: '/', name: 'dashboard', component: DashboardView, meta: { auth: true } },
    { path: '/logs', name: 'logs', component: LogView, meta: { auth: true } },
    { path: '/assist', name: 'assist', component: AssistView, meta: { auth: true, helper: true } },
    { path: '/settings', name: 'settings', component: SettingsView, meta: { auth: true, admin: true } },
    { path: '/me', name: 'me', component: MeView, meta: { auth: true } },
    { path: '/review', name: 'review', component: ReviewView, meta: { auth: true, admin: true } },
    { path: '/history/:id', name: 'history', component: HistoryView, meta: { auth: true } },
  ],
})

const app = createApp(App)
const pinia = createPinia()
app.use(pinia)
app.use(router)

// 初始化用户 store
const user = useUser(pinia)
user.init()
const events = useEvents(pinia)

// 标记三个「需要当前活动」的页面
const needsCurrentEvent = new Set(['dashboard', 'logs', 'assist'])

// 路由守卫：未登录跳登录页；角色不足跳回首页；无当前活动时拦截实时战况/日志/协助
router.beforeEach(async (to) => {
  if (to.meta.auth && !user.logged) {
    return { name: 'login', query: { redirect: to.fullPath } }
  }
  if (to.meta.admin && !user.isAdmin) {
    return { name: 'dashboard' }
  }
  if (to.meta.helper && !user.isHelper) {
    return { name: 'dashboard' }
  }

  // 需要当前活动的页面：先确保 events 已加载，再判断
  if (needsCurrentEvent.has(to.name)) {
    if (!events.loaded) {
      await events.load()
    }
    // 无当前活动：这三个页面不可用
    if (!events.current) {
      // 首页落到「最新的往期活动」；日志/协助提示后跳回首页
      if (to.name === 'dashboard') {
        const latest = events.latestPastEvent
        if (latest) return { name: 'history', params: { id: latest.id } }
        return true // 无任何活动可看，放行到 dashboard（页面自身会提示空）
      }
      // logs / assist：弹提示并跳回首页
      window.alert('当前没有进行中的活动')
      const latest = events.latestPastEvent
      if (latest) return { name: 'history', params: { id: latest.id } }
      return { name: 'dashboard' }
    }
  }
})

app.mount('#app')
