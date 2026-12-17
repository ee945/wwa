/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("events")

  // 添加 locked 布尔字段（活动锁定状态，锁定后该活动日志只读）
  collection.fields.add(new Field({
    "hidden": false,
    "id": "bool1000000lock",
    "name": "locked",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("events")

  collection.fields.removeById("bool1000000lock")

  return app.save(collection)
})
