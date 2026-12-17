/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.id != \"\"",
    "deleteRule": "@request.auth.id = user",
    "fields": [
      {
        "autogeneratePattern": "[a-z0-9]{15}",
        "help": "",
        "hidden": false,
        "id": "text3208210256",
        "max": 15,
        "min": 15,
        "name": "id",
        "pattern": "^[a-z0-9]+$",
        "presentable": false,
        "primaryKey": true,
        "required": true,
        "system": true,
        "type": "text"
      },
      {
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "help": "记录人",
        "hidden": false,
        "id": "relation2375276105",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "user",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "help": "通联日期（当天）",
        "hidden": false,
        "id": "date1000000001",
        "name": "date",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "date"
      },
      {
        "help": "通联模式：CW / SSB / FT8 / FT4 / FT2 / RTTY / PSK",
        "hidden": false,
        "id": "select1000000002",
        "maxSelect": 1,
        "name": "mode",
        "values": [
          "CW",
          "SSB",
          "FT8",
          "FT4",
          "FT2",
          "RTTY",
          "PSK"
        ],
        "presentable": false,
        "required": true,
        "system": false,
        "type": "select"
      },
      {
        "autogeneratePattern": "",
        "help": "80米波段通联到的呼号（多个换行分隔）",
        "hidden": false,
        "id": "text1000000080",
        "max": 0,
        "min": 0,
        "name": "band80",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "40米波段通联到的呼号（多个换行分隔）",
        "hidden": false,
        "id": "text1000000040",
        "max": 0,
        "min": 0,
        "name": "band40",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "20米波段通联到的呼号（多个换行分隔）",
        "hidden": false,
        "id": "text1000000020",
        "max": 0,
        "min": 0,
        "name": "band20",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "15米波段通联到的呼号（多个换行分隔）",
        "hidden": false,
        "id": "text1000000015",
        "max": 0,
        "min": 0,
        "name": "band15",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      },
      {
        "autogeneratePattern": "",
        "help": "10米波段通联到的呼号（多个换行分隔）",
        "hidden": false,
        "id": "text1000000010",
        "max": 0,
        "min": 0,
        "name": "band10",
        "pattern": "",
        "presentable": false,
        "primaryKey": false,
        "required": false,
        "system": false,
        "type": "text"
      }
    ],
    "id": "pbc_454127061",
    "indexes": [
      "CREATE INDEX idx_wwa_logs_user ON wwa_logs (user)",
      "CREATE INDEX idx_wwa_logs_date ON wwa_logs (date)"
    ],
    "listRule": "@request.auth.id != \"\"",
    "name": "wwa_logs",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.id = user",
    "viewRule": "@request.auth.id != \"\""
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_454127061");

  return app.delete(collection);
})
