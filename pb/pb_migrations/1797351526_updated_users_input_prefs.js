/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  // 录入习惯偏好：逗号分隔的 key 有序列表，顺序即按钮显示顺序。
  //   pref_modes: CW,FT8,SSB ...
  //   pref_bands: band20,band40 ...
  // 空串 = 未配置 = 显示全部（老用户零感知）。
  collection.fields.add(new Field({
    "hidden": false,
    "id": "text3571902841",
    "name": "pref_modes",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "text"
  }))
  collection.fields.add(new Field({
    "hidden": false,
    "id": "text3571902842",
    "name": "pref_bands",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("_pb_users_auth_")

  collection.fields.removeById("text3571902841")
  collection.fields.removeById("text3571902842")

  return app.save(collection)
})
