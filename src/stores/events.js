import { defineStore } from 'pinia'
import { pb, isLive } from '../lib/pb'

/** WWA 活动（每场活动一个，含起止日期和波段显隐配置） */
export const useEvents = defineStore('events', {
  state: () => ({
    events: [],
    loading: false,
    loaded: false,
    error: '',
  }),
  getters: {
    /** 当前活动：由管理员通过 is_current 标记（全局唯一） */
    current() {
      return this.events.find((e) => e.is_current) || null
    },
    /** 当前活动的 id */
    currentId() {
      return this.current?.id || null
    },
    /** 往期/非当前活动列表 */
    pastEvents() {
      return this.events.filter((e) => !e.is_current)
    },
    /** 最新的往期活动：按结束日期倒序（最近结束的排最前），无则返回 null */
    latestPastEvent() {
      const list = this.events
        .filter((e) => !e.is_current)
        .sort((a, b) => String(b.end_date || '').localeCompare(String(a.end_date || '')))
      return list[0] || null
    },
    /** 当前活动隐藏的波段 key 集合 */
    hiddenBands() {
      const raw = this.current?.hidden_bands || ''
      return new Set(raw.split(',').map((s) => s.trim()).filter(Boolean))
    },
    /** 当前活动的主控台呼号（activator）列表（规范化大写、去重；空数组 = 未配置） */
    activators() {
      const raw = this.current?.activator || ''
      const seen = new Set()
      const list = []
      for (const part of raw.split(/[\s,，;；]+/)) {
        const cs = part.trim().toUpperCase()
        if (cs && !seen.has(cs)) {
          seen.add(cs)
          list.push(cs)
        }
      }
      return list
    },
    /** 当前活动是否锁定 */
    isLocked() {
      return !!this.current?.locked
    },
    /** 当前活动是否按 UTC 时间计日期（缺省按 UTC，即视为 true） */
    useUtc() {
      return this.current?.use_utc !== false
    },
  },
  actions: {
    async load() {
      this.loading = true
      this.error = ''
      try {
        const records = await pb.collection('events').getFullList({ sort: 'start_date' })
        this.events = records
        this.loaded = true
      } catch (e) {
        this.error = translateErr(e)
      } finally {
        this.loading = false
      }
    },

    async create(payload) {
      const record = await pb.collection('events').create(payload)
      await this.load()
      return record
    },

    async update(id, payload) {
      const record = await pb.collection('events').update(id, payload)
      await this.load()
      return record
    },

    /** 锁定/解锁活动 */
    async setLock(id, locked) {
      const record = await pb.collection('events').update(id, { locked })
      await this.load()
      return record
    },

    /** 设为当前活动：先取消其他活动的标记，再标记目标 */
    async setCurrent(id) {
      // 取消所有其他活动的 is_current
      const others = this.events.filter((e) => e.id !== id && e.is_current)
      for (const e of others) {
        await pb.collection('events').update(e.id, { is_current: false })
      }
      const record = await pb.collection('events').update(id, { is_current: true })
      await this.load()
      return record
    },

    /**
     * 写入前校验「当前活动」是否被管理员切换。
     * 回源拉取最新活动列表并同步本地状态：
     * - 当前活动 id 与页面进入时一致 → 返回 true，允许继续写入；
     * - 已被切换/取消 → 弹提示并刷新页面（刷新后按新活动重新加载），返回 false 中止本次写入。
     * 请求失败会抛出，由调用方显示错误。
     */
    async verifyCurrentOrReload() {
      const previousId = this.currentId
      const records = await pb.collection('events').getFullList({ sort: 'start_date' })
      this.events = records
      this.loaded = true
      if (this.currentId === previousId) return true
      const next = this.current
      window.alert(
        next
          ? `当前活动已切换为「${next.name}」，页面将刷新并切换到新活动。`
          : '当前活动已被取消，页面将刷新。'
      )
      window.location.reload()
      return false
    },

    /** 取消当前活动：把当前活动（若有）的 is_current 置为 false，进入「无当前活动」状态 */
    async unsetCurrent() {
      const current = this.events.find((e) => e.is_current)
      if (!current) return
      await pb.collection('events').update(current.id, { is_current: false })
      await this.load()
    },

    async remove(id) {
      await pb.collection('events').delete(id)
      await this.load()
    },
  },
})

function translateErr(e) {
  const msg = String(e?.message || e)
  const status = e?.status
  if (status === 400) return '提交的信息有误'
  if (status === 404) return '记录不存在，可能已被删除'
  if (status === 401 || status === 403) return '登录状态已失效，请重新登录'
  if (!status) return '连接不上后端，请确认服务已启动'
  return msg
}
