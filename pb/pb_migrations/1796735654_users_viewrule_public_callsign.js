/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("users")

  // 放宽 viewRule：任何登录用户都能查看其他用户的记录，
  // 以便 wwa_logs 的 expand=user 能拿到呼号（callsign）用于排行/列表展示。
  // 密码/tokenKey 字段本身 hidden，不会外泄；email 在 WWA 场景下是呼号映射，无真实隐私。
  collection.viewRule = "@request.auth.id != \"\""

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("users")

  // 回滚：恢复仅本人可见
  collection.viewRule = "id = @request.auth.id"

  return app.save(collection)
})
