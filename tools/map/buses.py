# Прокладывает автобусные маршруты по настоящим дорогам, остановки берёт из карты.
# python3 buses.py <папка с parquet> <public/map>
import sys, json, heapq, math, collections, re
import numpy as np, shapely, pyarrow.parquet as pq
from shapely import STRtree
SRC, OUT = sys.argv[1], sys.argv[2]
LON, LAT, KX, KY = 69.11, 41.43, 83630.0, 111130.0
load = lambda n: pq.read_table(f'{SRC}/{n}.parquet')
geoms = lambda t: shapely.transform(shapely.from_wkb(np.array(t['geometry'].to_pylist(), dtype=object)), lambda p: np.column_stack([(p[:, 0] - LON) * KX, (LAT - p[:, 1]) * KY]))
city = json.load(open(f'{OUT}/city.json')); S = city['spots']
COST = {'trunk': 1.25, 'motorway': 2, 'primary': 1, 'secondary': 1, 'tertiary': 1.15, 'unclassified': 1.8, 'residential': 2.2}
st = load('segment'); rows = st.select(['class', 'subtype', 'access_restrictions', 'road_flags']).to_pylist()
G = collections.defaultdict(list); pos = {}
for r, g in zip(rows, geoms(st)):
    c = COST.get(r['class'])
    if r['subtype'] != 'road' or not c: continue
    if 'is_tunnel' in {v for f in r['road_flags'] or [] for v in f['values']}: continue  # тоннелей в игре нет
    one = 0
    for a in r['access_restrictions'] or []:
        w = a['when'] or {}
        if a['access_type'] == 'denied' and w.get('heading') and not w.get('mode') and not a['between']: one = 1 if w['heading'] == 'backward' else 2
    p = np.asarray(g.coords); q = [tuple(x) for x in np.rint(p * 2).astype(int).tolist()]
    for i in range(len(q) - 1):
        if q[i] == q[i + 1]: continue
        d = math.dist(p[i], p[i + 1]) * c; pos[q[i]] = p[i]; pos[q[i + 1]] = p[i + 1]
        if one != 2: G[q[i]].append((q[i + 1], d))
        if one != 1: G[q[i + 1]].append((q[i], d))
# Только большая связная часть, иначе старт может попасть в тупик
def reach(a, g):
    seen, q = {a}, [a]
    while q:
        for b, _ in g[q.pop()]:
            if b not in seen: seen.add(b); q.append(b)
    return seen
R = collections.defaultdict(list)
for a in list(G):
    for b, d in G[a]: R[b].append((a, d))
hub = min(pos, key=lambda k: math.dist(pos[k], S['square']))
core = reach(hub, G) & reach(hub, R); keys = list(core); tree = STRtree([shapely.Point(pos[k]) for k in keys])
print('узлов', len(pos), 'связных', len(core))
near = lambda s: keys[tree.nearest(shapely.Point(S[s]))]
def path(a, b):
    D, P, h = {a: 0}, {}, [(0, a)]
    while h:
        d, x = heapq.heappop(h)
        if x == b: break
        if d > D[x]: continue
        for y, c in G[x]:
            n = d + c
            if n < D.get(y, 1e18): D[y] = n; P[y] = x; heapq.heappush(h, (n, y))
    out = [b]
    while out[-1] != a: out.append(P[out[-1]])
    return out[::-1]
inf = load('infrastructure'); ir = inf.to_pylist(); stops = []
for r, g in zip(ir, geoms(inf)):
    if r['class'] == 'bus_stop':
        n = (r['names'] or {}); c = dict(n.get('common') or []); t = c.get('ru') or n.get('primary') or ''
        stops.append((g.centroid, re.sub(r'\s+', ' ', t).strip()))
named = sum(bool(s[1]) for s in stops); print('остановок', len(stops), 'с названием', named)
# Номера маршрутов игровые: настоящие маршруты в открытых данных не указаны.
LINES = [('1', '#1f8a4c', ['chorsu', 'circus', 'citypark', 'broadway', 'square', 'central']), ('2', '#1f6fd0', ['vokzal', 'square', 'alay', 'tv', 'yunusobod']), ('3', '#c7432b', ['airport', 'vokzal', 'humo', 'magic', 'novza']),
         ('4', '#8a4fd0', ['sergeli', 'stadium', 'park', 'citypark', 'chorsu']), ('5', '#d08a1f', ['square', 'central', 'zoo', 'newtash']), ('6', '#0f9a9a', ['compass', 'vokzal', 'theatre', 'chorsu', 'victory'])]
res = []
for num, col, via in LINES:
    for back in (0, 1):
        v = [near(s) for s in (via[::-1] if back else via)]; nodes = [v[0]]
        for a, b in zip(v, v[1:]): nodes += path(a, b)[1:]
        line = shapely.LineString([pos[k] for k in nodes]); xy = np.asarray(line.coords)
        cand = []
        for pt, nm in stops:
            if line.distance(pt) > 22: continue
            s = line.project(pt); a, b = np.asarray(line.interpolate(max(0, s - 3)).coords[0]), np.asarray(line.interpolate(min(line.length, s + 3)).coords[0])
            t = b - a; side = t[0] * (pt.y - a[1]) - t[1] * (pt.x - a[0])   # справа по ходу (ось Y вниз)
            if side > 0: cand.append((s, nm))
        cand.sort(); keep = []
        for s, nm in cand:
            if s < 30 or s > line.length - 30: continue
            if keep and s - keep[-1][0] < 330:
                if nm and not keep[-1][1]: keep[-1] = (s, nm)
                continue
            keep.append((s, nm))
        # Пробелы без остановок длиннее 1,3 км закрываем игровыми
        full = []
        for s, nm in [(25, '')] + keep + [(line.length - 25, '')]:
            while full and s - full[-1][0] > 1300: full.append((full[-1][0] + 750, ''))
            if not full or s - full[-1][0] > 200: full.append((s, nm))
        def label(s, nm):
            if nm: return nm
            p = np.asarray(line.interpolate(s).coords[0]); m = min(city['metro'], key=lambda m: math.dist(m['p'], p))
            return f"м. {m['n']}" if math.dist(m['p'], p) < 450 else ''
        simp = line.simplify(.4)
        res.append({'n': num, 'c': col, 'p': [round(float(v), 1) for xy in simp.coords for v in xy], 's': [[round(s * simp.length / line.length), label(s, nm)] for s, nm in full]})
        print(num, back, round(line.length / 1000, 1), 'км', len(full), 'остановок', [label(s, n) for s, n in full][:5])
json.dump(res, open(f'{OUT}/buses.json', 'w'), ensure_ascii=False, separators=(',', ':'))
