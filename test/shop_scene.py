"""Four made-up shops for tests and pictures: a pizza place, a halal cart, a pho place, a bakery. Needs test/real-server.mjs on SB_PORT.
  import shop_scene as S; S.scene()  -> { 'pizza': place id, ... }      The photos are stock pictures of the repo (src/demo, src/parked/photos), never shown as a real shop's."""
import io, json, os, urllib.request
from PIL import Image
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); P = int(os.environ.get('SB_PORT', 5740)); F = f'http://localhost:{P}'
def post(p, b={}, h={}): return urllib.request.urlopen(urllib.request.Request(F + p, b if isinstance(b, bytes) else json.dumps(b).encode(), {'content-type': 'application/json', **h})).read()
def sql(q): return json.loads(post('/__sql', {'q': q}))
def run(q): post('/__run', {'q': q})
def q(v): return 'null' if v is None else 'true' if v is True else 'false' if v is False else str(v) if isinstance(v, (int, float)) else "'" + (json.dumps(v) if isinstance(v, (dict, list)) else v).replace("'", "''") + "'"
def token(who='testme'): return json.loads(post('/auth/v1/token?grant_type=password', {'email': who + '@example.com', 'password': 'password1'}))['access_token']
def pic(name): return Image.open(next(p for p in (f'{ROOT}/src/demo/{name}.webp', f'{ROOT}/src/parked/photos/{name}.webp') if os.path.exists(p))).convert('RGB')
def crop(im, r, top=.5):
    w, h = im.size; cw, ch = (w, round(w / r)) if w / h < r else (round(h * r), h); x, y = (w - cw) // 2, round((h - ch) * top); return im.crop((x, y, x + cw, y + ch))
def put(tok, path, im, size):
    b = io.BytesIO(); im.resize(size, Image.LANCZOS).save(b, 'JPEG', quality=84)
    post('/storage/v1/object/shops/' + path, b.getvalue(), {'content-type': 'image/jpeg', 'authorization': 'Bearer ' + tok})
