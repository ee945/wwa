/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 协助台激活开关：true=激活（绿色），false=停用（灰色）。
  // 与 role 分离——role 决定「是不是协助台」，helper_active 决定「当前是否生效」。
  collection.fields.add(new Field({
    "hidden": false,
    "id": "bool1038811167",
    "name": "helper_active",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  collection.fields.removeById("bool1038811167")

  return app.save(collection)
})
