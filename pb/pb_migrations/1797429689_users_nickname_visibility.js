/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 右上角是否用昵称替代呼号显示（bool，默认 false = 显示呼号）。
  // 昵称(name)本身不设唯一约束，且前端展示他人时一律只用 callsign，
  // 因此昵称只在本人界面出现（PB 无字段级 viewRule，隔离在应用层保证）。
  collection.fields.add(new Field({
    "hidden": false,
    "id": "bool3571902850",
    "name": "show_nickname",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")
  collection.fields.removeById("bool3571902850")
  return app.save(collection)
})