WEEK = lambda a, b, off=(): [[] if d in off else [[a, b]] for d in range(7)]
SHOPS = {
  'pizza': dict(osm='node/9001', name='Slice Brothers', cuisine='Pizza', street='6912 Torresdale Ave', at=(.003, .002), page=dict(tone='red', hero='photo', sign='awning', cover='pizza_margherita', known='the wood fired pie', line='Two brothers, one oven, since 1998.', signed='Sal and Vince', why='It is the pie our mom makes on Sunday.', phone='(215) 555-0144', facts=dict(high_chairs=True, parking=True, outside=True), week=WEEK(660, 1320, (0,))),
    dishes=[('Margherita', 1400, 'San Marzano tomato, fresh basil', 'pizza_margherita', 'Pies'), ('Pepperoni pie', 1650, 'Cups that hold a little oil', 'pizza_meat', 'Pies'), ('Three cheese', 1500, None, 'pizza_cheese', 'Pies'), ('Mozzarella sticks', 800, 'Six, with red sauce', 'mozz_sticks', 'Sides'), ('Garlic knots', 600, 'Six', None, 'Sides'), ('Cannoli', 450, None, None, 'Sides')], special=('Clam pie', 1900)),
  'halal': dict(osm='node/9002', name='Kabul Corner', cuisine='Halal', street='Cottman Ave and Frankford Ave', at=(-.002, .003), page=dict(tone='orange', hero='dish', sign='bite', dish='chili', known='lamb over rice', line='Same corner, same spices, every night until late.', signed='Hamid', why='The white sauce took me six years.', facts=dict(halal=True, cash_only=True), week=WEEK(660, 1560)),
    dishes=[('Lamb over rice', 1100, 'White sauce, hot sauce, both', 'chili', None), ('Chicken over rice', 1000, None, 'demo_curry', None), ('Falafel plate', 900, 'Fried when you order', 'croquettes', None), ('Fries with sauce', 500, None, 'fries_handcut', None), ('Mint tea', 200, None, None, None)], special=None),
  'pho': dict(osm='node/9003', name='Phở Cô Ba', cuisine='Vietnamese', street='7123 Castor Ave', at=(.004, -.004), page=dict(tone='steak', hero='dish', sign='board', dish='demo_noodle_soup', known='broth that cooks 14 hours', line='My grandmother opens the pot at five. We open the door at ten.', signed='Linh', why='Order it when you are sick. Or when you are not.', phone='(215) 555-0171', facts=dict(high_chairs=True, step_free=True, vegetarian=True), week=WEEK(600, 1260, (1,))),
    dishes=[('Beef noodle soup', 1350, 'Rare beef, brisket, herbs on the side', 'demo_noodle_soup', 'Soups'), ('Shrimp and egg noodles', 1450, None, 'demo_ramen_egg', 'Soups'), ('Pan fried dumplings', 750, 'Six, crisp on one side', 'gyoza', 'Small plates'), ('Edamame', 450, None, 'edamame', 'Small plates'), ('Iced coffee', 500, 'Condensed milk, very strong', None, 'Drinks')], special=None),
  'bakery': dict(osm='node/9004', name='Marta\u2019s Oven', cuisine='Bakery', street='3301 Princeton Ave', at=(-.004, -.002), page=dict(tone='butter', hero='photo', sign='slab', cover='croissant', known='croissants at 6am', line='If the light is on, the bread is hot. Knock.', signed='Marta', why='27 layers. I count.', facts=dict(step_free=True, outside=True), week=WEEK(360, 900, (6,))),
    dishes=[('Butter croissant', 375, 'Warm until about eight', 'croissant', 'Baked today'), ('Glazed donuts', 250, None, 'demo_donuts', 'Baked today'), ('Soft pretzel', 300, 'The way Philly likes it', 'pretzel_soft', 'Baked today'), ('Cheese empanada', 400, None, 'empanadas', 'Baked today'), ('Oat latte', 525, None, 'latte_oat', 'Coffee')], special=('Pistachio croissant', 475)),
}
def scene(team='test.me', only=None, **o):
    post('/__reset', {'scene': 'full', **o}); tok = token(); out = {}
    for k, s in SHOPS.items():
        if only and k not in only: continue
        run(f"insert into public.places(osm_id,name,cuisine,kind,street,lat,lng) values({q(s['osm'])},{q(s['name'])},{q(s['cuisine'])},'food',{q(s['street'])},{40.0362 + s['at'][0]},{-75.0465 + s['at'][1]})")
        i = sql(f"select id from public.places where osm_id={q(s['osm'])}")[0]['id']; out[k] = i; g = s['page']
        for kind, r, size in (('cover', 1080 / 1200, (1080, 1200)), ('dish', 1, (1000, 1000))):
            if g.get(kind): put(tok, f'{i}/{kind}.jpg', crop(pic(g[kind]), r, .56 if kind == 'cover' else .5 if g[kind] != 'chili' else .5), size)
        run(f"insert into public.shop_pages(place_id,live,tone,hero,sign,cover_path,cover_kind,dish_path,cut_state,known,line,signed,pick_why,facts,week,hours_ok_at,phone) values({q(i)},true,{q(g['tone'])},{q(g['hero'])},{q(g['sign'])},{q(i + '/cover.jpg') if g.get('cover') else 'null'},'image',{q(i + '/dish.jpg') if g.get('dish') else 'null'},'{'waiting' if g.get('dish') else 'none'}',{q(g['known'])},{q(g['line'])},{q(g['signed'])},{q(g['why'])},{q(g['facts'])},{q(g['week'])},now(),{q(g.get('phone'))})")
        for n, (name, cents, words, photo, sec) in enumerate(s['dishes']):
            if photo: im = crop(pic(photo), .8); put(tok, f'{i}/d{n}.jpg', im, (1080, 1350)); put(tok, f'{i}/d{n}-s.jpg', im, (480, 600))
            run(f"insert into public.dishes(place_id,name,cents,words,photo_path,section,sort) values({q(i)},{q(name)},{cents},{q(words)},{q(f'{i}/d{n}.jpg') if photo else 'null'},{q(sec)},{n})")
        run(f"update public.shop_pages set pick_dish=(select id from public.dishes where place_id={q(i)} order by sort limit 1) where place_id={q(i)}")
        if s['special']: run(f"insert into public.specials(place_id,title,cents,ends_at) values({q(i)},{q(s['special'][0])},{s['special'][1]},now()+interval '5 hours')")
        if team: run(f"insert into public.place_team(place_id,user_id,role) select {q(i)},id,'owner' from public.profiles where username={q(team)}")
    return out
if __name__ == '__main__': print(scene())
