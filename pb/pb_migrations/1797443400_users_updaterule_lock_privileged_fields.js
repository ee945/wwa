/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 收紧本人对自己的更新权限：
  // - 管理员可改任意用户的任意字段（审核通过/停用/降级需要改 role、helper_active）
  // - 普通用户只能改自己，且请求体里不得出现 role / helper_active / callsign 三个特权字段
  //   （昵称 name、show_nickname、pref_modes、pref_bands 等仍可本人修改）
  // 依赖 PB 的 @request.body.<field>:isset resolver 做字段级判断。
  collection.updateRule =
    '@request.auth.role = "admin" || ' +
    '(id = @request.auth.id && ' +
    '@request.body.role:isset = false && ' +
    '@request.body.helper_active:isset = false && ' +
    '@request.body.callsign:isset = false)'

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  collection.updateRule = "id = @request.auth.id || @request.auth.role = \"admin\""

  return app.save(collection)
})
