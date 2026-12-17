/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("users")

  // 放宽 listRule：任何登录用户都能通过列表查询列出其他账号，
  // 以便「授权协助台」时按呼号（callsign）查找对方账号（grantHelper 用 getFullList）。
  // 之前 viewRule 已放开，但 listRule 仍是「仅列自己」，导致按呼号查不到他人账号。
  collection.listRule = "@request.auth.id != \"\""

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("users")

  // 回滚：恢复仅列本人
  collection.listRule = "id = @request.auth.id"

  return app.save(collection)
})
