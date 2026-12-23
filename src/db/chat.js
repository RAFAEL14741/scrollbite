// db/chat.js — threads with friends and with the people of a plan (sql/004_chat.sql). Reading goes through row rules, writing through functions.
// An action never throws: { ok: true, .. } or { ok: false, reason }: friends (not friends, or blocked: the same answer) | closed | ready_only |
// birthday | off | contact | slow | empty | and ours: network, signin, server.
import { sb, must, call, ask } from '../db.js'
import { act, isPractice, read } from '../practice/door.js' // the practice chat answers from this phone, never from here

/** The whole inbox, newest first: [{ id, kind: 'friend' | 'plan', plan_id, last_at, muted, people, last, unread, text, can, ended }]. Throws. */
export const myChats = () => call('my_chats')
/** The one thread with a friend. -> { ok, chat, text }. text = why you cannot write your own words (null = you can). */
export const chatOpen = friend => ask('chat_open', { p_friend: friend })
/** m = { chat, id, body } | { ready } | { place, clip }. id is made on the phone, so a second try is the same message. */
export const chatSay = m => isPractice(m.chat) ? act('chatSay', m) : ask('chat_say', { p_chat: m.chat, p_id: m.id, p_body: m.body || null, p_ready: m.ready || null, p_place: m.place || null, p_clip: m.clip || null })
/** mark = 'yum' | 'yes' | 'laugh' | 'no' | 'omw', or null to take it away. */
export const chatMark = (message, mark) => isPractice(message) ? act('chatMark', message, mark) : ask('chat_mark', { p_message: message, p_mark: mark })
export const chatRead = chat => isPractice(chat) ? act('chatRead') : ask('chat_read', { p_chat: chat })
export const chatSet = (chat, { muted = null, hide = null, leave = null }) => ask('chat_set', { p_chat: chat, p_muted: muted, p_hide: hide, p_leave: leave })
export const chatTakeBack = message => isPractice(message) ? act('chatTakeBack', message) : ask('chat_take_back', { p_message: message })
/** The desk gets the message and the ten before it. It is gone for both of you at once. */
export const reportMessage = (message, reason) => ask('report_message', { p_message: message, p_reason: reason })
export const PAGE = 40
/** Newest first. before = created_at of the oldest one you have. Throws. */
export async function getMessages(chat, before = null) {
  if (isPractice(chat)) return read('getMessages', chat, before)
  let q = sb.from('messages').select('id,from_id,kind,ready,body,place_id,clip_id,send_id,created_at,message_marks(user_id,mark)').eq('chat_id', chat).order('created_at', { ascending: false }).limit(PAGE); if (before) q = q.lt('created_at', before)
  return (await must(q)).map(m => ({ ...m, at: Date.parse(m.created_at), marks: m.message_marks || [] }))
}
