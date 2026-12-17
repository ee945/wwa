/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 添加角色字段：user=普通用户 / helper=协助员 / admin=管理员
  collection.fields.add(new Field({
    "help": "用户角色：user / helper / admin",
    "hidden": false,
    "id": "select2710109797",
    "maxSelect": 1,
    "name": "role",
    "values": [
      "user",
      "helper",
      "admin"
    ],
    "presentable": false,
    "required": false,
    "system": false,
    "type": "select"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  collection.fields.removeById("select2710109797")

  return app.save(collection)
})
