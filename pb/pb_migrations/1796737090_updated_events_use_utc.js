/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("events")

  // 添加 use_utc 布尔字段：活动是否按 UTC 时间计日期（默认按 UTC）
  collection.fields.add(new Field({
    "hidden": false,
    "id": "bool1000000utc",
    "name": "use_utc",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("events")

  collection.fields.removeById("bool1000000utc")

  return app.save(collection)
})
