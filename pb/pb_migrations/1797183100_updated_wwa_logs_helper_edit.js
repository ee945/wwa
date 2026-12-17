/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  // 方案 A：放宽 update/delete 规则，允许「被协助者本人 + 所有协助员(helper) + 管理员」修改。
  // 背景：同一日期+模式下，本人录入与多位协助台录入的呼号会合并进同一条记录（同一单元格），
  // 记录级的 proxy_by 是单值字段，无法表达「这条记录里所有参与录入的协助台」，
  // 因此后端放宽到角色粒度；「谁能改哪一行」的精细控制由前端浮层完成。
  // 活动锁定时一律不可改/删。
  collection.updateRule = "event.locked != true && (@request.auth.id = user || @request.auth.role = \"helper\" || @request.auth.role = \"admin\")"
  collection.deleteRule = "event.locked != true && (@request.auth.id = user || @request.auth.role = \"helper\" || @request.auth.role = \"admin\")"

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  // 回滚：恢复为「本人 + 该条代录者」可改/删
  collection.updateRule = "(@request.auth.id = user || @request.auth.id = proxy_by) && event.locked != true"
  collection.deleteRule = "(@request.auth.id = user || @request.auth.id = proxy_by) && event.locked != true"

  return app.save(collection)
})
