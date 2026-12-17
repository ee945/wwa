/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = new Collection({
    "createRule": "@request.auth.id != \"\"",
    "deleteRule": "@request.auth.id = owner || @request.auth.id = helper",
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
        "help": "被协助者（授权人，owner）",
        "hidden": false,
        "id": "relation1000000301",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "owner",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      },
      {
        "cascadeDelete": true,
        "collectionId": "_pb_users_auth_",
        "help": "协助员（被授权代为通联的人，helper）",
        "hidden": false,
        "id": "relation1000000302",
        "maxSelect": 1,
        "minSelect": 0,
        "name": "helper",
        "presentable": false,
        "required": true,
        "system": false,
        "type": "relation"
      }
    ],
    "id": "pbc_454127063",
    "indexes": [
      "CREATE UNIQUE INDEX idx_helper_grants_pair ON helper_grants (owner, helper)"
    ],
    "listRule": "@request.auth.id != \"\"",
    "name": "helper_grants",
    "system": false,
    "type": "base",
    "updateRule": "@request.auth.id = owner || @request.auth.id = helper",
    "viewRule": "@request.auth.id != \"\""
  });

  return app.save(collection);
}, (app) => {
  const collection = app.findCollectionByNameOrId("pbc_454127063");

  return app.delete(collection);
})
