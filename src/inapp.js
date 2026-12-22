// inapp.js — links opened inside Instagram, TikTok and the like run in that app's own browser. It keeps nothing for Safari, so an
// account made in there is lost, and location or camera may not work. Looking around is fine in there: we only speak up when
// somebody taps Join, Check in, the camera or their location.
//   import { inApp, outside } from './inapp'
//   if (outside(setSheet, 'check in')) return     // true = we are inside another app, and the sheet that says what to do is open
const UA = typeof navigator === 'undefined' ? '' : navigator.userAgent
const APPS = [[/Instagram/, 'Instagram'], [/TikTok|musical_ly|BytedanceWebview/i, 'TikTok'], [/FBAN|FBAV|FB_IAB/, 'Facebook'], [/Snapchat/, 'Snapchat'], [/\bLine\//, 'Line']]
/** The app whose browser we are in ('Instagram'), or '' in a normal browser. */
export const inApp = (ua = UA) => APPS.find(([re]) => re.test(ua))?.[1] || ''
export const isApple = /iP(hone|ad|od)/.test(UA) || (/Macintosh/.test(UA) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1)
/** The browser to send them to. */
export const realBrowser = isApple ? 'Safari' : 'Chrome'
/** why = what they were about to do, in words that fit after "to": 'check in', 'join', 'use the camera'. path = the page the link should open. */
export function outside(setSheet, why = 'do that', path = null) { if (!inApp()) return false; setSheet({ type: 'safari', why, path }); return true }
