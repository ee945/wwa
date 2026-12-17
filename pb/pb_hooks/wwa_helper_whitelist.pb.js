/// <reference path="../pb_data/types.d.ts" />

// WWA 协助台白名单：服务端自动生效
//
// 背景：helper_whitelist 的 listRule/viewRule 是 admin-only，普通用户读不到，
// 因此「让申请者自己查白名单决定是否 approved」永远失败。改为在申请创建的
// 服务端请求钩子里判定：命中白名单的呼号，申请直接 approved 并当场赋予 helper 角色。
//
// 用 onRecordCreateRequest（写库前）而非 AfterCreateSuccess：
//   1. 写库前就能把 status 定成 approved，不出现「先 pending 再改」的中间态；
//   2. 仍在请求事务内，赋角色失败会连同申请一起回滚，不会出现「有申请没权限」。
// e.app.saveNoValidate 是服务端 model 层保存，不触发 users 的 Request 钩子，
// 也不受 updateRule 约束，因此不会被"禁止改 role"的规则拦下。

onRecordCreateRequest((e) => {
  const app = e.app
  const rec = e.record

  // 只处理 helper_applications（tag 已限定，这里再取字段）
  const userId = rec.get("user")
  if (!userId) {
    return e.next()
  }

  try {
    // 1. 取申请人呼号（服务端特权查询，绕过 listRule）
    const user = app.findRecordById("_pb_users_auth_", userId)
    const callsign = String(user.get("callsign") || "").trim().toUpperCase()

    // 2. 查白名单是否存在该呼号（大小写不敏感：白名单存入时已 toUpperCase）
    let inWhitelist = false
    if (callsign) {
      const hits = app.findRecordsByFilter(
        "helper_whitelist",
        "callsign = {:cs}",
        "",
        1,
        0,
        { cs: callsign }
      )
      inWhitelist = hits.length > 0
    }

    // 3. 命中白名单：写库前把状态定为 approved，并记录审核时间
    if (inWhitelist) {
      rec.set("status", "approved")
      rec.set("reviewed_at", new Date().toISOString())

      // 4. 服务端直接赋予协助台角色（model 层保存，绕过 updateRule）
      user.set("role", "helper")
      user.set("helper_active", true)
      app.saveNoValidate(user)
    }
  } catch (err) {
    // 钩子内异常不要吞掉导致申请静默失败：抛错让整个 create 回滚并暴露问题
    throw new BadRequestError("白名单校验失败：" + (err && err.message ? err.message : err))
  }

  e.next()
}, "helper_applications")
