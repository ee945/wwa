/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 让 PB 后台的 relation 预览标签显示「呼号」而非默认的 name（昵称）。
  // 根据 PB 字段定义：presentable 提示 Dashboard 用该字段值作为 relation 预览标签。
  // 注意：仅影响后台展示，wwa_logs.user 仍存不可变的记录 id，存储与关系不受影响。
  const f = collection.fields.getByName("callsign")
  if (f) f.presentable = true

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")
  const f = collection.fields.getByName("callsign")
  if (f) f.presentable = false
  return app.save(collection)
})
