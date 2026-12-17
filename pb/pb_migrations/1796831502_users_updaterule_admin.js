/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 允许管理员修改其他用户的 role / helper_active（本人仍可改自己）。
  collection.updateRule = "id = @request.auth.id || @request.auth.role = \"admin\""

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  collection.updateRule = "id = @request.auth.id"

  return app.save(collection)
})
