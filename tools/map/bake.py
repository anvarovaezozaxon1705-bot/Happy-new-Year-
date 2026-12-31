# Превращает слои Overture (parquet) в компактные файлы public/map/.
# python3 bake.py <папка с parquet> <public/map>
import sys, json, struct, re, collections, math
import numpy as np, shapely, pyarrow.parquet as pq
from shapely import STRtree
from PIL import Image, ImageDraw
SRC, OUT = sys.argv[1], sys.argv[2]
LON, LAT, KX, KY = 69.11, 41.43, 83630.0, 111130.0
Q, CELL, PACK = 4, 1000, 5      # шаг 0,25 м; ячейка 1 км; в файле 5×5 ячеек
load = lambda n: pq.read_table(f'{SRC}/{n}.parquet')
proj = lambda g: shapely.transform(g, lambda p: np.column_stack([(p[:, 0] - LON) * KX, (LAT - p[:, 1]) * KY]))
geoms = lambda t: proj(shapely.from_wkb(np.array(t['geometry'].to_pylist(), dtype=object)))
def name(n, ru=True):
    if not n: return ''
    c = dict(n.get('common') or [])
    return re.sub(r'\s+', ' ', (c.get('ru') if ru else None) or n.get('primary') or '').strip()

div = load('division_area'); dg = geoms(div); dr = div.to_pylist()
city = next(g for g, r in zip(dg, dr) if r['subtype'] == 'region' and r['names']['primary'] == 'Toshkent')
area = city.buffer(250); shapely.prepare(area)
W, H = math.ceil(area.bounds[2] / 1000) * 1000, math.ceil(area.bounds[3] / 1000) * 1000
print('город, км²', round(city.area / 1e6), 'поле', W, H)
districts = []
for g, r in zip(dg, dr):
    if r['subtype'] == 'county':
        i = g.intersection(city)
        if i.area > 4e6:
            p = max(shapely.get_parts(i.simplify(35)), key=lambda x: x.area)
            districts.append({'n': name(r['names']), 'p': [round(v) for xy in p.exterior.coords for v in xy]})
print([d['n'] for d in districts])

cells = collections.defaultdict(lambda: {'names': {}, 'area': [], 'line': [], 'road': [], 'bld': []})
def vi(o, n):
    while n > 127: o.append(n & 127 | 128); n >>= 7
    o.append(n)
def pts(o, xy, c):
    a = np.rint((np.asarray(xy) - [c[0] * CELL, c[1] * CELL]) * Q).astype(int).tolist()
    d = [a[0]] + [p for q, p in zip(a, a[1:]) if p != q]
    vi(o, len(d)); px = py = 0
    for x, y in d:
        for v in (x - px, y - py): vi(o, v << 1 if v >= 0 else (-v << 1) - 1)
        px, py = x, y
def nid(c, n):
    if not n: return 0
    m = cells[c]['names']; return m.setdefault(n, len(m) + 1)
