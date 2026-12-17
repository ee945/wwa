/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("events")

  // 添加 is_current 布尔字段（管理员标记当前活动，全局唯一）
  collection.fields.add(new Field({
    "hidden": false,
    "id": "bool1000000cur",
    "name": "is_current",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("events")

  collection.fields.removeById("bool1000000cur")

  return app.save(collection)
})
