/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  // 放宽 update/delete 规则：
  // 1) 被协助者本人（user = 我）可改/删
  // 2) 代通此条的协助台（proxy_by = 我）也可改/删
  // 3) 活动锁定时一律不可改/删
  collection.updateRule = "(@request.auth.id = user || @request.auth.id = proxy_by) && event.locked != true"
  collection.deleteRule = "(@request.auth.id = user || @request.auth.id = proxy_by) && event.locked != true"

  return app.save(collection)
})
