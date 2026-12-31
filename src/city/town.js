// Настоящий Ташкент: подгружает квадраты карты вокруг игрока, хранит дома и дороги для столкновений.
// Все координаты в метрах: x на восток, y на юг.
import { inPoly, onSeg } from './geo.js'

let meta
export async function loadCity() {
  if (!meta) {
    const get = async f => { const r = await fetch(`./map/${f}`); if (!r.ok) throw new Error('Карта не загрузилась'); return r.json() }
    const [m, buses] = await Promise.all([get('city.json'), get('buses.json')])
    for (const k in m.spots) m.spots[k] = { x: m.spots[k][0], y: m.spots[k][1] }
    m.metro = m.metro.map(o => ({ n: o.n, x: o.p[0], y: o.p[1] })); m.W = m.w; m.H = m.h; m.buses = buses; meta = m
  }
  return meta
}
const G = 50, S = 1000
export class Town {
  // on.add(cell), on.drop(cell) — появление и исчезновение квадрата в сцене
  constructor(meta, on) {
    this.meta = meta; this.on = on; this.packs = new Map(); this.cells = new Map(); this.wait = new Map(); this.busy = 0
    this.worker = new Worker(new URL('./mesh.worker.js', import.meta.url), { type: 'module' })
    this.worker.onmessage = ({ data }) => this.got(data)
  }
  destroy() { this.dead = true; this.worker.terminate(); for (const c of this.cells.values()) if (c.ready) this.on.drop(c) }
  pack(px, py) {
    const k = `${px}-${py}`
    if (!this.packs.has(k)) {
      const p = { cells: new Map(), ok: !this.meta.packs.includes(k) }
      if (!p.ok) fetch(`./map/${k}.bin`).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer() }).then(buf => {
        const v = new DataView(buf), n = v.getUint16(0, true)
        for (let i = 0; i < n; i++) { const o = 2 + i * 10; p.cells.set(v.getUint8(o) * 100 + v.getUint8(o + 1), new Uint8Array(buf, v.getUint32(o + 2, true), v.getUint32(o + 6, true))) }
        p.ok = true
      }).catch(() => setTimeout(() => this.packs.delete(k), 3000))
      this.packs.set(k, p)
    }
    return this.packs.get(k)
  }
  // Держит загруженным всё в радиусе r. Возвращает true, когда всё готово.
  stream(x, y, r) {
    let ready = true; const want = []
    for (let cx = Math.max(0, Math.floor((x - r) / S)); cx <= Math.floor((x + r) / S); cx++) for (let cy = Math.max(0, Math.floor((y - r) / S)); cy <= Math.floor((y + r) / S); cy++) {
      const k = cx * 100 + cy, c = this.cells.get(k)
      if (c?.ready) continue
      ready = false
      if (!c) { const p = this.pack(Math.floor(cx / this.meta.pack), Math.floor(cy / this.meta.pack)); if (p.ok) want.push([Math.hypot((cx + .5) * S - x, (cy + .5) * S - y), k, cx, cy, p.cells.get(k)]) }
    }
    if (want.length && this.busy < 2) { const [, k, cx, cy, data] = want.sort((a, b) => a[0] - b[0])[0]; this.busy++; this.cells.set(k, { cx, cy }); this.worker.postMessage({ id: k, cx, cy, data }) }
    for (const [k, c] of this.cells) if (c.ready && (c.x > x + r + 500 || c.x + S < x - r - 500 || c.y > y + r + 500 || c.y + S < y - r - 500)) { this.cells.delete(k); this.on.drop(c) }
    return ready
  }
  got(d) {
    this.busy--; const c = this.cells.get(d.id)
    if (!c || this.dead) return
    Object.assign(c, d, { x: c.cx * S, y: c.cy * S, grid: new Map(), ends: new Map() })
    const bucket = (i, j) => { const k = i * 100 + j; let b = c.grid.get(k); if (!b) c.grid.set(k, b = { b: [], s: [] }); return b }
    const put = (o, k, x0, y0, x1, y1) => { for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(y0 / G); j <= Math.floor(y1 / G); j++) bucket(i, j)[k].push(o) }
    for (const b of c.blds) { for (let i = 0; i < b.p.length; i += 2) { b.p[i] += c.x; b.p[i + 1] += c.y } put(b, 'b', b.x0, b.y0, b.x1, b.y1); b.x0 += c.x; b.x1 += c.x; b.y0 += c.y; b.y1 += c.y }
    for (const w of c.water) for (let i = 0; i < w.length; i += 2) { w[i] += c.x; w[i + 1] += c.y }
    for (const r of c.roads) {
      for (let i = 0; i + 3 < r.p.length; i += 2) { const s = [r.p[i] + c.x, r.p[i + 1] + c.y, r.p[i + 2] + c.x, r.p[i + 3] + c.y, r]; put(s, 's', Math.min(r.p[i], r.p[i + 2]), Math.min(r.p[i + 1], r.p[i + 3]), Math.max(r.p[i], r.p[i + 2]), Math.max(r.p[i + 1], r.p[i + 3])) }
      for (let i = 0; i < r.p.length; i += 2) { r.p[i] += c.x; r.p[i + 1] += c.y }
      for (const e of [0, r.p.length - 2]) { const k = this.ek(r.p[e], r.p[e + 1]); if (!c.ends.has(k)) c.ends.set(k, []); c.ends.get(k).push([r, e === 0]) }
    }
    c.ready = true; this.on.add(c)
  }
  ek(x, y) { return `${Math.round(x / 2)},${Math.round(y / 2)}` }
  ends(x, y) { const k = this.ek(x, y), out = []; for (const c of this.cells.values()) if (c.ready && c.ends.has(k)) out.push(...c.ends.get(k)); return out }
  // Корзины вокруг точки
  *near(x, y, r) {
    for (const c of this.cells.values()) {
      if (!c.ready || c.x > x + r + 60 || c.x + S < x - r - 60 || c.y > y + r + 60 || c.y + S < y - r - 60) continue
      for (let i = Math.floor((x - r - c.x) / G); i <= Math.floor((x + r - c.x) / G); i++) for (let j = Math.floor((y - r - c.y) / G); j <= Math.floor((y + r - c.y) / G); j++) { const b = c.grid.get(i * 100 + j); if (b) yield b }
    }
  }
  road(x, y, ok = r => r.kind >= 3 && r.kind <= 9, r = 180) {
    let best = null
    for (const b of this.near(x, y, r)) for (const s of b.s) { if (!ok(s[4])) continue; const [a, c] = onSeg(s[0], s[1], s[2], s[3], x, y), d = Math.hypot(a - x, c - y); if (!best || d < best.d) best = { x: a, y: c, d, road: s[4], dx: s[2] - s[0], dy: s[3] - s[1] } }
    return best
  }
  wet(x, y) {
    for (const c of this.cells.values()) if (c.ready && x >= c.x - 5 && x <= c.x + S + 5 && y >= c.y - 5 && y <= c.y + S + 5 && c.water.some(w => inPoly(w, x, y))) { const q = this.road(x, y, r => r.kind <= 10, 20); return !q || q.d > q.road.w / 2 + 2.7 }
    return false
  }
  inside(x, y, pad = 0) { for (const b of this.near(x, y, 1)) for (const o of b.b) if (!o.ghost && x > o.x0 - pad && x < o.x1 + pad && y > o.y0 - pad && y < o.y1 + pad && (inPoly(o.p, x, y) || (pad && this.gap(o.p, x, y) < pad))) return true; return false }
  gap(p, x, y) { let m = 1e9; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const [a, b] = onSeg(p[j], p[j + 1], p[i], p[i + 1], x, y); m = Math.min(m, Math.hypot(a - x, b - y)) } return m }
  // Выталкивает круг из домов
  collide(o, r) {
    let hit = false
    for (const b of this.near(o.x, o.y, r)) for (const h of b.b) {
      if (h.ghost || o.x < h.x0 - r || o.x > h.x1 + r || o.y < h.y0 - r || o.y > h.y1 + r) continue
      const p = h.p; let bx = 0, by = 0, bd = 1e9
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const [x, y] = onSeg(p[j], p[j + 1], p[i], p[i + 1], o.x, o.y), d = Math.hypot(o.x - x, o.y - y); if (d < bd) { bd = d; bx = x; by = y } }
      const inn = inPoly(p, o.x, o.y); if (!inn && bd >= r) continue
      hit = true; const k = (inn ? -1 : 1) * r / (bd || 1)
      if (bd > .001) { o.x = bx + (o.x - bx) * k; o.y = by + (o.y - by) * k } else o.x += r
    }
    return hit
  }
  // Доля пути от точки до камеры, свободная от стен
  sight(x, y, h, x1, y1, h1) {
    let best = 1
    for (const b of this.near((x + x1) / 2, (y + y1) / 2, Math.hypot(x1 - x, y1 - y) / 2 + 1)) for (const o of b.b) for (let i = 0, p = o.p, j = p.length - 2; i < p.length; j = i, i += 2) {
      const ex = p[i] - p[j], ey = p[i + 1] - p[j + 1], dx = x1 - x, dy = y1 - y, q = dx * ey - dy * ex; if (!q) continue
      const t = ((p[j] - x) * ey - (p[j + 1] - y) * ex) / q, u = ((p[j] - x) * dy - (p[j + 1] - y) * dx) / q
      if (t > 0 && t < best && u >= 0 && u <= 1 && h + (h1 - h) * t < o.h) best = t
    }
    return best
  }
}
