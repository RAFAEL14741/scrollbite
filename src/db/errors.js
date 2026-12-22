// db/errors.js — tells us that something broke: what, on which screen, which phone. At most 5 per visit.
import { sb } from '../db.js'
const seen = new Set()
export function logError(e, where = '') {
  try {
    const what = String(e?.message || e).slice(0, 200), k = where + what
    if (seen.has(k) || seen.size >= 5 || /network|fetch|load failed|abort/i.test(what)) return
    seen.add(k)
    sb.rpc('log_error', { p_where: String(where || location.pathname).slice(0, 80), p_message: what, p_version: navigator.userAgent.slice(0, 160) }).then(() => {}, () => {})
  } catch { /* the log never breaks anything */ }
}
