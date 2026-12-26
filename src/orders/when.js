// A pickup time in words. The demo shop is open all day, so a time can be tomorrow's: then it says so.
import { clockAt } from '../hours'

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }), DATE = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric' })
const far = (a, b) => Math.round((Date.parse(DAY.format(a)) - Date.parse(DAY.format(b))) / 864e5) // whole days in Philadelphia
/** "7:15pm", "7:15pm tomorrow", "7:15pm on Dec 24" */
export const at = (ms, now = Date.now()) => { const n = far(ms, now); return clockAt(ms) + (n === 0 ? '' : n === 1 ? ' tomorrow' : ` on ${DATE.format(ms)}`) }
