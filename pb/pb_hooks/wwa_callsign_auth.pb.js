/// <reference path="../pb_data/types.d.ts" />

// WWA 登录兼容层：账号邮箱改为真实邮箱后，仍允许用呼号登录。
//
// PocketBase 的 authWithPassword 默认只能按 email / username 查找账号，
// 而本站用户习惯用呼号登录。这里在「按密码认证」的请求钩子里补一步：
// 当 PB 没找到 identity 对应的账号时，把 identity 当作呼号查 users.callsign，
// 找到后赋回 e.record，PB 会继续用提交的密码校验这条记录。
//
// 注意：
// - 含 @ 的 identity 按邮箱处理，不进入呼号查找；
// - 呼号统一去空白、转大写，与前端 normalizeCallsign 保持一致；
// - 迁移已给 callsign 加唯一索引，避免一个呼号命中多个账号。

onRecordAuthWithPasswordRequest((e) => {
  if (e.record) return e.next()

  const identity = String(e.identity || '').replace(/\s+/g, '').toUpperCase()
  if (!identity || identity.includes('@')) return e.next()

  try {
    const hits = e.app.findRecordsByFilter(
      'users',
      'callsign = {:cs}',
      '',
      1,
      0,
      { cs: identity }
    )
    if (hits.length) e.record = hits[0]
  } catch (err) {
    // 查询失败就交给 PB 原流程返回认证失败，不暴露内部错误
  }

  e.next()
}, 'users')
