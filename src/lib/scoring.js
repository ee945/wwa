/** WWA 积分规则（官方 2027 版）+ 窄表数据模型工具。
 *
 * 数据模型（窄表）：wwa_logs 每行 = 一个 QSO，字段：
 *   user  归属人（被协助者，QSO 记在谁名下）
 *   by    录入者（空 = 本人录入；否则 = 协助台 user id）
 *   event 所属活动
 *   date  通联日期
 *   mode  模式
 *   band  波段 key（band80..band10）
 *   call  通联呼号
 *
 * 去重口径：同一 user + event + date + mode + band + call 只算一次（重复 QSO 不惩罚）。
 *
 * CW            = 10 分 / QSO
 * SSB           = 5 分 / QSO
 * FT8/FT4/FT2   = 2 分 / QSO
 * RTTY/PSK      = 5 分 / QSO
 */

export const MODES = ['CW', 'SSB', 'FT8', 'FT4', 'FT2', 'RTTY', 'PSK']

export const BANDS = [
  { key: 'band80', label: '80米' },
  { key: 'band40', label: '40米' },
  { key: 'band30', label: '30米', warc: true },
  { key: 'band20', label: '20米' },
  { key: 'band17', label: '17米', warc: true },
  { key: 'band15', label: '15米' },
  { key: 'band12', label: '12米', warc: true },
  { key: 'band10', label: '10米' },
]

const BAND_SET = new Set(BANDS.map((b) => b.key))

/** 单个 QSO 的积分 */
export function modePoints(mode) {
  switch (mode) {
    case 'CW': return 10
    case 'SSB': return 5
    case 'RTTY':
    case 'PSK': return 5
    case 'FT8':
    case 'FT4':
    case 'FT2': return 2
    default: return 0
  }
}

/** 窄表行归一化：返回 { user, by, event, date, mode, band, call }，过滤非法行 */
export function normalizeRow(row) {
  const call = String(row?.call || '').trim().toUpperCase()
  if (!call) return null
  const band = String(row?.band || '')
  if (!BAND_SET.has(band)) return null
  return {
    user: String(row.user || ''),
    by: String(row.by || ''),
    event: String(row.event || ''),
    date: String(row.date || '').slice(0, 10),
    mode: String(row.mode || ''),
    band,
    call,
  }
}

/** 去重键：同一归属人 + 活动 + 日期 + 模式 + 波段 + 呼号 */
export function rowKey(r) {
  return [r.user, r.event, r.date, r.mode, r.band, r.call].join('\u0000')
}

/** 对窄表行去重（保持首次出现顺序） */
export function dedupeRows(rows) {
  const seen = new Set()
  const out = []
  for (const raw of rows) {
    const r = normalizeRow(raw)
    if (!r) continue
    const k = rowKey(r)
    if (seen.has(k)) continue
    seen.add(k)
    out.push(r)
  }
  return out
}

/**
 * 把窄表行聚合回「日期 × 模式」表格视图（供列表展示）。
 * 返回数组，每项：
 *   { id, date, mode, byBands: { band80: [call, ...], ... }, qso, score, hasProxy, proxies }
 */
export function groupRows(rows) {
  const map = new Map()
  for (const raw of rows) {
    const r = normalizeRow(raw)
    if (!r) continue
    const gkey = r.date + '\u0000' + r.mode
    if (!map.has(gkey)) {
      map.set(gkey, { date: r.date, mode: r.mode, bands: {}, proxies: new Set() })
    }
    const g = map.get(gkey)
    if (!g.bands[r.band]) g.bands[r.band] = []
    if (!g.bands[r.band].includes(r.call)) g.bands[r.band].push(r.call)
    if (r.by) g.proxies.add(r.by)
  }
  const out = []
  for (const [gkey, g] of map) {
    const [date, mode] = gkey.split('\u0000')
    const qso = Object.values(g.bands).reduce((n, arr) => n + arr.length, 0)
    out.push({
      id: date + '\u0000' + mode,
      date,
      mode,
      byBands: g.bands,
      qso,
      score: qso * modePoints(mode),
      hasProxy: g.proxies.size > 0,
      proxies: [...g.proxies],
    })
  }
  out.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : a.mode.localeCompare(b.mode)))
  return out
}

/** 单条窄表行的得分 = 该模式的单 QSO 积分 */
export function recordScore(row) {
  return modePoints(row?.mode)
}

/**
 * 汇总一批窄表行：返回 { qso, score, byBand, byMode }。
 * 去重口径：同一 user+event+date+mode+band+call 只算一次。
 */
export function aggregate(rows) {
  const result = {
    qso: 0,
    score: 0,
    byBand: {},
    byMode: {},
  }
  for (const band of BANDS) {
    result.byBand[band.key] = { count: 0, score: 0, label: band.label }
  }
  for (const mode of MODES) {
    result.byMode[mode] = { count: 0, score: 0 }
  }

  const seen = new Set()
  for (const raw of rows) {
    const r = normalizeRow(raw)
    if (!r) continue
    const k = rowKey(r)
    if (seen.has(k)) continue
    seen.add(k)
    const pts = modePoints(r.mode)
    result.qso += 1
    result.score += pts
    if (result.byMode[r.mode]) {
      result.byMode[r.mode].count += 1
      result.byMode[r.mode].score += pts
    }
    if (result.byBand[r.band]) {
      result.byBand[r.band].count += 1
      result.byBand[r.band].score += pts
    }
  }
  return result
}

/** 成就等级判断（Hunter 按积分） */
export function achievementLevel(points) {
  if (points >= 4000) return { level: 'GOLD', label: '金牌', min: 4000 }
  if (points >= 2000) return { level: 'SILVER', label: '银牌', min: 2000 }
  if (points >= 500) return { level: 'BRONZE', label: '铜牌', min: 500 }
  return null
}

/** 成就等级对应的颜色类名 */
export function achievementColor(points) {
  const lv = achievementLevel(points)
  if (!lv) return ''
  return 'ach-' + lv.level.toLowerCase()
}

/** 成就等级对应的奖牌 emoji，未达标返回 '' */
export function achievementIcon(points) {
  const lv = achievementLevel(points)
  if (!lv) return ''
  if (lv.level === 'GOLD') return '🥇'
  if (lv.level === 'SILVER') return '🥈'
  return '🥉'
}
