import { defineStore } from 'pinia'
import { pb } from '../lib/pb'
import { normalizeCallsign } from '../lib/callsign'
import { useUser } from './user'

/**
 * 协助通联相关：授权关系、协助台白名单、协助台申请
 *
 * - helper_grants：被协助者(owner) → 协助台(helper) 的授权关系
 * - helper_whitelist：管理员预置的免审呼号名单
 * - helper_applications：参赛台申请成为协助台的记录
 */
export const useHelpers = defineStore('helpers', {
  state: () => ({
    /** 我（当前用户）能协助的呼号列表（我作为 helper 的授权） */
    myTargets: [],
    /** 我授权了哪些协助台（我作为 owner） */
    myHelpers: [],
    /** 我的协助台申请记录（单条，指向最新一条，兼容旧逻辑） */
    myApplication: null,
    /** 我的全部申请历史（按 created 倒序，含每次审核结果与时间） */
    myApplications: [],
    /** 管理员视角：待审核申请列表 */
    pendingApplications: [],
    /** 管理员视角：白名单 */
    whitelist: [],
    /** 管理员视角：当前协助台（role=helper 的用户） */
    helperAccounts: [],
    /** 管理员视角：已审核的申请历史（approved/rejected，含审核时间） */
    reviewedApplications: [],
    loading: false,
    error: '',
  }),
  actions: {
    /** 加载「我能协助谁」：查 helper_grants 中 helper=我的记录 */
    async loadMyTargets() {
      const records = await pb.collection('helper_grants').getFullList({
        filter: pb.filter('helper = {:me}', { me: pb.authStore.record.id }),
        expand: 'owner',
      })
      this.myTargets = records.map((r) => ({
        grantId: r.id,
        userId: r.owner,
        callsign: r.expand?.owner?.callsign || '',
        // 老数据（字段上线前）视为生效；owner 临时暂停后为 false
        active: r.active !== false,
      }))
    },

    /** 加载「谁在协助我」：查 helper_grants 中 owner=我的记录 */
    async loadMyHelpers() {
      const records = await pb.collection('helper_grants').getFullList({
        filter: pb.filter('owner = {:me}', { me: pb.authStore.record.id }),
        expand: 'helper',
      })
      this.myHelpers = records.map((r) => ({
        grantId: r.id,
        userId: r.helper,
        callsign: r.expand?.helper?.callsign || '',
        role: r.expand?.helper?.role || 'user',
        active: r.active !== false,
      }))
    },

    /** 加载我全部的协助台申请历史（按 created 倒序） */
    async loadMyApplication() {
      try {
        const records = await pb.collection('helper_applications').getFullList({
          filter: pb.filter('user = {:me}', { me: pb.authStore.record.id }),
          sort: '-created',
        })
        this.myApplications = records
        this.myApplication = records[0] || null
      } catch {
        this.myApplications = []
        this.myApplication = null
      }
    },

    /**
     * 申请成为协助台。
     * 白名单判定完全交给服务端 hook（pb_hooks/wwa_helper_whitelist.pb.js）：
     * 客户端不读白名单表（无权限）、也不改自己的 role（updateRule 已禁止）。
     * 命中白名单时，服务端会在创建申请时直接置 approved 并赋予 helper 角色，
     * 因此 create 返回的 status 即为最终结果。
     * 返回：{ inWhitelist, approved, application }
     */
    async applyForHelper() {
      const me = pb.authStore.record

      // 1. 若已有 pending 申请，直接返回（避免重复提交）
      if (this.myApplication && this.myApplication.status === 'pending') {
        return { inWhitelist: false, approved: false, application: this.myApplication, alreadyPending: true }
      }

      // 2. 提交申请；status 由服务端钩子决定（白名单命中 → approved）
      const application = await pb.collection('helper_applications').create({
        user: me.id,
        status: 'pending',
      })

      // 3. 刷新申请历史；白名单命中时 role 已被服务端改好，需刷新登录态
      await this.loadMyApplication()
      const approved = application.status === 'approved'
      if (approved) {
        await useUser().verify()
      }
      return { inWhitelist: approved, approved, application }
    },

    /** 管理员：删除一条已审核记录（仅清理历史记录，不影响用户当前角色） */
    async removeReviewedApplication(appId) {
      await pb.collection('helper_applications').delete(appId)
      await this.loadReviewedApplications()
    },

    /** 管理员：加载待审核申请 */
    async loadPendingApplications() {
      const records = await pb.collection('helper_applications').getFullList({
        filter: 'status = "pending"',
        sort: '-created',
        expand: 'user',
      })
      this.pendingApplications = records.map((r) => ({
        id: r.id,
        userId: r.user,
        callsign: r.expand?.user?.callsign || '',
        created: r.created,
      }))
    },

    /** 管理员：加载已审核的申请历史（通过/拒绝，含审核时间） */
    async loadReviewedApplications() {
      const records = await pb.collection('helper_applications').getFullList({
        filter: 'status = "approved" || status = "rejected"',
        sort: '-reviewed_at',
        expand: 'user',
      })
      this.reviewedApplications = records.map((r) => ({
        id: r.id,
        userId: r.user,
        callsign: r.expand?.user?.callsign || '',
        status: r.status,
        created: r.created,
        reviewed_at: r.reviewed_at,
      }))
    },

    /** 管理员：审核申请（通过/拒绝），写入审核时间 */
    async reviewApplication(appId, approve) {
      const app = await pb.collection('helper_applications').update(appId, {
        status: approve ? 'approved' : 'rejected',
        reviewed_at: new Date().toISOString(),
      })
      if (approve) {
        // 通过后把申请人 role 设为 helper，并默认激活
        const target = this.pendingApplications.find((a) => a.id === appId)
        if (target?.userId) {
          await pb.collection('users').update(target.userId, { role: 'helper', helper_active: true })
        }
      }
      await this.loadPendingApplications()
      await this.loadReviewedApplications()
      return app
    },

    /** 管理员：加载白名单 */
    async loadWhitelist() {
      const records = await pb.collection('helper_whitelist').getFullList({ sort: 'callsign' })
      this.whitelist = records
    },

    /** 管理员：加载当前协助台（role=helper 的用户），含激活状态 */
    async loadHelperAccounts() {
      const records = await pb.collection('users').getFullList({
        filter: pb.filter('role = "helper"'),
        sort: 'callsign',
      })
      this.helperAccounts = records.map((r) => ({
        userId: r.id,
        callsign: r.callsign || '',
        active: r.helper_active !== false,
      }))
    },

    /** 管理员：切换协助台激活状态（绿↔灰） */
    async toggleHelperActive(userId, active) {
      await pb.collection('users').update(userId, { helper_active: active })
      const item = this.helperAccounts.find((a) => a.userId === userId)
      if (item) item.active = active
    },

    /** 管理员：删除协助台资格，降为普通参赛台（role=user，清激活标记） */
    async demoteHelper(userId) {
      await pb.collection('users').update(userId, { role: 'user', helper_active: false })
      this.helperAccounts = this.helperAccounts.filter((a) => a.userId !== userId)
    },

    /** 管理员：添加白名单呼号 */
    async addWhitelist(callsign) {
      const record = await pb.collection('helper_whitelist').create({
        callsign: normalizeCallsign(callsign).toUpperCase(),
      })
      await this.loadWhitelist()
      return record
    },

    /** 管理员：移除白名单呼号 */
    async removeWhitelist(id) {
      await pb.collection('helper_whitelist').delete(id)
      await this.loadWhitelist()
    },

    /** 被协助者：添加协助台授权（校验对方是 helper） */
    async grantHelper(callsign) {
      const cs = normalizeCallsign(callsign).toUpperCase()
      // 1. 找到该呼号的用户
      const users = await pb.collection('users').getFullList({
        filter: pb.filter('callsign = {:c}', { c: cs }),
      })
      if (users.length === 0) {
        throw new Error('未找到呼号 ' + cs + ' 的账号')
      }
      const target = users[0]
      // 2. 校验对方是协助台
      if (target.role !== 'helper' && target.role !== 'admin') {
        throw new Error('对方「' + cs + '」不是协助台，无法授权代通联')
      }
      // 3. 创建授权（默认生效）
      const record = await pb.collection('helper_grants').create({
        owner: pb.authStore.record.id,
        helper: target.id,
        active: true,
      })
      await this.loadMyHelpers()
      return record
    },

    /**
     * 被协助者：切换某条授权的暂停状态（active=false 时协助台无法对本呼号操作）。
     * updateRule 允许 owner 或 helper 修改，这里由 owner 在「用户设置」里调用。
     */
    async toggleGrantActive(grantId, active) {
      await pb.collection('helper_grants').update(grantId, { active: !!active })
      await this.loadMyHelpers()
    },

    /** 被协助者：移除协助台授权 */
    async revokeHelper(grantId) {
      await pb.collection('helper_grants').delete(grantId)
      await this.loadMyHelpers()
    },
  },
})
