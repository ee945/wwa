/** 呼号（Callsign）的规范化与校验。
 * 业余电台呼号形如 BA4ABC、BD1XYZ，操作地点后缀可带斜杠：BA4ABC/P。
 */

/** 去掉空白并统一大写 */
export function normalizeCallsign(v) {
  return String(v || '').replace(/\s+/g, '').toUpperCase()
}

/**
 * 单呼号输入框的实时处理：把输入的字符过滤为「大写字母、数字、斜杠」，
 * 小写自动转大写，空格等非法字符剔除。用于 @input 事件。
 */
export function sanitizeCallsignInput(v) {
  return String(v || '')
    .toUpperCase()
    .replace(/[^A-Z0-9/]/g, '')
}

/**
 * 多行呼号 textarea 的实时处理：每行一个呼号，保留换行，
 * 每行内容过滤为「大写字母、数字、斜杠」，小写自动转大写。
 * 用于波段呼号录入的 @input 事件。
 */
export function sanitizeCallsignLines(v) {
  return String(v || '')
    .split('\n')
    .map((line) => line.toUpperCase().replace(/[^A-Z0-9/]/g, ''))
    .join('\n')
}

/** 返回问题描述，合法或留空时返回空串 */
export function callsignProblem(v) {
  const s = normalizeCallsign(v)
  if (!s) return ''
  if (s.length > 16) return '呼号最多 16 位'
  if (!/^[A-Z0-9]+(\/[A-Z0-9]+)*$/.test(s)) return '呼号只能包含字母、数字和斜杠，例如 BA4ABC'
  return ''
}

/** 判断 query 的字符是否按顺序依次出现在 text 中（可隔字符，类似 fzf 模糊匹配） */
function isSubsequence(text, query) {
  let qi = 0
  for (let ti = 0; ti < text.length && qi < query.length; ti++) {
    if (text[ti] === query[qi]) qi++
  }
  return qi === query.length
}

/**
 * 呼号模糊筛选（快速录入提示 / 活动设置主控台浮层共用）。
 * 匹配分级：0 精确 > 1 前缀 > 2 连续子串（任意位置）> 3 顺序子序列（如输入 BA 命中 BY0AB、BH9CA）。
 * 按匹配级别升序返回，同级别保持传入顺序（即呼号清单原顺序）；空查询返回空数组。
 */
export function filterCallsignCandidates(candidates, query) {
  const q = String(query || '').trim().toUpperCase()
  if (!q) return []
  const ranked = []
  for (let i = 0; i < candidates.length; i++) {
    const raw = candidates[i]
    const c = String(raw || '').toUpperCase()
    if (!c) continue
    let rank = -1
    if (c === q) rank = 0
    else if (c.startsWith(q)) rank = 1
    else if (c.includes(q)) rank = 2
    else if (isSubsequence(c, q)) rank = 3
    if (rank >= 0) ranked.push({ raw, rank, i })
  }
  ranked.sort((a, b) => a.rank - b.rank || a.i - b.i)
  return ranked.map((x) => x.raw)
}
