# ScrollBite Owner Mode — brief (Dec 14 2026)

**Idea:** every restaurant page is a saved **config** (theme + ordered blocks + media). One renderer draws it. Owners edit the config with a **live phone preview** that uses the same renderer customers see. Curated choices, not total freedom, so no page can look ugly.

## 1. Config schema (one jsonb object per restaurant)
```js
{
  v: 1, placeId: 'slice', template: 'classic' | 'diner' | 'street' | 'bakery' | 'date',
  theme: { accent: '#FF5A2C', font: 'grotesk' | 'slab' | 'poster' | 'serif', hero: 'classic' | 'diner' | 'street' | 'bakery' | 'date', menuStyle: 'list' | 'grid' },
  logo: null | url,                                   // square, shown in a circle
  cover: { kind: 'dish' | 'photo' | 'video', dish, src, status: 'live' | 'pending' | 'rejected' },
  blocks: [{ id: 'hero', on: true }, { id: 'signature', on }, { id: 'special', on }, { id: 'deals', on },
           { id: 'menu', on }, { id: 'story', on }, { id: 'gallery', on }, { id: 'hours', on }, { id: 'reviews', on }],
  touches: { cta: 'Grab a slice', badges: ['Since 1987', 'Family owned'], tagline, pinned: 's1', highlights: [{ label, dish }] },
  story: { title, text, by, photo },
  special: { itemId, note },                          // today's special
  menu: { items: { [itemId]: { price, photo, tags, soldOut } }, added: [ { id, name, price, cat, desc, photo, tags, soldOut } ] },
  team: [{ name, role: 'owner' | 'manager' }], updated: ts
}
```
No config saved = the old ScrollBite look (template `classic`), so nothing breaks.

## 2. Curated options
- **Logo**, **cover** (dish photo, own photo, or video), **accent**: 8 curated + custom hex. Custom runs a contrast check: if it is too dark on the page it gets lightened, and button text flips dark/light automatically.
- **4 font pairs**: Grotesk (Bricolage/Inter, default), Slab (Alfa Slab One), Poster (Anton), Serif (Fraunces). Body text always Inter.
- **4 vibe templates** (starting points, not locks): Cozy diner, Street food, Bakery, Date night. Each sets accent, font, hero layout, menu style and block order. Owner can change anything after.

## 3. Blocks (reorder + show/hide; hero is always first)
Hero (photo or video) · Signature dish (pinned) · Today's special · Deals · Menu · Our story (owner photo) · Gallery · Hours & map · Reviews.

## 4. Signature touches
Custom order-button label · badges ("Since 1987", "Family owned", "Halal", "Cash only"...) · pinned dish (also leads their feed card) · tagline · story highlights (round bubbles under the hero).

## 5. Menu manager
Per item: photo (or clip later), price, tags (Spicy, Vegan, New, Chef pick...), sold out, special today. Add new items. The swipe deck and feed build from the same menu (sold-out items drop out).

## 6. Owner dashboard
Views · Order taps · Saves · Deal redeems · Top dish this week, with a 7-day bar. Phase 1 = sample numbers + this device's real taps.

## 7. Roles + moderation
- **Owner**: everything, incl. look, team and claim. **Manager**: menu, specials, deals, story text; no look/team.
- Text and photo edits go **live instantly** (reportable). **Videos go to an approval queue**; customers see the photo until approved. Anyone can report a page; reports go to the admin queue.

## 8. Phases
1. **Local-data owner mode** (this branch): claim a demo place, editor + live preview, renderer, menu manager, dashboard. All through `src/api.js` → `ownerApi.js`, saved in localStorage.
2. **Supabase**: tables `restaurant_pages(place_id pk, config jsonb, updated_at)`, `restaurant_members(place_id, user_id, role)`, `menu_items`, `page_events(place_id, kind, ts)`; RLS: anyone reads; members with role owner/manager update their place (manager limited by a column check in an RPC); videos in Storage with `status`.
3. **Claim flow** (verify by phone call/email to the listed business, or Google Business link) + admin queue (videos, reports, claims) + report/block + Terms/Privacy.

## 9. Money
Full customization is **free** forever (pages looking great = the app looks great). Paid layer later: **boost** (more feed reach) + **deeper analytics** (per-dish funnel, hours heatmap, compare weeks).
