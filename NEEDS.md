# NEEDS from TONIGHT

## 1. SQL on live, in this order
`fix_going.sql`, `fix_people.sql`, `fix_shop.sql`, `fix_tonight.sql`. `fix_people.sql` has its own `begin;` and `commit;`: take those two lines out if all four must be ONE transaction (as they are, its commit ends yours). `shop_page` is in fix_shop and fix_tonight; the last one has both changes.
Test: `(echo "begin;"; cat tests/_setup.sql tests/fix_tonight_t.sql) | psql` on a copy, ends in ALL PASSED.

## 2. Push: what must be created (nothing buzzes until all of it is there)
1. Rafael, on his own computer: `npx web-push generate-vapid-keys` (makes a public and a private key), and a long random text for PUSH_KEY (`openssl rand -hex 32`). He types the private one and PUSH_KEY into Supabase himself, never in a chat or a file.
2. Supabase > Edge Functions > Secrets: `VAPID_PUBLIC`, `VAPID_PRIVATE`, `VAPID_SUBJECT` (`mailto:` + the app's address), `PUSH_KEY`.
3. Supabase > Vault: `push_url` = https://oawndumyoobvmcrxldpj.supabase.co/functions/v1/push and `push_key` = the same text as PUSH_KEY.
4. Main: deploy plan2/functions/push (index.ts, webpush.ts; not push.test.mjs) with verify_jwt OFF.
5. Main, SQL, the public key only: `insert into private.settings values('vapid_public','"THE PUBLIC KEY"') on conflict(key) do update set value=excluded.value;`
6. Main: `create extension pg_net` and `pg_cron`, the jobs of 010 (`push_clock`), and check that `ask_clock` is in cron.job (fix_tonight adds it when pg_cron is there; if pg_cron comes later run `select cron.schedule('ask_clock','* * * * *','select private.ask_clock()')`).
7. Rafael's desk: Notifications on, test on his iPhone Home Screen app, then Questions to shops.

## 3. store.jsx (GOING)
- A tapped notification turns the open app to its page, instead of loading it again:
  `const navRef = useRef(); navRef.current = nav; useEffect(() => { const f = e => { e.preventDefault(); navRef.current(e.detail) }; addEventListener('sb:go', f); return () => removeEventListener('sb:go', f) }, [])`
  Links like `/t#token` need the hash: for those do not call preventDefault, the page loads there.
- signOut, before `db.signOut()`: `await import('./push').then(m => Promise.race([m.turnOff(), new Promise(r => setTimeout(r, 3000))])).catch(() => {})`. Without it the next person on that phone hears the last one's news.
- `trip_start` with `p_eta_min`: Tonight shows "on their way" with a time only when it is sent.
## 4. App.jsx (GOING)
- On a tablet hide our own rail on the shop's side: `{rail && route.page !== 'shop' && <NavRail`. It takes 208 px and lights up "Watch".
- TITLES: shop 'Your shop', ask 'Your question'.
## 5. Dock.jsx (GOING)
- A bar while a question is open: `const a = useAskBar()` from './sheets/Ask' -> null or `{ id, place, waiting, text }`; tap: `nav('/ask/' + a.id)`.
## 6. PEOPLE
- After a plan was sent: `import('./push').then(m => m.offer({ setSheet, why: 'plan' }))`, after a sent place `why: 'place'`. It asks once in 60 days and does nothing while push is off.
## 7. SHOP
- `page.days[].why` is 'early' | 'kitchen' | 'sold' when the team closed early tonight. Show "Kitchen closed" or "Sold out for today" instead of "Closed". Without it the page only says closed.
- `page.special` { title, cents, photo_path, ends_at }: one line on the page and in Discover.
## 8. Files without an owner this wave that I touched
- Sheets.jsx: two imports and `Object.assign(ALL, { ask: Ask, notify: Notify })`. Settings.jsx: the row Notifications, only when push works. places.js, one line: `byKey` also finds a place by its row id. Links in notifications (`/shop/<row id>`, `/place/<row id>`) stayed blank without it.
## 9. Tests
- `SB_PORT=5760 SB_TEMPLATE=<copy of bun with the four fix files> python3 test/tonight.py` · `node plan2/functions/push/push.test.mjs` (Node 22.18+; `SB=http://localhost:5760` adds the run against the real SQL).
