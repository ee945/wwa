/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("helper_applications")

  // 补上 created 系统字段（autodate，onCreate）。
  // 此前集合缺失该字段，导致 loadMyApplication / loadPendingApplications 里的
  // sort:'-created' 报错，管理员审核页待审核列表永远加载不出来。
  collection.fields.add(new Field({
    "hidden": false,
    "id": "autodate2990389176",
    "name": "created",
    "onCreate": true,
    "onUpdate": false,
    "presentable": false,
    "system": false,
    "type": "autodate"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("helper_applications")

  collection.fields.removeById("autodate2990389176")

  return app.save(collection)
})
