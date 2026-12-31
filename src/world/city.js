// Настоящий Ташкент: читает файлы public/map, собранные tools/map/bake.py.
// В файлах метры с шагом 0,25; в игре 1 метр = U единиц.
export const U = 6
const STEP = U / 4, B = 125 * U // сторона корзины для быстрого поиска
export const WIDTH = { 1: 25, 2: 21, 3: 17, 4: 13, 5: 9.5, 6: 7.5, 7: 6, 8: 7, 9: 2.4, 10: 4, 11: 3 }
const ROOFS = ['#40529c', '#4a5fae', '#394a8f', '#51509f', '#3f63a6'], TALL = ['#463d99', '#305c9e', '#54429f', '#2d4c93']
const NEON = ['#b56bff', '#54d8ff', '#ff7ad1', '#ffb45e', '#5effc0']

let meta
export async function loadCity() {
  if (!meta) {
    const r = await fetch('./map/city.json')
    if (!r.ok) throw new Error('Карта не загрузилась')
    meta = await r.json()
    for (const k in meta.spots) meta.spots[k] = { x: meta.spots[k][0] * U, y: meta.spots[k][1] * U }
    meta.metro = meta.metro.map(m => ({ n: m.n, x: m.p[0] * U, y: m.p[1] * U }))
    meta.photos = meta.photos.map(([x, y, s]) => ({ x: x * U, y: y * U, s: s * U }))
    meta.W = meta.w * U; meta.H = meta.h * U
  }
  return meta
}
export function inPoly(p, x, y, k = 1) {
  let hit = false
  for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
    const yi = p[i + 1] * k, yj = p[j + 1] * k
    if (yi > y !== yj > y && x < ((p[j] - p[i]) * k * (y - yi)) / (yj - yi) + p[i] * k) hit = !hit
  }
  return hit
}
// Ближайшая точка отрезка
export function onSeg(ax, ay, bx, by, x, y) {
  const dx = bx - ax, dy = by - ay, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)))
  return [ax + dx * t, ay + dy * t]
}
export const endKey = (x, y) => `${Math.round(x / U / 2)},${Math.round(y / U / 2)}`

