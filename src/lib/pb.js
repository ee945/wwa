import PocketBase from 'pocketbase'

// 生产由 nginx 把 /pb 反代到 PocketBase；开发由 vite proxy 转发
export const pb = new PocketBase(
  import.meta.env.VITE_PB_URL || `${location.origin}/pb`
)

pb.autoCancellation(false)

/** 解析 token 的过期时间（毫秒）。解析不出来返回 0，交给服务端裁定 */
function tokenExpiry() {
  const t = pb.authStore.token
  if (!t) return 0
  try {
    const seg = t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = seg + '='.repeat((4 - (seg.length % 4)) % 4)
    return (JSON.parse(atob(padded)).exp || 0) * 1000
  } catch {
    return 0
  }
}

/**
 * 登录态是否「看起来还有效」。
 * SDK 自带的 authStore.isValid 只判断 token 非空、不校验 exp，
 * 这里补上过期判断，留 30 秒余量避免边界抖动。
 */
export const isLive = () => {
  const s = pb.authStore
  if (!s.token || !s.record) return false
  const exp = tokenExpiry()
  return exp ? exp - Date.now() > 30_000 : true
}

/** 当前登录用户，未登录或登录态已失效时返回 null */
export const currentUser = () => (isLive() ? pb.authStore.record : null)
export const isLogin = () => isLive()

/** 向服务端确认登录态仍然成立 */
export async function refreshAuth() {
  return pb.collection('users').authRefresh()
}

// ---- 登录态自动续期 ----
// 避免并发刷新：多个触发点（定时器 / 页面恢复）共享同一个进行中的刷新 Promise。
let refreshPromise = null

/** 刷新登录态（带去重）。成功返回 token，失败抛出原始错误。 */
export function refreshAuthOnce() {
  if (!refreshPromise) {
    refreshPromise = refreshAuth()
      .then((d) => {
        refreshPromise = null
        return d
      })
      .catch((e) => {
        refreshPromise = null
        throw e
      })
  }
  return refreshPromise
}

let refreshTimer = null

/** 计算下次应触发续期的时间点（毫秒时间戳）。到期前 1/4 有效期、且至少提前 60 秒。 */
function nextRefreshAt() {
  const exp = tokenExpiry()
  if (!exp) return 0
  const now = Date.now()
  const total = exp - now
  if (total <= 0) return 0
  // 提前量：取「剩余有效期的 1/4」和「60 秒」的较大值
  const lead = Math.max(total / 4, 60_000)
  return exp - lead
}

/** 安排一次自动续期。token 有效时在到期前触发；触发后再调度下一次。 */
export function scheduleAutoRefresh() {
  if (refreshTimer) {
    clearTimeout(refreshTimer)
    refreshTimer = null
  }
  const at = nextRefreshAt()
  if (!at) return
  const delay = Math.max(0, at - Date.now())
  refreshTimer = setTimeout(async () => {
    try {
      await refreshAuthOnce()
      // 续期成功后，按新 token 重新调度
      scheduleAutoRefresh()
    } catch {
      // 刷新失败（多半是已彻底过期/网络问题），交给下次请求或 verify() 兜底
    }
  }, delay)
}

/** 停止自动续期（登出时调用）。 */
export function stopAutoRefresh() {
  if (refreshTimer) {
    clearTimeout(refreshTimer)
    refreshTimer = null
  }
}

/** 判断错误是否意味着「登录态没了」 */
export function isAuthGone(e, { selfRecord = false } = {}) {
  const s = e?.status
  if (s === 401 || s === 403) return true
  return s === 404 && selfRecord
}

/**
 * 登录：默认用呼号，也接受真实邮箱（输入含 @ 时）。
 *
 * 历史版本把「呼号@wwa.local」当作登录邮箱；现在邮箱改为用户真实地址，
 * 呼号登录由 PB 服务端钩子 wwa_callsign_auth.pb.js 按 callsign 字段解析。
 * 这样老账号（仍是 @wwa.local 假邮箱）和新账号（真实邮箱）都能用呼号登录。
 */
export async function loginByCallsign(callsignOrEmail, password) {
  const identity = String(callsignOrEmail || '').trim()
  const authIdentity = identity.includes('@') ? identity.toLowerCase() : identity.toUpperCase()
  await pb.collection('users').authWithPassword(authIdentity, password)
  return pb.authStore.record
}

/** 注册：呼号 + 真实邮箱 + 密码（邮箱用于找回密码） */
export async function register(callsign, password, name, email) {
  await pb.collection('users').create({
    email: String(email || '').trim().toLowerCase(),
    password,
    passwordConfirm: password,
    callsign: callsign.toUpperCase(),
    name: name || callsign.toUpperCase(),
  })
  return loginByCallsign(callsign, password)
}

export function logout() {
  stopAutoRefresh()
  pb.authStore.clear()
}

// ---- 页面从后台切回前台时的兜底续期 ----
// 后台标签页的定时器可能被浏览器节流，切回前台时主动补一次检查，
// 若 token 已接近过期则立即刷新，避免恢复使用瞬间遇到 401。
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return
    if (!pb.authStore.token) return
    if (isLive()) {
      // 仍有效：按最新 token 重排定时器（覆盖后台期间可能错过的续期点）
      scheduleAutoRefresh()
    } else {
      // 已过期：尝试静默续期，续不上就交给 verify()/请求层兜底
      refreshAuthOnce().catch(() => {})
    }
  })
}
