/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("helper_applications")

  // 审核时间：管理员通过/拒绝该申请时写入。
  // 与 created（申请提交时间）区分，用于展示「申请通过/拒绝于何时」。
  collection.fields.add(new Field({
    "hidden": false,
    "id": "date3208210257",
    "name": "reviewed_at",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "date"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("helper_applications")

  collection.fields.removeById("date3208210257")

  return app.save(collection)
})
