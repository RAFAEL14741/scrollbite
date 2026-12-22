#!/usr/bin/env python3
"""Our own Philadelphia places: turns an OpenStreetMap export into public/places/ (read by src/tiles.js). Nothing is downloaded here.
  1. Somebody gets the export (Geofabrik's Pennsylvania file, cut to the box below) and runs osmium:
       osmium extract -b -75.4,39.8,-74.9,40.2 pennsylvania-latest.osm.pbf -o philly.osm.pbf
       osmium tags-filter philly.osm.pbf nwr/amenity=restaurant,cafe,fast_food,bar,pub,ice_cream,biergarten nwr/shop=bakery,coffee,deli,pastry,confectionery,ice_cream -o food.osm.pbf
       osmium export food.osm.pbf -u type_id -f geojsonseq -o food.geojsonseq
  2. python3 scripts/places.py food.geojsonseq --covers=39.8,-75.4,40.2,-74.9
  --covers = south,west,north,east of the area the export holds IN FULL. Inside it a square without a file means "no food here", and the app asks
             nobody else. Leave it out when you are not sure (Pennsylvania alone ends at the river: New Jersey is missing in it).
  --out=DIR (public/places)   --least=1500: fewer places than this and nothing is written, the files from last time stay.
OpenStreetMap must stay credited in the app (it is, OsmCredit). Once a month is enough."""
import sys, os, json, math, datetime, shutil, tempfile
STEP = 0.02 # degrees. The app cuts the same way: floor(lat / STEP) _ floor(lng / STEP), both in 64 bit floats
BOX = (39.8, -75.4, 40.2, -74.9) # the server takes no place outside this
AMENITY = {'restaurant', 'cafe', 'fast_food', 'bar', 'pub', 'ice_cream', 'biergarten'}; SHOP = {'bakery', 'coffee', 'deli', 'pastry', 'confectionery', 'ice_cream'}
KEEP = {'name', 'amenity', 'shop', 'cuisine', 'opening_hours', 'phone', 'contact:phone', 'website', 'contact:website', 'brand', 'outdoor_seating', 'wheelchair', 'highchair', 'takeaway',
        'addr:housenumber', 'addr:street', 'addr:neighbourhood', 'addr:suburb', 'addr:city'}
LONG = {'opening_hours': 200, 'website': 200, 'contact:website': 200}

def who(fid):
    """'n12' -> ('node', 12). osmium gives areas their own numbers: twice the way's, or twice the relation's plus one."""
    k, n = str(fid)[:1], int(str(fid)[1:])
    if k == 'n': return 'node', n
    if k == 'w': return 'way', n
    if k == 'r': return 'relation', n
    if k == 'a': return ('relation', (n - 1) // 2) if n % 2 else ('way', n // 2)
    raise ValueError(fid)
def spots(c): return [c] if c and isinstance(c[0], (int, float)) else [p for x in c for p in spots(x)]
def middle(g):
    """The middle of the box around it, what Overpass calls center."""
    p = spots(g['coordinates']); x, y = [a[0] for a in p], [a[1] for a in p]; return (min(y) + max(y)) / 2, (min(x) + max(x)) / 2
def element(f):
    """One line of the export -> an Overpass element, or None when it is not somewhere to eat with a name."""
    t = f.get('properties') or {}; name = str(t.get('name') or '').strip()
    if not name or not (t.get('amenity') in AMENITY or t.get('shop') in SHOP) or t.get('disused') == 'yes' or t.get('opening_hours') in ('closed', 'off'): return None
    kind, n = who(f['id']); lat, lon = middle(f['geometry']); s, w, no, e = BOX
    if not (s <= lat <= no and w <= lon <= e): return None
    tags = {k: str(v).strip()[:LONG.get(k, 80)] for k, v in t.items() if (k in KEEP or k.startswith('diet:')) and str(v).strip() and len(str(v)) <= (400 if k in LONG else 200)}
    return {'type': kind, 'id': n, 'lat': round(lat, 6), 'lon': round(lon, 6), 'tags': tags}
def square(e): return f"{math.floor(e['lat'] / STEP)}_{math.floor(e['lon'] / STEP)}"
def read(path):
    found, broken = {}, 0
    with open(path, encoding='utf-8') as fh:
        for line in fh:
            line = line.strip('\x1e \r\n')
            if not line: continue
            try: e = element(json.loads(line))
            except (ValueError, KeyError, IndexError, TypeError): broken += 1; continue
            if e and (e['type'], e['id']) not in found: found[(e['type'], e['id'])] = e
    return list(found.values()), broken
def build(places, covers=None, day=None):
    """-> { file name: what goes in it }"""
    by = {}
    for e in sorted(places, key=lambda e: (e['type'], e['id'])): by.setdefault(square(e), []).append(e)
    n = lambda *k: sum(1 for e in places if any(x in e['tags'] for x in k))
    stats = {'made': day or datetime.date.today().isoformat(), 'places': len(places), 'hours': n('opening_hours'), 'phone': n('phone', 'contact:phone'), 'street': n('addr:street'), 'cuisine': n('cuisine'), 'diet': sum(1 for e in places if any(k.startswith('diet:') for k in e['tags']))}
    if covers: stats['box'] = list(covers)
    return {'index.json': {'step': STEP, 'squares': sorted(by), 'stats': stats}, 'ids.json': {e['type'][0] + str(e['id']): s for s, l in sorted(by.items()) for e in l}, **{s + '.json': l for s, l in by.items()}}
def write(files, out):
    """A whole new folder first, then it takes the place of the old one: a try that breaks half way leaves the old files."""
    out = os.path.abspath(out); os.makedirs(os.path.dirname(out), exist_ok=True); tmp = tempfile.mkdtemp(prefix='.places-', dir=os.path.dirname(out)); os.chmod(tmp, 0o755)
    for name, x in files.items():
        with open(os.path.join(tmp, name), 'w', encoding='utf-8') as fh: json.dump(x, fh, ensure_ascii=False, separators=(',', ':'))
    old = out + '.old'
    if os.path.isdir(out): os.rename(out, old)
    os.rename(tmp, out); shutil.rmtree(old, ignore_errors=True)
def main(args):
    opt = dict(a[2:].split('=', 1) for a in args if a.startswith('--') and '=' in a); src = [a for a in args if not a.startswith('--')]
    if len(src) != 1: sys.exit(__doc__)
    out = opt.get('out') or os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'public', 'places'); least = int(opt.get('least', 1500))
    covers = [float(x) for x in opt['covers'].split(',')] if 'covers' in opt else None
    if covers and not (len(covers) == 4 and covers[0] < covers[2] and covers[1] < covers[3]): sys.exit('--covers is south,west,north,east')
    places, broken = read(src[0])
    if len(places) < least: sys.exit(f'Only {len(places)} places in {src[0]} ({broken} lines not readable), fewer than {least}. Nothing written, the old files stay.')
    files = build(places, covers); write(files, out); s = files['index.json']['stats']
    print(f"{s['places']} places in {len(files) - 2} squares -> {out}. Hours {s['hours']}, phone {s['phone']}, street {s['street']}, diet {s['diet']}. {broken} lines not readable.")
if __name__ == '__main__': main(sys.argv[1:])
