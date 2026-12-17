/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 添加呼号字段：业余无线电操作者身份标识
  collection.fields.addAt(10, new Field({
    "autogeneratePattern": "",
    "help": "业余无线电呼号，如 BA4ABC",
    "hidden": false,
    "id": "text2710109796",
    "max": 16,
    "min": 0,
    "name": "callsign",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  collection.fields.removeById("text2710109796")

  return app.save(collection)
})
