/// <reference path="../pb_data/types.d.ts" />
// 数据修复：active 字段上线前的存量授权记录回填为生效。
// 上一个迁移 1797437158 的 findRecordsByFilter 回填未命中，这里用 SQL 补齐。
migrate((app) => {
  app.db().newQuery("UPDATE helper_grants SET active = true").execute()
}, (app) => {
  // 回填无需回滚（字段会由上一个迁移的 down 移除）
})