def over(b):
    for cx in range(max(0, int(b[0] // CELL)), int(b[2] // CELL) + 1):
        for cy in range(max(0, int(b[1] // CELL)), int(b[3] // CELL) + 1): yield cx, cy
def clip(g, kinds):
    for c in over(g.bounds):
        x, y = c[0] * CELL, c[1] * CELL
        for p in shapely.get_parts(shapely.intersection(g, shapely.box(x, y, x + CELL, y + CELL))):
            if p.geom_type == kinds and not p.is_empty: yield c, p

# --- площади ---
AREA = {'grass': 1, 'farmland': 2, 'park': 3, 'garden': 3, 'water': 4, 'pedestrian': 5, 'pitch': 6, 'cemetery': 7, 'stadium': 6, 'industrial': 8, 'orchard': 2, 'meadow': 1, 'golf_course': 1, 'zoo': 3}
W_AREA, OV = [], []
lt = load('land_use'); 
items = [(AREA.get(k), g) for k, g in zip(lt['class'].to_pylist(), geoms(lt))]
wt = load('water'); wr = wt.to_pylist(); wg = geoms(wt)
items += [(4, g) for r, g in zip(wr, wg) if 'Polygon' in g.geom_type and r['class'] not in ('wastewater', 'swimming_pool')]
ORDER = {8: 0, 2: 1, 7: 2, 1: 3, 3: 4, 5: 5, 6: 6, 4: 7}
for k, g in sorted(((k, g) for k, g in items if k), key=lambda i: ORDER[i[0]]):
    if 'Polygon' not in g.geom_type or not area.intersects(g): continue
    g = shapely.make_valid(g.simplify(1)).intersection(area)
    for part in shapely.get_parts(g):
        if part.geom_type != 'Polygon' or part.area < 60: continue
        OV.append((k, part))
        for c, p in clip(part, 'Polygon'):
            o = bytearray([k]); pts(o, p.exterior.coords[:-1], c); cells[c]['area'].append(o)
WW = {'river': 22, 'canal': 9, 'stream': 5}; OL = []
for r, g in zip(wr, wg):
    if g.geom_type == 'LineString' and r['class'] in WW and area.intersects(g):
        g = g.simplify(1).intersection(area); OL.append((WW[r['class']], g))
        for c, p in clip(g, 'LineString'):
            o = bytearray([WW[r['class']]]); pts(o, p.coords, c); cells[c]['line'].append(o)

# --- дороги ---
KIND = {'motorway': 1, 'trunk': 1, 'primary': 2, 'secondary': 3, 'tertiary': 4, 'unclassified': 5, 'residential': 5, 'living_street': 6, 'service': 7, 'pedestrian': 8, 'footway': 9, 'path': 9, 'steps': 9, 'track': 10, 'cycleway': 9}
st = load('segment'); sr = st.select(['class', 'subtype', 'names', 'access_restrictions', 'road_flags']).to_pylist(); sg = geoms(st)
roads, RO, seen_names = [], [], 0
for r, g in zip(sr, sg):
    if not area.intersects(g): continue
    k = KIND.get(r['class']) if r['subtype'] == 'road' else (11 if r['class'] == 'standard_gauge' else None)
    if not k: continue
    flags = {v for f in r['road_flags'] or [] for v in f['values']}
    if 'is_tunnel' in flags or 'is_indoor' in flags: continue
    one = 0
    for a in r['access_restrictions'] or []:
        w = a['when'] or {}
        if a['access_type'] == 'denied' and w.get('heading') and not w.get('mode') and not a['between']: one = 1 if w['heading'] == 'backward' else 2
    g = g.simplify(.6).intersection(area); n = name(r['names']) if k < 9 else ''
    roads.append((k, g)); RO.append((k, g))
    for c, p in clip(g, 'LineString'):
        o = bytearray([k, one | (4 if 'is_bridge' in flags else 0)]); vi(o, nid(c, n)); pts(o, p.coords, c); cells[c]['road'].append((k, o))
print('дорог', len(roads))
drive = [g for k, g in roads if k <= 8]
tree = STRtree(np.array(drive, dtype=object))

# --- здания ---
bt = load('building'); bg = geoms(bt); hs = bt['height'].to_pylist(); fl = bt['num_floors'].to_pylist(); cl = bt['class'].to_pylist(); nm = bt['names'].to_pylist()
inside = shapely.intersects(area, bg); ar = shapely.area(bg)
near = tree.query(bg, predicate='dwithin', distance=2.6); ghost = np.zeros(len(bg), bool); ghost[np.unique(near[0])] = True
SKIP = re.compile(r'минист|оборон|прокур|вооруж|резиден|агентств|комитет|сенат|палата|войск|воин|полиц|МВД|посольств|embassy|ombor|склад|прокат|подстанц|котельн', re.I)
B, count, sizes = [], 0, bytearray()
simple = shapely.simplify(bg, .5)
for i in np.nonzero(inside & (ar > 14))[0]:
    for p in shapely.get_parts(simple[i]):
        if p.geom_type != 'Polygon' or p.area < 14: continue
        a, m = p.area, p.length
        f = fl[i] or ((hs[i] or 0) / 3)
        if not f:
            # Высоты в данных почти нет: длинные крупные корпуса считаем многоэтажками.
            thin = 4 * a / m
            f = 1 if a < 260 else 4 if a > 420 and thin < 22 and cl[i] not in ('retail', 'industrial', 'warehouse', 'garage', 'garages', 'school', 'kindergarten') else 2
        x, y = p.representative_point().coords[0]; c = (int(x // CELL), int(y // CELL))
        if c[0] < 0 or c[1] < 0: continue
        n = name(nm[i]) if nm[i] and a > 700 else ''
        if n and (SKIP.search(n) or len(n) > 42): n = ''
        o = bytearray([max(1, min(60, round(f))), int(ghost[i])]); vi(o, nid(c, n)); xy = p.exterior.coords[:-1]; pts(o, xy, c); cells[c]['bld'].append(o)
        B.append((p, a, bool(n), p.area / max(1, shapely.box(*p.bounds).area))); count += 1
print('зданий', count, 'на дороге', int(ghost[inside].sum()))

# --- упаковка ---
packs = collections.defaultdict(list)
for c, d in cells.items():
    if c[0] * CELL >= W or c[1] * CELL >= H: continue
    o = bytearray(); t = json.dumps(list(d['names']), ensure_ascii=False, separators=(',', ':')).encode(); vi(o, len(t)); o += t
    for k in ('area', 'line', 'road', 'bld'):
        l = [r[1] for r in sorted(d[k], key=lambda r: -r[0])] if k == 'road' else d[k]
        vi(o, len(l))
        for r in l: o += r
    packs[c[0] // PACK, c[1] // PACK].append((c, bytes(o)))
total = 0
for (px, py), l in packs.items():
    head = struct.pack('<H', len(l)); off = 2 + 10 * len(l); body = b''
    for (cx, cy), o in l: head += struct.pack('<BBII', cx, cy, off + len(body), len(o)); body += o
    open(f'{OUT}/{px}-{py}.bin', 'wb').write(head + body); total += len(head + body)
print('файлов', len(packs), 'МБ', round(total / 1e6, 1), 'крупнейший КБ', max(sum(len(o) for _, o in l) for l in packs.values()) >> 10)

# --- места: привязка к ближайшей пешей точке связной сети ---
par = {}
def find(a):
    while par.setdefault(a, a) != a: par[a] = par[par[a]]; a = par[a]
    return a
walk = [(k, g) for (k, g) in roads if k in (3, 4, 5, 6, 7, 8, 9)]
for k, g in roads:
    if k > 10: continue
    for part in shapely.get_parts(g):
        q = [tuple(p) for p in np.rint(np.asarray(part.coords)).astype(int).tolist()]
        for a, b in zip(q, q[1:]): par[find(a)] = find(b)
big = collections.Counter(find(a) for a in list(par)).most_common(1)[0][0]
W2 = [g for k, g in walk if g.geom_type == 'LineString' and find(tuple(np.rint(np.asarray(g.coords[0])).astype(int).tolist())) == big]
wtree = STRtree(np.array(W2, dtype=object)); btree = STRtree(np.array([b[0] for b in B], dtype=object))
solid = STRtree(np.array([bg[i] for i in np.nonzero(inside & ~ghost)[0]], dtype=object))
def snap(lon, lat):
    p = shapely.Point((lon - LON) * KX, (LAT - lat) * KY); best = None
    for j in wtree.query(p, predicate='dwithin', distance=400):
        g = W2[j]
        for s in np.arange(0, g.length + 1, 6):
            q = g.interpolate(s); d = q.distance(p)
            if (best is None or d < best[0]) and not len(solid.query(q, predicate='dwithin', distance=4)): best = (d, q)
    return [round(best[1].x), round(best[1].y)]
SPOTS = {'square': (69.2798, 41.3113), 'santa': (69.2794, 41.3109), 'broadway': (69.2745, 41.3118), 'park': (69.2414, 41.3018), 'magic': (69.2451, 41.3036), 'alay': (69.2822, 41.3186),
  'chorsu': (69.2351, 41.3262), 'chorsu2': (69.2342, 41.3275), 'circus': (69.2430, 41.3240), 'citypark': (69.2484, 41.3165), 'tv': (69.2848, 41.3449), 'tv2': (69.2838, 41.3465), 'compass': (69.3287, 41.2380), 'vokzal': (69.2870, 41.2918),
  'humo': (69.2519, 41.3066), 'library': (69.2745, 41.3164), 'theatre': (69.2715, 41.3100), 'zoo': (69.3122, 41.3398), 'central': (69.2985, 41.3125), 'home': (69.2972, 41.3142), 'stadium': (69.2126, 41.2810),
  'anhor': (69.2667, 41.3257), 'eco': (69.2955, 41.3097), 'victory': (69.2237, 41.3539), 'airport': (69.2671, 41.2630), 'newtash': (69.4385, 41.3287), 'novza': (69.2236, 41.2923), 'yunusobod': (69.2923, 41.3672), 'sergeli': (69.2222, 41.2222), 'forum': (69.2826, 41.3102), 'car': (69.2806, 41.3098)}
spots = {k: snap(*v) for k, v in SPOTS.items()}
metro, ir = [], load('infrastructure'); used = set()
for r, g in zip(ir.to_pylist(), geoms(ir)):
    if r['class'] == 'subway_station' and r['names'] and r['names']['primary'] not in used and area.contains(g.centroid):
        used.add(r['names']['primary']); c = g.centroid; metro.append({'n': name(r['names']), 'p': snap(c.x / KX + LON, LAT - c.y / KY)})
print('метро', len(metro))
photos = []
for k in ('square', 'broadway', 'magic', 'chorsu', 'vokzal', 'library', 'central', 'compass', 'tv', 'citypark'):
    p = shapely.Point(spots[k]); c = [j for j in btree.query(p, predicate='dwithin', distance=500) if 700 < B[j][1] < 7000 and not B[j][2] and B[j][3] > .5]
    c = sorted(c, key=lambda j: B[j][0].distance(p))[:1]
    for j in c:
        q = B[j][0].centroid; e = [round(q.x), round(q.y), round(math.sqrt(B[j][1]) * .92)]
        if e not in photos: photos.append(e)
json.dump({'w': W, 'h': H, 'cell': CELL, 'pack': PACK, 'packs': sorted(f'{a}-{b}' for a, b in packs), 'spots': spots, 'metro': sorted(metro, key=lambda m: m['n']), 'photos': photos, 'districts': districts, 'buildings': count,
  'border': [round(v) for xy in max(shapely.get_parts(city.simplify(30)), key=lambda x: x.area).exterior.coords for v in xy]}, open(f'{OUT}/city.json', 'w'), ensure_ascii=False, separators=(',', ':'))

# --- обзорная карта ---
S = 6144; k = S / W; im = Image.new('RGB', (S, int(H * k)), '#050817'); d = ImageDraw.Draw(im)
P = lambda c: [(x * k, y * k) for x, y in c]
for g in shapely.get_parts(city): d.polygon(P(g.exterior.coords), fill='#0b1333')
COL = {1: '#103a3a', 2: '#0d2130', 3: '#12594a', 4: '#2f7fd0', 5: '#26315f', 6: '#1a5a4c', 7: '#13283a', 8: '#151a3c'}
for a, g in OV: d.polygon(P(g.exterior.coords), fill=COL[a])
for w, g in OL:
    for p in shapely.get_parts(g):
        if p.geom_type == 'LineString': d.line(P(p.coords), fill='#2f7fd0', width=max(2, round(w * k)))
for b in B: d.polygon(P(b[0].exterior.coords), fill='#3b4c96' if b[1] < 400 else '#6a5fd0')
for kd, col, w in ((7, '#26336b', 1), (6, '#2e3d7c', 1), (5, '#3a4c96', 2), (11, '#6d5a8a', 2), (4, '#5b77cf', 3), (3, '#6f9cf0', 5), (2, '#8fd0ff', 6), (1, '#ffffff', 8)):
    for a, g in RO:
        if a == kd:
            for p in shapely.get_parts(g):
                if p.geom_type == 'LineString': d.line(P(p.coords), fill=col, width=w)
im.resize((3072, int(H * k) // 2), Image.LANCZOS).save(f'{OUT}/city.webp', quality=78, method=6)
print(spots)
