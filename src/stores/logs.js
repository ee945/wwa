import { defineStore } from 'pinia'
import { pb } from '../lib/pb'
import { aggregate, recordScore, dedupeRows, rowKey, BANDS, MODES, modePoints, achievementLevel } from '../lib/scoring'

/** WWA 通联日志（窄表：每行 = 一个 QSO） */
export const useLogs = defineStore('logs', {
  state: () => ({
    /** 窄表行（原始记录） */
    logs: [],
    loading: false,
    loaded: false,
    error: '',
    eventId: null,   // 当前筛选的活动 id（null 表示全部）
  }),
  getters: {
    /** 全站汇总（实时战况），内部按去重口径统计 */
    summary: (s) => aggregate(s.logs),
    /** 按呼号分组的排行（基于窄表行） */
    ranking() {
      const map = {}
      for (const row of this.logs) {
        const cs = row.user?.callsign || row.callsign || '未知'
        if (!map[cs]) map[cs] = { callsign: cs, qso: 0, score: 0 }
        map[cs].qso += 1
        map[cs].score += recordScore(row)
      }
      return Object.values(map).sort((a, b) => b.score - a.score)
    },
  },
  actions: {
    /** 加载全部日志（窄表行），供实时战况看板用 */
    async load() {
      this.loading = true
      this.error = ''
      try {
        const filter = this.eventId ? pb.filter('event = {:eventId}', { eventId: this.eventId }) : ''
        const records = await pb.collection('wwa_logs').getFullList({
          sort: '-date',
          filter,
          expand: 'user',
        })
        this.logs = records.map((r) => ({
          ...r,
          callsign: r.expand?.user?.callsign || '',
        }))
        this.loaded = true
      } catch (e) {
        this.error = translateErr(e)
      } finally {
        this.loading = false
      }
    },

    /**
     * 加载「本人」的日志（窄表行）。
     * 本人 = user 字段是本人的行（被协助者视角：别人帮我代的也算我的）。
     */
    async loadMine() {
      this.loading = true
      this.error = ''
      try {
        const me = pb.authStore.record.id
        const parts = [pb.filter('user = {:me}', { me })]
        if (this.eventId) {
          parts.push(pb.filter('event = {:eventId}', { eventId: this.eventId }))
        }
        const filter = parts.join(' && ')
        const records = await pb.collection('wwa_logs').getFullList({
          sort: '-date',
          filter,
          expand: 'user,by',
        })
        this.logs = records.map((r) => ({
          ...r,
          callsign: r.expand?.user?.callsign || '',
        }))
        this.loaded = true
      } catch (e) {
        this.error = translateErr(e)
      } finally {
        this.loading = false
      }
    },

    /** 切换到指定活动并重新加载 */
    async loadForEvent(eventId) {
      this.eventId = eventId || null
      this.loaded = false
      await this.load()
    },

    /** 仅设置当前筛选活动 id（不触发加载） */
    setEvent(eventId) {
      this.eventId = eventId || null
      this.loaded = false
    },

    /**
     * 统一录入动作（窄表版）：为归属用户（userId）批量写入一批 QSO 行。
     *
     * - userId：记录归属人（本人录入时 = 当前用户；协助台录入时 = 被协助者）
     * - by：录入者 id。空串 = 本人录入；否则 = 协助台 id
     * - payload：{ date, mode, band80..band10 }（各波段为换行呼号文本）
     *
     * 规则：逐呼号幂等写入——同一 user+event+date+mode+band+call 已存在则跳过，
     * 否则新建一行。返回 { added, skipped, total }。
     */
    async addRecordMerged(userId, payload, by) {
      if (!this.eventId) {
        throw new Error('未选择活动，无法新增记录')
      }
      const dateStr = String(payload.date || '').slice(0, 10)
      const mode = payload.mode

      // 本次要写入的窄表行（先本地去重）
      const incoming = []
      for (const band of BANDS) {
        const raw = payload[band.key] || ''
        const lines = raw.split('\n').map((s) => s.trim().toUpperCase()).filter(Boolean)
        for (const call of [...new Set(lines)]) {
          incoming.push({ user: userId, event: this.eventId, date: dateStr, mode, band: band.key, call, by: by || '' })
        }
      }

      if (incoming.length === 0) {
        return { added: 0, skipped: 0, total: 0 }
      }

      // 拉取该归属人 + 活动 + 模式 下已有的窄表行，用于去重判定
      const filter = [
        pb.filter('user = {:u}', { u: userId }),
        pb.filter('event = {:e}', { e: this.eventId }),
        pb.filter('mode = {:m}', { m: mode }),
      ].join(' && ')
      const existingRows = await pb.collection('wwa_logs').getFullList({ filter })
      const existingKeys = new Set(existingRows.map((r) => rowKey({
        user: r.user, event: r.event, date: String(r.date || '').slice(0, 10),
        mode: r.mode, band: r.band, call: r.call,
      })))

      let added = 0
      let skipped = 0
      for (const row of incoming) {
        const k = rowKey(row)
        if (existingKeys.has(k)) {
          skipped++
          continue
        }
        await pb.collection('wwa_logs').create({
          user: row.user,
          event: row.event,
          date: row.date,
          mode: row.mode,
          band: row.band,
          call: row.call,
          ...(row.by ? { by: row.by } : {}),
        })
        existingKeys.add(k)
        added++
      }

      await this.loadMine()
      return { added, skipped, total: added + skipped }
    },

    /**
     * 查重（只读）：判断一批呼号在「归属人 + 活动 + 日期 + 模式 + 波段」下是否已存在。
     * 去重口径与 addRecordMerged 完全一致（复用 rowKey），确保「验证」与「保存」是同一把尺子。
     * @param userId 归属人（本人 selfId / 被协助人 targetUserId）
     * @param payload { date, mode, band, calls }
     * @returns { existing: string[], fresh: string[] }
     */
    async checkExisting(userId, payload) {
      const date = String(payload.date || '').slice(0, 10)
      const mode = payload.mode
      const band = payload.band
      const calls = [...new Set(
        String(payload.calls || '').split('\n').map((s) => s.trim().toUpperCase()).filter(Boolean)
      )]
      if (!this.eventId || !userId || calls.length === 0) {
        return { existing: [], fresh: calls }
      }
      const filter = [
        pb.filter('user = {:u}', { u: userId }),
        pb.filter('event = {:e}', { e: this.eventId }),
        pb.filter('mode = {:m}', { m: mode }),
      ].join(' && ')
      const rows = await pb.collection('wwa_logs').getFullList({ filter })
      const existingKeys = new Set(rows.map((r) => rowKey({
        user: r.user, event: r.event, date: String(r.date || '').slice(0, 10),
        mode: r.mode, band: r.band, call: r.call,
      })))
      const existing = []
      const fresh = []
      for (const call of calls) {
        const k = rowKey({ user: userId, event: this.eventId, date, mode, band, call })
        ;(existingKeys.has(k) ? existing : fresh).push(call)
      }
      return { existing, fresh }
    },

    /** 更新单条窄表行 */
    async update(id, payload, silent = false) {
      const record = await pb.collection('wwa_logs').update(id, payload)
      if (!silent) await this.loadMine()
      return record
    },

    /** 删除单条窄表行 */
    async remove(id) {
      await pb.collection('wwa_logs').delete(id)
      await this.loadMine()
    },
  },
})

export function translateErr(e) {
  const msg = String(e?.message || e)
  const status = e?.status
  if (status === 400) return '提交的信息有误'
  if (status === 404) return '记录不存在，可能已被删除'
  if (status === 401 || status === 403) return '登录状态已失效，请重新登录'
  if (!status) return '连接不上后端，请确认服务已启动'
  return msg
}

export { aggregate, recordScore, dedupeRows, BANDS, MODES, modePoints, achievementLevel }
