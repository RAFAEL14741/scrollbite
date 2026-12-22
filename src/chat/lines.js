// lines.js — the quick lines, in the order that makes sense now. The words live on the server (ready_lines); these are the same ones, so they show at once.
export const LINES = { tonight: 'Tonight?', at7: '7:00?', weekend: 'This weekend?', love: 'You\u2019d love this', in: 'I\u2019m in', another: 'Another night', been: 'Been there', no: 'Not for me', omw: 'On my way', here: 'I\u2019m here', late: 'Running late', where: 'Where are you?', thanks: 'Thanks!' }
export const ANSWERS = ['in', 'another', 'been']
const ASKS = ['tonight', 'at7', 'weekend'], key = b => Object.keys(LINES).find(k => LINES[k].replace('\u2019', "'") === String(b || '').replace('\u2019', "'"))
/** A place that was sent has its answers on the card (I'm in, Another night, Been there), so they are not here again.
 *  last = the newest message as { mine, kind: 'place' | 'ready' | 'text', body, mins ago }, or null. eat = minutes until the plan's dinner (negative = it has started), or null.
 *  mins = the clock. -> keys of LINES, best first, at most six. Nothing about tonight after 9, no "7:00?" once it is six. */
export function readyFor({ mins, last = null, eat = null, weekday = 0 }) {
  const said = last && key(last.body), asked = last && !last.mine && last.ago < 720 && (last.kind === 'place' || ASKS.includes(said)), night = mins >= 1260 || mins < 300
  const hot = eat !== null && eat < 75 && eat > -150, met = last && last.ago < 180 && (['omw', 'late', 'where', 'here'].includes(said) || (said === 'in' && last.ago < 60))
  const open = [mins >= 300 && mins < 1080 && 'at7', !night && 'tonight', weekday >= 2 && weekday <= 5 && 'weekend', 'love'].filter(Boolean)
  const l = said === 'where' && !last.mine ? ['omw', 'here', 'late', 'thanks'] : said === 'here' && !last.mine ? ['omw', 'here', 'late', 'thanks'] : asked && !hot ? [...(last.kind === 'place' ? [] : ['in', 'another']), mins >= 300 && mins < 1080 && said !== 'at7' && 'at7', 'no', last.kind === 'place' && 'thanks'].filter(Boolean) : hot || met ? ['omw', 'here', 'late', 'where', 'thanks'] : [...open, last && 'thanks'].filter(Boolean)
  return [...new Set(l)].slice(0, 6)
}
