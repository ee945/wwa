/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  // 添加 event 关联字段（归属到某场活动）
  collection.fields.add(new Field({
    "cascadeDelete": false,
    "collectionId": "pbc_454127062",
    "help": "所属活动",
    "hidden": false,
    "id": "relation1000000201",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "event",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation"
  }))

  // 补充 30/17/12 米波段字段（WARC 波段，历史数据需要）
  collection.fields.add(new Field({
    "autogeneratePattern": "",
    "help": "30米波段通联到的呼号（多个换行分隔）",
    "hidden": false,
    "id": "text1000000030",
    "max": 0,
    "min": 0,
    "name": "band30",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  collection.fields.add(new Field({
    "autogeneratePattern": "",
    "help": "17米波段通联到的呼号（多个换行分隔）",
    "hidden": false,
    "id": "text1000000017",
    "max": 0,
    "min": 0,
    "name": "band17",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  collection.fields.add(new Field({
    "autogeneratePattern": "",
    "help": "12米波段通联到的呼号（多个换行分隔）",
    "hidden": false,
    "id": "text1000000012",
    "max": 0,
    "min": 0,
    "name": "band12",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": false,
    "system": false,
    "type": "text"
  }))

  return app.save(collection)
}, (app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  collection.fields.removeById("relation1000000201")
  collection.fields.removeById("text1000000030")
  collection.fields.removeById("text1000000017")
  collection.fields.removeById("text1000000012")

  return app.save(collection)
})
