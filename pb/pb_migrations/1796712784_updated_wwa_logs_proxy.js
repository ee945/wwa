/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  // 代通人：为空表示本人记录；否则记录是谁代为通联录入的（关联 users）
  collection.fields.add(new Field({
    "cascadeDelete": false,
    "collectionId": "_pb_users_auth_",
    "help": "代通人（协助录入者），为空表示本人记录",
    "hidden": false,
    "id": "relation2375276106",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "proxy_by",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  collection.fields.removeById("relation2375276106")

  return app.save(collection)
})
