/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  // 锁定活动后，禁止新增/修改/删除该活动下的日志
  collection.createRule = "@request.auth.id != \"\" && event.locked != true"
  collection.updateRule = "@request.auth.id = user && event.locked != true"
  collection.deleteRule = "@request.auth.id = user && event.locked != true"

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  collection.createRule = "@request.auth.id != \"\""
  collection.updateRule = "@request.auth.id = user"
  collection.deleteRule = "@request.auth.id = user"

  return app.save(collection)
})
