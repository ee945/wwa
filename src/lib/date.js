/** 活动日期相关的时区口径工具。
 * WWA 赛事按 UTC 时间计日期；系统时间可能处于其他时区（如东八区 GMT+8）。
 * 通过活动的 use_utc 开关决定「当前日期」按 UTC 还是按本地时间取。
 */

/** 返回当前日期字符串 YYYY-MM-DD。
 * @param {boolean} useUtc true=按 UTC 日期；false=按本地日期
 */
export function currentDateStr(useUtc) {
  const d = new Date()
  if (useUtc) {
    // UTC 日期（toISOString 即 UTC）
    return d.toISOString().slice(0, 10)
  }
  // 本地日期
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** 判断日期字符串（YYYY-MM-DD）是否落在 [startStr, endStr] 闭区间内。
 * 这里只比较字符串（都是同格式），与 UTC/本地无关——因为 start/end 本身
 * 就是活动管理者按既定口径填写的日期边界，直接字符串比较即可。
 */
export function dateInRange(dateStr, startStr, endStr) {
  if (!dateStr) return false
  if (startStr && dateStr < startStr) return false
  if (endStr && dateStr > endStr) return false
  return true
}

/** 把活动记录上的日期字段归一化为 YYYY-MM-DD（PocketBase 存的是完整时间戳） */
export function eventDate(ev, key) {
  const v = ev?.[key]
  return v ? String(v).slice(0, 10) : ''
}

/**
 * 按活动的起止日期过滤窄表行：只保留 date 落在 [start_date, end_date] 内的行。
 * 这正是「计分/可见口径」——范围外的记录既不计分、也不显示，但数据仍留在库里。
 * 管理员改了活动范围后，本函数用最新范围重算，范围外记录自动隐去，无需删数据。
 *
 * @param {Array} rows 窄表行数组（每项含 date 字段）
 * @param {Object|null} event 活动对象（含 start_date/end_date）
 * @returns {Array} 范围内的行（无活动或活动未设日期时原样返回）
 */
export function rowsInEventRange(rows, event) {
  if (!Array.isArray(rows)) return []
  const start = eventDate(event, 'start_date')
  const end = eventDate(event, 'end_date')
  if (!start && !end) return rows
  return rows.filter((r) => {
    const d = String(r?.date || '').slice(0, 10)
    return dateInRange(d, start, end)
  })
}
