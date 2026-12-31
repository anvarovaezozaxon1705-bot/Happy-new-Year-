// Превращает квадрат карты 1×1 км в готовую 3D-геометрию. Работает в отдельном потоке, чтобы игра не дёргалась.
import earcut from 'earcut'
import { WIDTH, inPoly, onSeg } from './geo.js'

// Слои текстур домов (см. look.js)
const HOUSE = 0, PANEL = 1, BRICK = 2, GLASS = 3, PUBLIC = 4, SHOP = 5, ROOF = 6, METAL = 7
// Слои земли
const ASPHALT = 0, PAVE = 1, GRASS = 2, DIRT = 3, CONCRETE = 4, WATER = 5, PAINT = 6, BALLAST = 7
const hash = (a, b = 0) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v) }

class Buf {
  constructor() { this.p = []; this.u = []; this.n = []; this.c = []; this.i = [] }
  v(x, y, z, nx, ny, nz, u, v, l, c, k = 1) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.u.push(u, v, l); this.c.push(c[0] * k, c[1] * k, c[2] * k, 255); return this.p.length / 3 - 1 }
  out() { return { p: new Float32Array(this.p), n: new Int8Array(this.n), u: new Float32Array(this.u), c: new Uint8Array(this.c), i: new Uint32Array(this.i) } }
}
const lin = v => 255 * (v / 255) ** 2.2, rgb = h => [lin(parseInt(h.slice(1, 3), 16)), lin(parseInt(h.slice(3, 5), 16)), lin(parseInt(h.slice(5, 7), 16))]
const PLASTER = ['#efe4cf', '#e6d3b1', '#d9c7ae', '#f2ece0', '#cfd3cf', '#e3c9a4', '#d8b99a', '#eae6dc'].map(rgb)
const FLATS = ['#d9d4c8', '#cdc7ba', '#e0d6c2', '#c9ccc9', '#d8c4a8', '#e6e2d8'].map(rgb)
const COOL = rgb('#e6edf4'), WARM = rgb('#e8d2be')
const TILES = ['#7d4a3a', '#6b6f74', '#4d6b5a', '#8a5a44', '#59636e', '#94908a', '#7a3b34', '#456080'].map(rgb)
const FLAT_ROOF = ['#77746d', '#6b6a68', '#8a857a'].map(rgb)
const AREAS = { 1: [GRASS, rgb('#a7a878')], 2: [DIRT, rgb('#a89a78')], 3: [GRASS, rgb('#93a06c')], 4: [WATER, rgb('#5d8794')], 5: [PAVE, rgb('#d8d0c2')], 6: [GRASS, rgb('#7fa860')], 7: [GRASS, rgb('#98946e')], 8: [CONCRETE, rgb('#b3aea2')] }

self.onmessage = ({ data: { id, cx, cy, data } }) => {
  const r = build(cx, cy, data), move = []
  for (const k of ['ground', ...r.tiles.map((_, i) => i)]) { const g = k === 'ground' ? r.ground : r.tiles[k]; move.push(g.p.buffer, g.n.buffer, g.u.buffer, g.c.buffer, g.i.buffer) }
  self.postMessage({ id, ...r }, move)
}