export class City {
  constructor(meta) { this.meta = meta; this.packs = new Map(); this.cells = new Map(); this.size = meta.cell * U; this.hide = [] }
  // Файл 5×5 км
  pack(px, py) {
    const k = `${px}-${py}`
    if (!this.packs.has(k)) {
      if (!this.meta.packs.includes(k)) this.packs.set(k, { cells: new Map(), ready: Promise.resolve(), ok: true })
      else {
        const p = { cells: new Map(), ok: false }
        p.ready = fetch(`./map/${k}.bin`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() }).then(buf => {
          const v = new DataView(buf), n = v.getUint16(0, true)
          for (let i = 0; i < n; i++) { const o = 2 + i * 10; p.cells.set(`${v.getUint8(o)},${v.getUint8(o + 1)}`, new Uint8Array(buf, v.getUint32(o + 2, true), v.getUint32(o + 6, true))) }
          p.ok = true
        }).catch(() => { setTimeout(() => this.packs.delete(k), 3000) })
        this.packs.set(k, p)
      }
    }
    return this.packs.get(k)
  }
  at(x, y) { const n = this.meta.pack * this.size; return this.pack(Math.floor(x / n), Math.floor(y / n)) }
  // Загрузить и разобрать всё вокруг точки
  async prepare(x, y, r = 700 * U) {
    await Promise.all([[-r, -r], [r, -r], [-r, r], [r, r]].map(([a, b]) => this.at(x + a, y + b).ready))
    for (let i = 0; i < 9 && this.stream(x, y, r); i++);
  }
  // За один вызов разбирает не больше одной ячейки, чтобы не было рывков. true — если есть ещё.
  stream(x, y, r = 700 * U) {
    const S = this.size, want = []
    for (let cx = Math.floor((x - r) / S); cx <= Math.floor((x + r) / S); cx++) for (let cy = Math.floor((y - r) / S); cy <= Math.floor((y + r) / S); cy++) {
      const k = `${cx},${cy}`
      if (cx < 0 || cy < 0 || this.cells.has(k)) continue
      const p = this.pack(Math.floor(cx / this.meta.pack), Math.floor(cy / this.meta.pack))
      if (p.ok) want.push([Math.hypot((cx + .5) * S - x, (cy + .5) * S - y), cx, cy, p.cells.get(k)])
    }
    if (!want.length) return false
    const [, cx, cy, data] = want.sort((a, b) => a[0] - b[0])[0]
    this.cells.set(`${cx},${cy}`, this.decode(cx, cy, data))
    if (this.cells.size > 14) {
      const far = [...this.cells].sort((a, b) => Math.hypot(b[1].x + S / 2 - x, b[1].y + S / 2 - y) - Math.hypot(a[1].x + S / 2 - x, a[1].y + S / 2 - y))[0]
      this.cells.delete(far[0])
    }
    return want.length > 1
  }
  decode(cx, cy, d) {
    const ox = cx * this.size, oy = cy * this.size, cell = { x: ox, y: oy, grid: new Map(), ends: new Map() }
    if (!d) return cell
    let i = 0
    const vi = () => { let n = 0, s = 0, b; do { b = d[i++]; n |= (b & 127) << s; s += 7 } while (b > 127); return n }
    const pts = () => {
      const n = vi(), p = new Float32Array(n * 2); let x = 0, y = 0
      for (let k = 0; k < n; k++) { const a = vi(), b = vi(); x += a & 1 ? -(a + 1) / 2 : a / 2; y += b & 1 ? -(b + 1) / 2 : b / 2; p[k * 2] = ox + x * STEP; p[k * 2 + 1] = oy + y * STEP }
      return p
    }
    const box = p => { let a = 1e9, b = 1e9, c = -1e9, e = -1e9; for (let k = 0; k < p.length; k += 2) { a = Math.min(a, p[k]); b = Math.min(b, p[k + 1]); c = Math.max(c, p[k]); e = Math.max(e, p[k + 1]) } return { x0: a, y0: b, x1: c, y1: e } }
    const bucket = (x, y) => { const k = `${Math.floor(x / B)},${Math.floor(y / B)}`; let b = cell.grid.get(k); if (!b) cell.grid.set(k, b = { areas: [], bld: [], segs: [], roads: {}, center: null, trees: [], lamps: [] }); return b }
    const spread = (o, pad, key) => { for (let x = Math.floor((o.x0 - pad) / B); x <= Math.floor((o.x1 + pad) / B); x++) for (let y = Math.floor((o.y0 - pad) / B); y <= Math.floor((o.y1 + pad) / B); y++) bucket(x * B + 1, y * B + 1)[key].push(o) }
    const len = vi(), names = JSON.parse(new TextDecoder().decode(d.subarray(i, i + len))); i += len
    for (let n = vi(); n--;) {
      const kind = d[i++], p = pts(), o = { kind, p, ...box(p), path: new Path2D() }
      for (let k = 0; k < p.length; k += 2) o.path.lineTo(p[k], p[k + 1])
      o.path.closePath(); spread(o, 0, 'areas')
    }
    // Линию режем по корзинам: рисуется только видимое.
    const lay = (p, id, w, extra) => {
      for (let k = 0; k + 3 < p.length; k += 2) {
        const [ax, ay, bx, by] = [p[k], p[k + 1], p[k + 2], p[k + 3]], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / (B * .8)))
        for (let q = 0; q < n; q++) {
          const x0 = ax + (bx - ax) * q / n, y0 = ay + (by - ay) * q / n, x1 = ax + (bx - ax) * (q + 1) / n, y1 = ay + (by - ay) * (q + 1) / n
          const b = bucket((x0 + x1) / 2, (y0 + y1) / 2), r = b.roads[id] ??= { w: w * U, path: new Path2D(), ...extra }
          r.path.moveTo(x0, y0); r.path.lineTo(x1, y1)
          if (extra.road) b.segs.push([x0, y0, x1, y1, extra.road])
        }
      }
    }
    for (let n = vi(); n--;) { const w = d[i++]; lay(pts(), `w${w}`, w, { kind: 0 }) }
    let lampAt = 0
    for (let n = vi(); n--;) {
      const kind = d[i++], f = d[i++], name = names[vi() - 1] || '', p = pts(), one = f & 3, w = WIDTH[kind] * (one && kind < 5 ? .62 : 1)
      const road = { kind, one, name, p, w: w * U }
      if (p.length < 4) continue
      lay(p, `${kind}${one ? 'o' : ''}`, w, { kind, road })
      if (kind <= 4 && !one) { let b; for (let k = 0; k + 3 < p.length; k += 2) { b = bucket((p[k] + p[k + 2]) / 2, (p[k + 1] + p[k + 3]) / 2); b.center ??= new Path2D(); b.center.moveTo(p[k], p[k + 1]); b.center.lineTo(p[k + 2], p[k + 3]) } }
      if (kind <= 6) {
        for (const e of [0, p.length - 2]) { const k = endKey(p[e], p[e + 1]); if (!cell.ends.has(k)) cell.ends.set(k, []); cell.ends.get(k).push([road, e === 0]) }
        const gap = (kind <= 4 ? 42 : 75) * U
        for (let k = 0; k + 3 < p.length; k += 2) {
          const dx = p[k + 2] - p[k], dy = p[k + 3] - p[k + 1], L = Math.hypot(dx, dy)
          for (; lampAt < L; lampAt += gap) { const x = p[k] + dx * lampAt / L - dy / L * (w / 2 + 1) * U, y = p[k + 1] + dy * lampAt / L + dx / L * (w / 2 + 1) * U; bucket(x, y).lamps.push([x, y]) }
          lampAt -= L
        }
      }
    }
    for (let n = vi(); n--;) {
      const f = d[i++], ghost = d[i++] & 1, name = names[vi() - 1] || '', p = pts()
      if (p.length < 6) continue
      const o = { p, f, ghost, name, ...box(p) }
      let s = 0; for (let k = 0, j = p.length - 2; k < p.length; j = k, k += 2) s += p[j] * p[k + 1] - p[k] * p[j + 1]
      o.turn = Math.sign(s); o.area = Math.abs(s) / 2; o.cx = (o.x0 + o.x1) / 2; o.cy = (o.y0 + o.y1) / 2
      o.z = Math.min(.72, .022 + f * .029)
      const h = Math.abs(Math.sin(o.cx * 12.9 + o.cy * 78.2) * 43758.5) | 0
      o.c = (f > 2 || o.area > 700 * U * U ? TALL : ROOFS)[h % (f > 2 || o.area > 700 * U * U ? 4 : 5)]; o.neon = NEON[h % 5]; o.h = h
      if (name === 'Купол Чорсу') o.art = 'dome'
      if (name === 'Ташкентская телебашня') o.art = 'tower'
      const ph = this.meta.photos.findIndex(q => q.x > o.x0 && q.x < o.x1 && q.y > o.y0 && q.y < o.y1 && o.area > 600 * U * U)
      if (ph >= 0) { o.photo = ph; o.shot = this.meta.photos[ph] }
      if (this.hide.some(r => r.x0 < o.x1 && r.x1 > o.x0 && r.y0 < o.y1 && r.y1 > o.y0)) continue
      spread(o, 6 * U, 'bld')
    }
    // Ели в парках: всегда на одних и тех же местах, не на дорожках и не в домах.
    for (const [k, b] of cell.grid) {
      const [gx, gy] = k.split(',').map(Number), green = b.areas.filter(a => a.kind === 3 || a.kind === 1 || a.kind === 7)
      if (!green.length) continue
      for (let q = 0; q < 34; q++) {
        const r = n => { const v = Math.sin(gx * 127.1 + gy * 311.7 + q * 74.7 + n * 19.3) * 43758.5; return v - Math.floor(v) }
        const x = (gx + r(1)) * B, y = (gy + r(2)) * B
        if (!green.some(a => inPoly(a.p, x, y)) || b.areas.some(a => (a.kind === 4 || a.kind === 6 || a.kind === 5) && inPoly(a.p, x, y))) continue
        if (b.bld.some(o => x > o.x0 - 40 && x < o.x1 + 40 && y > o.y0 - 40 && y < o.y1 + 40)) continue
        if (b.segs.some(s => { const [a, c] = onSeg(s[0], s[1], s[2], s[3], x, y); return Math.hypot(a - x, c - y) < s[4].w / 2 + 38 })) continue
        b.trees.push({ x, y, s: 26 + r(3) * 14 })
      }
    }
    return cell
  }
  cellAt(x, y) { return this.cells.get(`${Math.floor(x / this.size)},${Math.floor(y / this.size)}`) }
  // Все корзины, задевающие прямоугольник. На стыке ячеек корзина может быть в двух сразу.
  buckets(x0, y0, x1, y1) {
    const out = []
    for (const c of this.cells.values()) {
      if (c.x > x1 + B || c.y > y1 + B || c.x + this.size < x0 - B || c.y + this.size < y0 - B) continue
      for (let x = Math.floor(x0 / B); x <= Math.floor(x1 / B); x++) for (let y = Math.floor(y0 / B); y <= Math.floor(y1 / B); y++) { const b = c.grid.get(`${x},${y}`); if (b) out.push(b) }
    }
    return out
  }
  here(x, y) { return this.buckets(x, y, x, y) }
  ends(x, y) { const k = endKey(x, y), out = []; for (const c of this.cells.values()) if (c.ends.has(k)) out.push(...c.ends.get(k)); return out }
  nearestRoad(x, y, ok = r => r.kind >= 3 && r.kind <= 9, r = 180 * U) {
    let best = null
    for (const b of this.buckets(x - r, y - r, x + r, y + r)) for (const s of b.segs) {
      if (!ok(s[4])) continue
      const [a, c] = onSeg(s[0], s[1], s[2], s[3], x, y), d = Math.hypot(a - x, c - y)
      if (!best || d < best.d) best = { x: a, y: c, d, road: s[4] }
    }
    return best
  }
  onIce(x, y) { return this.here(x, y).some(b => b.areas.some(a => a.kind === 4 && x > a.x0 && x < a.x1 && y > a.y0 && y < a.y1 && inPoly(a.p, x, y))) }
  // Выталкивает круг из зданий
  collide(o, r) {
    let hit = false
    for (const b of this.here(o.x, o.y)) for (const h of b.bld) {
      if (h.ghost || o.x < h.x0 - r || o.x > h.x1 + r || o.y < h.y0 - r || o.y > h.y1 + r) continue
      const p = h.p; let bx = 0, by = 0, bd = 1e9
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const [x, y] = onSeg(p[j], p[j + 1], p[i], p[i + 1], o.x, o.y), d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; bx = x; by = y } }
      const inside = inPoly(p, o.x, o.y)
      if (!inside && bd >= r) continue
      hit = true
      const k = (inside ? -1 : 1) * r / (bd || 1)
      if (bd > .01) { o.x = bx + (o.x - bx) * k; o.y = by + (o.y - by) * k } else o.x += r
    }
    return hit
  }
}
