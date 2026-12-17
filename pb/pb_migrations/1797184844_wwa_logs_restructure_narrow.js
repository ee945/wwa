/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const collection = app.findCollectionByNameOrId("wwa_logs")

  // ---------- 1. 先读旧数据（宽表：每个波段一个文本字段，呼号换行分隔，可带 |录入者id 后缀） ----------
  const BANDS = ["band80", "band40", "band30", "band20", "band17", "band15", "band12", "band10"]

  const oldRecords = app.findRecordsByFilter(
    "wwa_logs", "1=1", "-date", 0, 0, {}
  )

  // 把旧宽表记录拆成窄表行：[{ user, event, date, mode, band, call, by }]
  const narrowRows = []
  for (const rec of oldRecords) {
    const user = rec.getString("user")
    const event = rec.getString("event")
    const date = rec.getString("date")
    const mode = rec.getString("mode")
    const proxyBy = rec.getString("proxy_by") // 旧字段：整条记录级别的代录人（信息可能不完整，仅作 fallback）

    for (const band of BANDS) {
      const raw = rec.getString(band)
      if (!raw) continue
      for (const line of String(raw).split("\n")) {
        const s = line.trim()
        if (!s) continue
        const idx = s.indexOf("|")
        const call = (idx === -1 ? s : s.slice(0, idx)).trim().toUpperCase()
        const by = idx === -1 ? "" : s.slice(idx + 1).trim()
        if (!call) continue
        // 录入者优先级：呼号后缀 |id > 记录级 proxy_by > 空（本人）
        const byFinal = by || proxyBy || ""
        narrowRows.push({ user, event, date, mode, band, call, by: byFinal })
      }
    }
  }

  // ---------- 2. 重组字段：删 8 个 band 文本字段 + proxy_by；新增 by / band / call ----------
  const bandFields = [
    "text1000000080", // band80
    "text1000000040", // band40
    "text1000000020", // band20
    "text1000000015", // band15
    "text1000000010", // band10
    "text1000000030", // band30
    "text1000000017", // band17
    "text1000000012", // band12
  ]
  const fieldIds = (collection.fields || []).map((f) => f.id)
  for (const id of bandFields) {
    if (fieldIds.includes(id)) collection.fields.removeById(id)
  }
  if (fieldIds.includes("relation2375276106")) {
    collection.fields.removeById("relation2375276106") // proxy_by
  }

  // 新增：录入者 by（relation → users，可空；空 = 本人录入）
  collection.fields.add(new Field({
    "cascadeDelete": false,
    "collectionId": "_pb_users_auth_",
    "help": "录入者（空=本人录入，否则为协助台 user id）",
    "hidden": false,
    "id": "relation2375276107",
    "maxSelect": 1,
    "minSelect": 0,
    "name": "by",
    "presentable": false,
    "required": false,
    "system": false,
    "type": "relation",
  }))

  // 新增：波段 band（select，取值 band80..band10）
  collection.fields.add(new Field({
    "help": "波段 key",
    "hidden": false,
    "id": "select1000000103",
    "maxSelect": 1,
    "name": "band",
    "presentable": false,
    "required": true,
    "system": false,
    "type": "select",
    "values": BANDS,
  }))

  // 新增：通联呼号 call（text）
  collection.fields.add(new Field({
    "autogeneratePattern": "",
    "help": "通联到的呼号",
    "hidden": false,
    "id": "text1000000104",
    "max": 0,
    "min": 0,
    "name": "call",
    "pattern": "",
    "presentable": false,
    "primaryKey": false,
    "required": true,
    "system": false,
    "type": "text",
  }))

  // 权限规则：保持与最新一致（活动锁定不可改；本人/协助台/管理员可改）
  collection.createRule = "@request.auth.id != \"\""
  collection.updateRule = "event.locked != true && (@request.auth.id = user || @request.auth.role = \"helper\" || @request.auth.role = \"admin\")"
  collection.deleteRule = "event.locked != true && (@request.auth.id = user || @request.auth.role = \"helper\" || @request.auth.role = \"admin\")"
  collection.listRule = "@request.auth.id != \"\""
  collection.viewRule = "@request.auth.id != \"\""

  // 索引：按归属人 + 日期 + 活动查询
  collection.indexes = [
    "CREATE INDEX idx_wwa_logs_user ON wwa_logs (user)",
    "CREATE INDEX idx_wwa_logs_date ON wwa_logs (date)",
    "CREATE INDEX idx_wwa_logs_event ON wwa_logs (event)",
    "CREATE INDEX idx_wwa_logs_band ON wwa_logs (band)",
  ]

  app.save(collection)

  // ---------- 2.5 清空残留旧行（删字段后旧宽表行会变成空壳，需清除） ----------
  const fresh = app.findCollectionByNameOrId("wwa_logs")
  app.truncateCollection(fresh)

  // ---------- 3. 写入窄表数据（按 user+event+date+mode+band+call 去重） ----------
  const seen = new Set()
  for (const row of narrowRows) {
    const key = [row.user, row.event, row.date, row.mode, row.band, row.call].join("\u0000")
    if (seen.has(key)) continue
    seen.add(key)

    const newRec = new Record(fresh, {
      user: row.user,
      event: row.event,
      date: row.date,
      mode: row.mode,
      band: row.band,
      call: row.call,
      ...(row.by ? { by: row.by } : {}),
    })
    app.save(newRec)
  }

  return app.save(fresh)
}, (app) => {
  // 回滚：这里不做反向数据迁移（窄表→宽表不可逆地丢失了按记录聚合的边界信息）。
  // 若需回滚，应恢复到上一个迁移点的快照。此处仅保证 schema 可被 PocketBase 记录为已回滚。
  return app.findCollectionByNameOrId("wwa_logs")
})
