/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.id = user",
    "deleteRule": "@request.auth.id = user || @request.auth.role = \"admin\"",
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
        "help": "申请人",
        "hidden": false,
        "id": "relation1000000501",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "user",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "help": "申请状态：pending=待审核 / approved=已通过 / rejected=已拒绝",
        "hidden": false,
        "id": "select1000000502",
        "maxSelect": 1,
        "name": "status",
        "values": [
          "pending",
          "approved",
          "rejected"
        ],
        "presentable": false,
        "required": false,
        "system": false,
        "type": "select"
      }
    ],
    "id": "pbc_454127065",
    "indexes": [
      "CREATE INDEX idx_helper_applications_user ON helper_applications (user)"
    ],
    "listRule": "@request.auth.id = user || @request.auth.role = \"admin\"",
    "name": "helper_applications",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.role = \"admin\"",
    "viewRule": "@request.auth.id = user || @request.auth.role = \"admin\""
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_454127065");

  return app.delete(collection);
})
