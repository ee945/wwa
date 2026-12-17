/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("helper_grants")

  // owner 可临时暂停某条协助授权（灰点），不删除授权关系。
  // bool 默认 false，故需把已有授权记录回填为 true（生效）。
  collection.fields.add(new Field({
    "hidden": false,
    "id": "bool3571902851",
    "name": "active",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "bool"
  }))
  app.save(collection)

  // 回填：已有授权记录一律置为生效，避免老数据升级后全部暂停
  app.db().newQuery("UPDATE helper_grants SET active = true").execute()
}, (app) => {
  const collection = app.findCollectionByNameOrId("helper_grants")
  collection.fields.removeById("bool3571902851")
  return app.save(collection)
})
