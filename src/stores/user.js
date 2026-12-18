import { defineStore } from 'pinia'
import {
  pb, currentUser, isLive, refreshAuth, isAuthGone,
  scheduleAutoRefresh, stopAutoRefresh,
  loginByCallsign, register as pbReg, logout as pbLogout,
} from '../lib/pb'
import { normalizeCallsign } from '../lib/callsign'
import { MODES, BANDS } from '../lib/scoring'

const ALL_MODES = MODES.slice()
const ALL_BAND_KEYS = BANDS.map((b) => b.key)

/** 解析逗号分隔的偏好串：过滤非法 key、去重、保序；空串返回兜底全集 */
function parsePrefs(raw, validKeys, fallback) {
  const valid = new Set(validKeys)
  const seen = new Set()
  const out = []
  for (const k of String(raw || '').split(',')) {
    const key = k.trim()
    if (key && valid.has(key) && !seen.has(key)) {
      seen.add(key)
      out.push(key)
    }
  }
  return out.length ? out : fallback.slice()
}

/** 用户 / 登录态 */
export const useUser = defineStore('user', {
  state: () => ({
    ready: false,
    user: null,
    loading: false,
    error: '',
    sessionLost: null,
  }),
  getters: {
    logged: (s) => !!s.user,
    callsign: (s) => (s.user?.callsign || '').trim(),
    name: (s) => (s.user ? (s.user.callsign || s.user.name || '未登录') : '未登录'),
    /** 昵称原文（仅自己可见的显示名；区别于优先返回呼号的 name getter） */
    nickname: (s) => (s.user?.name || '').trim(),
    /** 是否正在用昵称替代呼号（开关开且昵称非空） */
    showNicknameActive: (s) =>
      !!(s.user?.show_nickname && (s.user?.name || '').trim()),
    /** 右上角展示名：开启「用昵称替代呼号」且昵称非空时显示昵称，否则显示呼号 */
    displayName: (s) => {
      if (!s.user) return '未登录'
      const call = (s.user.callsign || '').trim()
      if (s.user.show_nickname) {
        const nick = (s.user.name || '').trim()
        if (nick) return nick
      }
      return call || '未登录'
    },
    /** 当前用户角色：user / helper / admin（缺省视为 user） */
    role: (s) => s.user?.role || 'user',
    isAdmin: (s) => s.user?.role === 'admin',
    isHelper: (s) => s.user?.role === 'helper' || s.user?.role === 'admin',
    /** 录入偏好：模式 key 有序列表（空=全部） */
    prefModes: (s) => parsePrefs(s.user?.pref_modes, ALL_MODES, ALL_MODES),
    /** 录入偏好：波段 key 有序列表（空=全部） */
    prefBands: (s) => parsePrefs(s.user?.pref_bands, ALL_BAND_KEYS, ALL_BAND_KEYS),
  },
  actions: {
    init() {
      const hadToken = !!pb.authStore.token
      this.user = currentUser()
      this.ready = true
      pb.authStore.onChange(() => {
        this.user = currentUser()
        // 登录态变化时同步启停自动续期：有有效 token 就续期，没有就停
        if (isLive()) scheduleAutoRefresh()
        else stopAutoRefresh()
      })
      if (this.user) {
        this.verify()
      } else if (hadToken) {
        this.sessionLost = { ts: Date.now(), reason: '登录已过期，请重新登录' }
      }
    },

    async verify() {
      if (!isLive()) {
        this.dropSession(this.user ? '登录已过期，请重新登录' : '')
        return
      }
      try {
        await refreshAuth()
        this.user = currentUser()
        scheduleAutoRefresh()
      } catch (e) {
        if (isAuthGone(e, { selfRecord: true })) {
          this.dropSession('登录状态已失效，请重新登录')
        }
      }
    },

    dropSession(reason = '') {
      pbLogout()
      this.user = null
      this.sessionLost = reason ? { ts: Date.now(), reason } : null
      if (reason) this.error = reason
    },

    async login(callsign, password) {
      this.loading = true
      this.error = ''
      try {
        await loginByCallsign(normalizeCallsign(callsign), password)
        return true
      } catch (e) {
        this.error = translateErr(e)
        return false
      } finally {
        this.loading = false
      }
    },

    async register(callsign, password, name, email) {
      this.loading = true
      this.error = ''
      try {
        await pbReg(normalizeCallsign(callsign), password, name, email)
        return true
      } catch (e) {
        this.error = translateErr(e)
        return false
      } finally {
        this.loading = false
      }
    },

    /** 修改自己的密码：必须提供旧密码，成功后刷新登录态记录 */
    async changePassword(oldPassword, password) {
      if (!this.user?.id) throw new Error('未登录，无法修改密码')
      await pb.collection('users').update(this.user.id, {
        oldPassword,
        password,
        passwordConfirm: password,
      })
      await this.verify()
    },

    /** 发起邮箱变更：向新邮箱发送确认邮件 */
    async requestEmailChange(newEmail) {
      if (!this.user?.id) throw new Error('未登录，无法修改邮箱')
      await pb.collection('users').requestEmailChange(String(newEmail || '').trim().toLowerCase())
    },

    /** 找回密码：向注册邮箱发送重置链接 */
    async requestPasswordReset(email) {
      await pb.collection('users').requestPasswordReset(String(email || '').trim().toLowerCase())
    },

    /** 邮件链接里的 token + 新密码，完成密码重置 */
    async resetPassword(token, password) {
      await pb.collection('users').confirmPasswordReset(token, password, password)
    },

    /** 邮件链接里的 token + 当前密码，完成邮箱变更 */
    async confirmEmailChange(token, password) {
      await pb.collection('users').confirmEmailChange(token, password)
    },

    logout() {
      pbLogout()
      this.user = null
    },

    /**
     * 保存录入偏好（模式/波段的有序 key 列表）。
     * 传空数组 = 存空串（等价「显示全部」）。保存后刷新登录态记录，
     * 让 prefModes/prefBands getter 立即反映最新值，无需重新登录。
     */
    async savePrefs(modes, bands) {
      if (!this.user?.id) throw new Error('未登录，无法保存偏好')
      await pb.collection('users').update(this.user.id, {
        pref_modes: (modes || []).join(','),
        pref_bands: (bands || []).join(','),
      })
      await refreshAuth()
      this.user = currentUser()
    },

    /**
     * 保存昵称（仅用于显示，不影响通联记录归属——记录始终按不可变 id 关联）。
     * 传空串 = 清空昵称。保存后刷新登录态即时生效。
     */
    async saveName(name) {
      if (!this.user?.id) throw new Error('未登录，无法保存昵称')
      await pb.collection('users').update(this.user.id, {
        name: String(name || '').trim(),
      })
      await refreshAuth()
      this.user = currentUser()
    },

    /** 切换右上角是否用昵称替代呼号显示（bool），保存后即时生效 */
    async saveShowNickname(flag) {
      if (!this.user?.id) throw new Error('未登录，无法保存设置')
      await pb.collection('users').update(this.user.id, {
        show_nickname: !!flag,
      })
      await refreshAuth()
      this.user = currentUser()
    },
  },
})

function translateErr(e) {
  const msg = String(e?.message || e)
  const status = e?.status
  if (/Failed to authenticate|invalid login/i.test(msg)) return '呼号或密码不正确'
  if (status === 400) {
    const d = e?.data?.data
    if (d) {
      if (d.password) return /length/i.test(d.password.code || '')
        ? '密码长度不符合要求（至少 8 位）'
        : '密码不符合要求'
      if (d.oldPassword) return '当前密码不正确'
      if (d.email) return '邮箱格式不正确或已被使用'
      if (d.callsign) return '该呼号已被注册'
      return Object.entries(d)
        .map(([k, v]) => `${k}: ${v?.message || v?.code || v}`)
        .join('；')
    }
    return '提交的信息有误'
  }
  if (status === 404) return '要操作的记录不存在，可能已被删除'
  if (status === 401 || status === 403) return '登录状态已失效，请重新登录'
  if (!status) return '连接不上后端，请确认服务已启动'
  return msg
}