function build(cx, cy, d) {
  const areas = [], lines = [], roads = [], blds = []
  if (d) read(d, areas, lines, roads, blds)
  // Корзины 50 м для быстрых проверок
  const grid = new Map(), G = 50, key = (x, y) => Math.floor(x / G) * 1000 + Math.floor(y / G)
  const put = (o, x0, y0, x1, y1, kind) => { for (let x = Math.floor(x0 / G); x <= Math.floor(x1 / G); x++) for (let y = Math.floor(y0 / G); y <= Math.floor(y1 / G); y++) { const k = x * 1000 + y; let b = grid.get(k); if (!b) grid.set(k, b = { s: [], b: [] }); b[kind].push(o) } }
  for (const r of roads) for (let k = 0; k + 3 < r.p.length; k += 2) { const [a, b, c, e] = [r.p[k], r.p[k + 1], r.p[k + 2], r.p[k + 3]], m = r.w / 2 + 3; put([a, b, c, e, r.w, r.kind], Math.min(a, c) - m, Math.min(b, e) - m, Math.max(a, c) + m, Math.max(b, e) + m, 's') }
  for (const b of blds) put(b, b.x0 - 2, b.y0 - 2, b.x1 + 2, b.y1 + 2, 'b')
  const free = (x, y, pad) => {
    const b = grid.get(key(x, y)); if (!b) return true
    if (b.s.some(s => { const [a, c] = onSeg(s[0], s[1], s[2], s[3], x, y); return Math.hypot(a - x, c - y) < s[4] / 2 + (s[5] === 9 ? .3 : pad) })) return false
    return !b.b.some(o => x > o.x0 - 1.5 && x < o.x1 + 1.5 && y > o.y0 - 1.5 && y < o.y1 + 1.5 && (inPoly(o.p, x, y) || edge(o.p, x, y) < 1.5))
  }

  // ---------- земля: рисуется строго по порядку, поэтому поверхности не мерцают ----------
  const g = new Buf(), base = rgb('#b3a88f'), steps = []
  const poly = (p, l, c, s = 6) => { const t = earcut(p), at = g.p.length / 3; for (let i = 0; i < p.length; i += 2) g.v(p[i], 0, p[i + 1], 0, 1, 0, p[i] / s, p[i + 1] / s, l, c); up(g, p, t, at) }
  const N = 10
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const s = 1000 / N; poly([i * s, j * s, i * s + s, j * s, i * s + s, j * s + s, i * s, j * s + s], DIRT, base, 5) }
  for (const a of areas) poly(a.p, ...AREAS[a.kind], a.kind === 5 ? 2.5 : 5)
  for (const l of lines) { ribbon(g, l.p, l.w + 3, CONCRETE, rgb('#a7a196'), 5); ribbon(g, l.p, l.w, WATER, rgb('#5d8794'), 5) }
  steps.push(g.i.length)
  for (const r of roads) {
    if (r.kind <= 6) ribbon(g, r.p, r.w + 5.4, PAVE, r.kind < 5 ? rgb('#c9c2b4') : rgb('#b8b0a0'), 2.5, true)
    if (r.kind === 9) ribbon(g, r.p, r.w, PAVE, rgb('#cfc7b8'), 2.5, true)
    if (r.kind === 8) ribbon(g, r.p, r.w, PAVE, rgb('#ddd3c0'), 2.5, true)
    if (r.kind === 10) ribbon(g, r.p, r.w, DIRT, rgb('#a3947a'), 5, true)
    if (r.kind === 11) { ribbon(g, r.p, 4.2, BALLAST, rgb('#8d867c'), 2.5); for (const o of [-.76, .76]) ribbon(g, shift(r.p, o), .14, PAINT, rgb('#5b5a5c'), 5) }
  }
  steps.push(g.i.length)
  for (const r of roads) if (r.kind <= 7) { if (r.kind < 7) ribbon(g, r.p, r.w + .5, CONCRETE, rgb('#d5d1c8'), 5, true) }
  for (const r of roads) if (r.kind <= 7) ribbon(g, r.p, r.w, ASPHALT, r.kind < 5 ? rgb('#6d7075') : rgb('#7d7b77'), 5, true)
  // Разметка
  const white = rgb('#f4f2ea'), count = new Map(), ek = (x, y) => Math.round(x / 2) * 10000 + Math.round(y / 2)
  for (const r of roads) if (r.kind <= 7) for (const e of [0, r.p.length - 2]) { const k = ek(r.p[e], r.p[e + 1]); count.set(k, (count.get(k) || 0) + 1) }
  for (const r of roads) {
    if (r.kind > 4) continue
    const lanes = Math.max(r.one ? 2 : 2, Math.round(r.w / 3.6)), L = r.w / lanes
    for (let i = 1; i < lanes; i++) {
      const o = -r.w / 2 + i * L, mid = !r.one && Math.abs(o) < L * .6
      if (mid) { ribbon(g, shift(r.p, o), .14, PAINT, white, 5) } else dash(r.p, o, 3, 6)
    }
    // Зебры у перекрёстков
    if (r.len > 45) for (const back of [0, 1]) {
      const e = back ? r.p.length - 2 : 0
      if ((count.get(ek(r.p[e], r.p[e + 1])) || 0) < 3 || r.p[e] < 1 || r.p[e] > 999 || r.p[e + 1] < 1 || r.p[e + 1] > 999) continue
      const q = along(r.p, back ? r.len - 15 : 15)
      for (let o = -r.w / 2 + .6; o < r.w / 2 - .3; o += 1.1) quad(q.x - q.dy * o, q.y + q.dx * o, q.dx, q.dy, 3.6, .55)
    }
  }
  function quad(x, y, dx, dy, len, w) {
    const at = g.p.length / 3, a = dx * len / 2, b = dy * len / 2, c = -dy * w / 2, e = dx * w / 2
    g.v(x - a - c, 0, y - b - e, 0, 1, 0, 0, 0, PAINT, white); g.v(x + a - c, 0, y + b - e, 0, 1, 0, 1, 0, PAINT, white); g.v(x + a + c, 0, y + b + e, 0, 1, 0, 1, 1, PAINT, white); g.v(x - a + c, 0, y - b + e, 0, 1, 0, 0, 1, PAINT, white)
    g.i.push(at, at + 2, at + 1, at, at + 3, at + 2)
  }
  function dash(p, o, on, off) {
    let s = 4
    for (let k = 0; k + 3 < p.length; k += 2) {
      const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L
      for (; s < L; s += on + off) quad(p[k] + ux * s - uy * o, p[k + 1] + uy * s + ux * o, ux, uy, on, .14)
      s -= L
    }
  }
  steps.push(g.i.length)

  // ---------- дома ----------
  const T = 250, tiles = new Map(), signs = [], special = []
  for (const b of blds) {
    const mx = (b.x0 + b.x1) / 2, my = (b.y0 + b.y1) / 2, h1 = hash(mx, my), h2 = hash(my, mx + 7)
    if (b.name === 'Купол Чорсу') { special.push({ kind: 'dome', x: mx, y: my }); b.h = 26; continue }
    let f = b.f
    if (b.name === 'Ташкентская телебашня') { special.push({ kind: 'tower', x: mx, y: my }); f = 2 }
    const tk = Math.max(0, Math.min(3, Math.floor(mx / T))) * 4 + Math.max(0, Math.min(3, Math.floor(my / T)))
    let o = tiles.get(tk); if (!o) tiles.set(tk, o = new Buf())
    const low = f <= 2 && b.area < 420, layer = low ? HOUSE : f >= 10 || (f > 4 && b.name && h1 > .4) ? GLASS : f <= 2 ? PUBLIC : h1 > .72 ? BRICK : PANEL
    const fh = low ? 3 : f <= 2 ? 4 : 3, H = b.h = f * fh + (low ? h1 * .5 : 0), top = low ? H : H + .7
    const c = layer === GLASS ? COOL : layer === BRICK ? WARM : (low || layer === PUBLIC ? PLASTER : FLATS)[Math.floor(h2 * 100) % (low || layer === PUBLIC ? 8 : 6)]
    const shop = f >= 3 && h2 > .45, p = b.p, n = p.length
    let best = 0, bi = 0
    for (let i = 0; i < n; i += 2) {
      const j = (i + 2) % n, ax = p[i], ay = p[i + 1], bx = p[j], by = p[j + 1], L = Math.hypot(bx - ax, by - ay)
      if (L < .05) continue
      if (L > best) { best = L; bi = i }
      const nx = (by - ay) / L, nz = -(bx - ax) / L, bays = L < 2 ? 0 : Math.max(1, Math.round(L / 3.3)), off = Math.floor(hash(ax, ay) * 4) / 4, u0 = bays ? off : 0, u1 = bays ? off + bays / 4 : .012
      const wall = (y0, y1, v0, v1, l, k) => {
        const a = o.v(ax, y0, ay, nx, 0, nz, u0, v0, l + h1 * .9, c, k), q = o.v(ax, y1, ay, nx, 0, nz, u0, v1, l + h1 * .9, c), e = o.v(bx, y1, by, nx, 0, nz, u1, v1, l + h1 * .9, c), t = o.v(bx, y0, by, nx, 0, nz, u1, v0, l + h1 * .9, c, k)
        o.i.push(a, q, e, a, e, t)
      }
      if (shop) { wall(0, 3.4, 0, .25, SHOP, .8); wall(3.4, H, .25, f / 4, layer, .95) } else wall(0, H, 0, low ? H / fh / 4 : f / 4, layer, .72)
      if (top > H) { const a = o.v(ax, H, ay, nx, 0, nz, 0, 0, ROOF, c, .9), q = o.v(ax, top, ay, nx, 0, nz, 0, .1, ROOF, c, .9), e = o.v(bx, top, by, nx, 0, nz, L / 8, .1, ROOF, c, .9), t = o.v(bx, H, by, nx, 0, nz, L / 8, 0, ROOF, c, .9); o.i.push(a, q, e, a, e, t) }
    }
    if (low && n === 8) hip(o, p, H, TILES[Math.floor(h1 * 97) % 8])
    else {
      const rc = low ? TILES[Math.floor(h1 * 97) % 8] : FLAT_ROOF[Math.floor(h1 * 97) % 3], t = earcut(p), at = o.p.length / 3, y = low ? H + .12 : H
      for (let i = 0; i < n; i += 2) o.v(p[i], y, p[i + 1], 0, 1, 0, p[i] / 8, p[i + 1] / 8, low ? METAL : ROOF, rc)
      up(o, p, t, at)
    }
    if (b.name && best > 6) {
      const j = (bi + 2) % n, L = best, nx = (p[j + 1] - p[bi + 1]) / L, nz = -(p[j] - p[bi]) / L
      signs.push({ n: b.name, x: (p[bi] + p[j]) / 2 + nx * .18, y: (p[bi + 1] + p[j + 1]) / 2 + nz * .18, nx, nz, w: L, h: Math.min(H - .9, f <= 2 ? H - .8 : 4.3) })
    }
  }

  // ---------- деревья и фонари ----------
  const trees = [], lamps = []
  for (const r of roads) {
    if (r.kind > 6) continue
    const walk = (gap, off, fn) => { let s = gap * hash(r.p[0], r.p[1]); for (let k = 0; k + 3 < r.p.length; k += 2) { const dx = r.p[k + 2] - r.p[k], dy = r.p[k + 3] - r.p[k + 1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L; for (; s < L; s += gap) for (const e of [-1, 1]) fn(r.p[k] + ux * s - uy * off * e, r.p[k + 1] + uy * s + ux * off * e, -uy * e, ux * e); s -= L } }
    if (r.kind >= 2) walk(r.kind < 5 ? 10 : 15, r.w / 2 + 1.1, (x, y) => { if (hash(x, y) > (r.kind < 5 ? .3 : .5) && free(x, y, .6)) trees.push(x, y, .8 + hash(y, x) * .55, hash(x + 3, y) > .9 ? 1 : 0) })
    walk(r.kind <= 4 ? 34 : 46, r.w / 2 + .7, (x, y, a, b) => { if (free(x, y, .3)) lamps.push(x, y, -a, -b) })
  }
  for (const a of areas) {
    if (![1, 3, 7].includes(a.kind)) continue
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < a.p.length; i += 2) { x0 = Math.min(x0, a.p[i]); x1 = Math.max(x1, a.p[i]); y0 = Math.min(y0, a.p[i + 1]); y1 = Math.max(y1, a.p[i + 1]) }
    const s = a.kind === 3 ? 11 : 15
    for (let x = x0; x < x1; x += s) for (let y = y0; y < y1; y += s) {
      const q = hash(x, y), px = x + q * s, py = y + hash(y, x) * s
      if (q > .25 && trees.length < 9000 && inPoly(a.p, px, py) && !areas.some(w => (w.kind === 4 || w.kind === 5 || w.kind === 6) && inPoly(w.p, px, py)) && free(px, py, 1)) trees.push(px, py, .75 + q * .7, hash(px, 5) > .68 ? 1 : 0)
    }
  }
  return {
    ground: { ...g.out(), steps }, tiles: [...tiles.values()].map(t => t.out()), signs, special, trees: new Float32Array(trees), lamps: new Float32Array(lamps),
    roads: roads.filter(r => r.kind <= 10).map(r => ({ kind: r.kind, one: r.one, name: r.name, p: r.p, w: r.w })),
    blds: blds.map(b => ({ p: b.p, h: b.h || 6, ghost: b.ghost, x0: b.x0, y0: b.y0, x1: b.x1, y1: b.y1 })), water: areas.filter(a => a.kind === 4).map(a => a.p),
  }
}
function read(d, areas, lines, roads, blds) {
  let i = 0
  const vi = () => { let n = 0, s = 0, b; do { b = d[i++]; n |= (b & 127) << s; s += 7 } while (b > 127); return n }
  const pts = () => { const n = vi(), p = []; let x = 0, y = 0; for (let k = 0; k < n; k++) { const a = vi(), b = vi(); x += a & 1 ? -(a + 1) / 2 : a / 2; y += b & 1 ? -(b + 1) / 2 : b / 2; p.push(x / 4, y / 4) } return p }
  const len = vi(), names = JSON.parse(new TextDecoder().decode(d.subarray(i, i + len))); i += len
  for (let n = vi(); n--;) { const kind = d[i++], p = pts(); if (p.length > 5) areas.push({ kind, p }) }
  for (let n = vi(); n--;) { const w = d[i++], p = pts(); if (p.length > 3) lines.push({ w, p }) }
  for (let n = vi(); n--;) {
    const kind = d[i++], f = d[i++], name = names[vi() - 1] || '', p = pts(), one = f & 3
    if (p.length < 4) continue
    let len = 0; for (let k = 0; k + 3 < p.length; k += 2) len += Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1])
    roads.push({ kind, one, name, p, len, w: WIDTH[kind] * (one && kind < 5 ? .62 : 1) })
  }
  for (let n = vi(); n--;) {
    const f = d[i++], ghost = d[i++] & 1, name = names[vi() - 1] || ''; let p = pts()
    if (p.length < 6) continue
    let s = 0; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) s += p[j] * p[k + 1] - p[k] * p[j + 1]
    if (s < 0) { const q = []; for (let k = p.length - 2; k >= 0; k -= 2) q.push(p[k], p[k + 1]); p = q }
    const b = { p, f, ghost, name, area: Math.abs(s) / 2, x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }
    for (let k = 0; k < p.length; k += 2) { b.x0 = Math.min(b.x0, p[k]); b.x1 = Math.max(b.x1, p[k]); b.y0 = Math.min(b.y0, p[k + 1]); b.y1 = Math.max(b.y1, p[k + 1]) }
    blds.push(b)
  }
}
const edge = (p, x, y) => { let m = 1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const [a, b] = onSeg(p[j], p[j + 1], p[i], p[i + 1], x, y); m = Math.min(m, Math.hypot(a - x, b - y)) } return m }
// Треугольники лицом вверх
function up(b, p, t, at) { for (let k = 0; k < t.length; k += 3) { const [a, c, e] = [t[k] * 2, t[k + 1] * 2, t[k + 2] * 2], s = (p[c] - p[a]) * (p[e + 1] - p[a + 1]) - (p[c + 1] - p[a + 1]) * (p[e] - p[a]); s > 0 ? b.i.push(at + t[k], at + t[k + 2], at + t[k + 1]) : b.i.push(at + t[k], at + t[k + 1], at + t[k + 2]) } }
// Четырёхскатная крыша, как в махалле
function hip(o, p, H, c) {
  const P = i => [p[(i % 4) * 2], p[(i % 4) * 2 + 1]], L = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]), s = L(P(0), P(1)) + L(P(2), P(3)) >= L(P(1), P(2)) + L(P(3), P(0)) ? 0 : 1
  const A = P(s), B = P(s + 1), C = P(s + 2), D = P(s + 3), long = (L(A, B) + L(C, D)) / 2, w = (L(B, C) + L(D, A)) / 2, t = Math.min(.5, w / 2 / long), y = H + Math.min(2.4, w * .22)
  const mid = (a, b, k = .5) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], m1 = mid(A, D), m2 = mid(B, C), R1 = mid(m1, m2, t), R2 = mid(m1, m2, 1 - t)
  const face = (...q) => {
    const [a, b, e] = q, u = [b[0] - a[0], b[2] - a[2], b[1] - a[1]], v = [e[0] - a[0], e[2] - a[2], e[1] - a[1]]
    let n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1, f = n[1] < 0 ? -1 : 1; n = n.map(q => q / l * f)
    const at = o.p.length / 3, W = L(q[0], q[1])
    q.forEach((z, i) => o.v(z[0], z[2], z[1], ...n, i === 0 ? 0 : i === 1 ? W / 4 : q.length === 3 ? W / 8 : i === 2 ? W / 5 : W / 20, i < 2 ? 0 : 1, METAL, c))
    for (let i = 1; i + 1 < q.length; i++) f > 0 ? o.i.push(at, at + i, at + i + 1) : o.i.push(at, at + i + 1, at + i)
  }
  const e = (q, h) => [q[0], q[1], h]
  face(e(A, H), e(B, H), e(R2, y), e(R1, y)); face(e(C, H), e(D, H), e(R1, y), e(R2, y)); face(e(B, H), e(C, H), e(R2, y)); face(e(D, H), e(A, H), e(R1, y))
}
function normals(p) {
  const n = p.length / 2, out = []
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1)
    let ax = p[i * 2] - p[a * 2], ay = p[i * 2 + 1] - p[a * 2 + 1], bx = p[b * 2] - p[i * 2], by = p[b * 2 + 1] - p[i * 2 + 1]
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by); if (la) { ax /= la; ay /= la } if (lb) { bx /= lb; by /= lb } if (!la) { ax = bx; ay = by } if (!lb) { bx = ax; by = ay }
    let x = ax + bx, y = ay + by; const l = Math.hypot(x, y); if (l < .2) { x = ax; y = ay } else { x /= l; y /= l }
    const k = 1 / Math.max(.45, x * ax + y * ay); out.push(-y * k, x * k)
  }
  return out
}
const shift = (p, o) => { const n = normals(p); return p.map((v, i) => v + n[i] * o) }
function along(p, s) { for (let k = 0; k + 3 < p.length; k += 2) { const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], L = Math.hypot(dx, dy) || 1; if (s <= L || k + 5 >= p.length) return { x: p[k] + dx / L * s, y: p[k + 1] + dy / L * s, dx: dx / L, dy: dy / L }; s -= L } }
function ribbon(g, p, w, l, c, s, round) {
  const n = normals(p), at = g.p.length / 3, h = w / 2, m = p.length / 2
  const v = (x, y) => g.v(x, 0, y, 0, 1, 0, x / s, y / s, l, c)
  for (let i = 0; i < m; i++) { const x = p[i * 2], y = p[i * 2 + 1]; v(x - n[i * 2] * h, y - n[i * 2 + 1] * h); v(x + n[i * 2] * h, y + n[i * 2 + 1] * h); if (i) { const a = at + i * 2 - 2; g.i.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } }
  if (round && w > 1.5) for (const e of [0, m - 1]) {
    const x = p[e * 2], y = p[e * 2 + 1], o = g.p.length / 3, K = w > 6 ? 14 : 8; v(x, y)
    for (let k = 0; k <= K; k++) { const a = k / K * Math.PI * 2; v(x + Math.cos(a) * h, y + Math.sin(a) * h); if (k) g.i.push(o, o + k + 1, o + k) }
  }
}
