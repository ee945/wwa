/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("events")

  // 本场活动的主控台呼号（activator）清单：每行一个（规范化大写）。
  // 快速录入呼号时作为自动提示候选，避免完整输入并防止输错成非主控台呼号。
  // 空串 = 未配置 = 不显示提示（老活动零感知）。
  collection.fields.add(new Field({
    "hidden": false,
    "id": "text7481501001",
    "name": "activator",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "text",
    "max": 0,
    "min": 0
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("events")

  collection.fields.removeById("text7481501001")
  return app.save(collection)
})
