# NEEDS from PEOPLE (branch w2-people)
Test of my part, on the real SQL: `createdb -T bun bun_people; psql bun_people -f /home/claude/plan2/sql/fix_people.sql`, then `SB_PORT=5720 SB_TEMPLATE=bun_people python3 test/people.py`.

## MAIN: SQL for live, `/home/claude/plan2/sql/fix_people.sql` (safe twice, nothing deleted, no table changes)
Found with two accounts on the real SQL, before `chat` is ever switched on:
1. Everybody in a chat could read when the others last opened it (`chat_people.read_at`) and who muted them. That is a "seen at".
2. `my_chats()` gave everybody in a plan the full name, username and photo of everybody else in it, also of a 15 year old they do not know.
3. A blocked person could still react to your messages, and open your plan while signed in. Messages of a removed person stayed.
4. "Take it back" on a sent place left the place standing under Friends.
Also in it: `my_chats()` says why you cannot write (`text`), answers under a comment stay one level deep, and whoever filmed a clip can take a comment off it.
Without the fix the app still works: a plan chat then simply offers quick lines.

## MAIN: files nobody owns this wave
1. **`src/invite.js`: a plan link has to work as an invite** (ready: `git apply /home/claude/plan2/w2shots/people/invite.patch`, tested with it) (the server says yes to it already, the app turns it into capitals and refuses it). `fine` and `readInvite`:
```js
const PLAN = /^[A-Za-z0-9_-]{22,40}$/ // the secret of a plan link is an invite too (sql 006), small and capital letters matter
const K = 'sb-invite', fine = c => (PLAN.test(c) && /[a-z]/.test(c)) || (/^[A-Z0-9-]{4,40}$/.test(c) && !/^OWNER/.test(c))
export function readInvite(text) {
  const t = String(text || '').trim(), p = /\/t\/?#([A-Za-z0-9_-]{22,40})/.exec(t); if (p) return p[1]
  if (PLAN.test(t) && /[a-z]/.test(t) && /[A-Z0-9_]/.test(t)) return t
  const m = /[?&]invite(?:=|%3D)([A-Za-z0-9-]+)/i.exec(t), c = (m ? m[1] : t).toUpperCase(); return fine(c) ? c : ''
}
```
   and in `shareUrl`: `const s = savedInvite(), c = PLAN.test(s) && /[a-z]/.test(s) ? '' : s` (never pass somebody's plan on with a place link).
2. **`src/Pick.jsx`** `onAsk={p => setSheet({ type: 'share', what: 'ask', place: p })}` (now it opens the send sheet, one tap more).
3. **`src/You.jsx`** Saved: under the list, when there are two or more: `<Button variant="outline" full onClick={() => setSheet({ type: 'share', what: 'ask', places: yes.slice(0, 4).map(r => r.place) })}>Ask friends which one</Button>` (inside `SavedList`, members only: `!guest`).
4. **`vite.config.js`**: a first visit to a plan link on slow signal takes 4.1 s until you can tap (the question itself is there in under 0.5 s). The page has to read index.html first and finds rest.js only after the main file. If the build writes both into t/index.html, two trips go. Not needed to work.

## GOING (App.jsx, store.jsx)
1. Badge: `import { useInbox } from './inbox'`, in Shell `const box = useInbox(app.uid, app.flags.chat)` and `unread={waiting(app) + box.n}` twice. It asks every 45 s, only while the app is on the screen and `chat` is on.
2. Link page on a computer: hide the rail, `const rail = layout !== 'phone' && !(route.page === 't' && app.guest)`. TITLES: `t: 'Where are we eating?', chats: 'Chats', chat: 'Chat'`.
3. A cold `/t` loads two Watch posters nobody sees: do not mount Watch while the first page is `/t`.
4. Words in store.jsx: `need(\`follow ${p.name}\`` -> `need(\`add ${p.name}\``; `need('see people and follow them'` -> `need('see people'`; "Could not follow X." -> "Could not add X."; "Could not unfollow X." -> "Could not remove X.".
5. `/u/name` for a guest is a real page now ("@name wants to eat with you"): `nav('/u/..')` may let guests through.

## TONIGHT (push)
`private.push_message()` sends people to `/friends/<id>`. The page is `/chat/<id>`. Ask for notifications after the first plan: the place for it is `out()` in sheets/AskFriends.jsx, tell me the line and it goes in.

## Everybody
All sheets between people have one door: `setSheet({ type: 'share', place })` send, `{ type: 'share', what: 'ask', place | places }` ask friends, `{ type: 'share', what: 'add' }` add a friend. Nothing to register in Sheets.jsx.

## MERGER: tour.py, lines that change on purpose
- `Follow back` -> `Accept` (the button is called "Accept Test Bo"), `Follow` -> `Add friend`, `Following` -> `Asked`. "Friends" is a word now, not a button; stopping is `Remove friend` at the foot of the page.
- `fill('@test.c')` -> `fill('@test.cy')`: only whole usernames find somebody.
With `Follow back` -> `Accept` and that line the whole of `--only=flows` passes on the fake server (110 steps, 0 failed). On the real SQL it stops at the desk (`the owner switches the demo on`: the demo switch there is still the fake's), everything before it passes.
- `They follow you` -> `They asked you`, `You follow` -> `You asked`.
- The answers to a sent place: button `I'm in: <place>` (was `I'm in`), then `Another night`, `Been there`. `Saved it` and `Not for me` are gone from the screen.
- Send sheet, no friends: the button is `Ask friends`, `Send the link` is Messages / Copy link / More.
