// Друзья в одном Ташкенте: где кто стоит, на чём едет, и ход совместного задания.
import { dist } from './geo.js'
import * as M3 from './models.js'
import { tag } from './look.js'
import { COOP, spec } from './coop.js'

const TOPS = ['#c4342d', '#2f8f5b', '#e0a021', '#7d4dff', '#1f8fc4', '#d9569a', '#5a6b2f', '#e8e4da'], NOCAB = ['race', 'tag', 'hide']
export class Online {
  constructor(g, link) { this.g = g; this.link = link; this.peers = new Map(); this.names = new Map(); this.gifts = []; this.task = null; this.sent = 0; this.idle = 0; this.key = ''; this.off = link.on(m => this.got(m)); if (link.room) this.room(link.room) }
  destroy() { this.off() }
  clock() { return (this.link.now() / 1000) % 864000 }
  got(m) {
    if (m.t === 'room') this.room(m); else if (m.t === 'pos') this.pos(m); else if (m.t === 'bye') this.drop(m.id)
    else if (m.t === 'done') {
      const g = this.g, t = spec(m.id); if (!m.ok) return g.on.note(`«${t.name}»: время вышло. Попробуем ещё?`)
      const pay = t.kind === 'hide' ? ((m.winner === 'seeker') === (m.it === this.me) ? t.pay : 10000) : m.winner === this.me ? t.win : t.pay
      const why = t.kind === 'race' ? (m.winner === this.me ? 'первое место!' : `первым пришёл игрок ${this.names.get(m.winner) || ''}`) : t.kind === 'hide' ? (m.winner === 'seeker' ? 'всех нашли' : 'кто-то спрятался отлично') : 'готово!'
      g.s.coop = [...new Set([...(g.s.coop || []), m.id])]; g.pay(pay, `${t.name}: ${why}`)
    }
  }
  room(r) {
    this.me = r.me; this.players = r.players; this.names = new Map(r.players.map(p => [p.id, p.name])); for (const id of this.peers.keys()) if (!r.players.some(p => p.id === id && p.on)) this.drop(id)
    this.task = r.task; const pts = r.task && ['collect', 'relay'].includes(r.task.kind) ? r.task.pts : [], key = JSON.stringify([r.task?.id, pts]); if (key === this.gk) return
    this.gk = key; for (const m of this.gifts) this.g.root.remove(m); this.gifts = pts.filter(p => p.by === null).map(p => { const m = M3.prop('gift', this.g.M); m.scale.setScalar(1.5); this.g.put(m, p.x, p.y); this.g.root.add(m); return m })
  }
  drop(id) { const q = this.peers.get(id); if (!q) return; this.g.root.remove(q.m); if (q.cm) this.g.root.remove(q.cm); this.peers.delete(id) }
  pos(m) {
    let q = this.peers.get(m.id); const name = this.names.get(m.id) || 'Друг'
    if (!q || q.name !== name) { this.drop(m.id); const b = M3.person({ top: TOPS[m.id % 8], legs: '#262d3b', shoes: '#f1efea', hat: m.id % 2 ? null : TOPS[(m.id + 3) % 8] }, this.g.M.skin); b.add(this.label(name, 2.05)); this.g.root.add(b); q = { id: m.id, name, m: b, x: m.x, y: m.y, a: m.a, seen: 0 }; this.peers.set(m.id, q) }
    const kind = M3.CARS[m.car] ? m.car : ''; if (kind + m.c !== q.look) { if (q.cm) this.g.root.remove(q.cm); q.cm = null; if (kind) { q.cm = M3.car(kind, m.c, this.g.M, true); q.cm.add(this.label(name, 2.15)); this.g.root.add(q.cm) } q.look = kind + m.c }
    Object.assign(q, { tx: m.x, ty: m.y, ta: m.a, v: m.v, car: kind, bus: m.bus, guest: m.guest, at: this.g.t }); if (Math.hypot(q.x - m.x, q.y - m.y) > 50) { q.x = m.x; q.y = m.y; q.a = m.a }
  }
  label(name, h) { const t = tag(name, { fg: '#ffe27a', scale: .7 }); t.position.y = h; return t }
  step(dt) {
    const g = this.g, p = g.p; this.sent -= dt
    if (this.sent <= 0) {
      const v = g.paused ? 0 : g.driving ? g.car.v : g.ride || g.guest ? 5 : p.v, f = x => Math.round(x * 100) / 100, m = { t: 'pos', x: f(p.x), y: f(p.y), a: f(p.a), v: f(v), d: g.driving ? g.kind : '', c: g.s.paint[g.kind] || '#eef0f0', b: g.ride ? `${g.ride.li}:${g.ride.k}` : '', g: g.guest || 0 }, key = JSON.stringify(m)
      if (key !== this.key || (this.idle += .14) > (this.task ? .5 : 2)) { this.key = key; this.idle = 0; this.link.send(m) } this.sent = .14
    }
    for (const q of this.peers.values()) {
      if (g.t - q.at < .5) { q.tx += Math.cos(q.ta) * q.v * dt; q.ty += Math.sin(q.ta) * q.v * dt } const k = 1 - Math.exp(-dt * 8), da = Math.atan2(Math.sin(q.ta - q.a), Math.cos(q.ta - q.a)); q.x += (q.tx - q.x) * k; q.y += (q.ty - q.y) * k; q.a += da * k
      const near = Math.hypot(q.x - p.x, q.y - p.y) < 320, foot = !q.car && !q.bus && !q.guest; q.m.visible = near && foot; if (q.m.visible) { g.put(q.m, q.x, q.y, q.a); M3.pose(q.m, q.v, dt) }
      if (q.cm) { q.cm.visible = near && !(g.guest === q.id && g.first); g.put(q.cm, q.x, q.y, q.a); for (const [, w] of q.cm.userData.wheels) w.rotation.x += q.v * dt / .3 }
    }
    this.gifts.forEach(m => { m.rotation.y = g.t * 1.4; m.position.y = .15 + Math.sin(g.t * 2) * .1 })
  }
  get frozen() { return this.task?.kind === 'hide' && this.task.it === this.me && this.link.now() < this.task.hide }
  get nocab() { return !!this.task && NOCAB.includes(this.task.kind) }
  closest() { return [...this.peers.values()].sort((a, b) => dist(a, this.g.p) - dist(b, this.g.p))[0] }
  goals() {
    const t = this.task, g = this.g; if (!t) return null; const open = t.pts.filter(p => p.by === null)
    if (t.kind === 'collect') return open.sort((a, b) => dist(a, g.p) - dist(b, g.p)).slice(0, 4)
    if (t.kind === 'relay') return open.slice(0, 1); if (t.kind === 'split') return open; if (t.kind === 'hide') return []
    if (t.kind === 'pose' || (t.kind === 'tag' && t.it === this.me)) return [this.closest()].filter(Boolean); if (t.kind === 'tag') return []
    if (t.kind === 'bus') return [g.stops.reduce((a, b) => (dist(a, g.p) < dist(b, g.p) ? a : b))]
    return t.pts
  }
  hint() {
    const t = this.task; if (!t) return ''; const now = this.link.now(), sec = Math.max(0, Math.ceil((t.end - now) / 1000)), time = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, n = t.pts.filter(p => p.by !== null).length, d = spec(t.id), name = id => (id === this.me ? 'ты' : this.names.get(id) || 'друг')
    if (t.kind === 'tag') return t.it === this.me ? `Водишь ты! Догоняй. ${time}` : `Водит ${name(t.it)}. Убегай! ${time}`
    if (t.kind === 'hide') { if (now < t.hide) { const w = Math.ceil((t.hide - now) / 1000); return t.it === this.me ? `Не подглядывай, считай: ${w}` : `Прячься! Ищет ${name(t.it)}. ${w}` } return t.it === this.me ? `Ищи друзей: ${t.found.length} найдено. ${time}` : t.found.includes(this.me) ? `Тебя нашли. ${time}` : `Сиди тихо. ${time}` }
    if (t.kind === 'relay') return `${t.last === this.me ? 'Теперь очередь друга' : 'Беги к точке!'} ${n} из ${t.pts.length} · ${time}`
    if (t.kind === 'collect') return `${d.text}: ${n} из ${t.pts.length} · ${time}`
    return `${t.since ? 'Отлично, держитесь так!' : d.text} · ${time}`
  }
  near(add) { const g = this.g; for (const q of this.peers.values()) if (q.car && Math.abs(q.v) < 2) add(q, `Сесть к другу: ${q.name}`, () => { g.guest = q.id; g.yaw = q.a; g.looked = 0; g.pitch = .1 }, 4.2) }
  start(id) {
    const t = spec(id), g = this.g, n = this.players.filter(p => p.on).length, pts = []
    if (t.spots) pts.push(...t.spots.map(k => ({ x: g.meta.spots[k].x, y: g.meta.spots[k].y })))
    if (t.near) { const need = t.near[2] || Math.min(4, n); for (let i = 0; i < 24 && pts.length < need; i++) { const s = g.spotNear(t.near[0], t.near[1]); if (s && pts.every(p => dist(p, s) > 22)) pts.push({ x: s.x, y: s.y }) } }
    this.link.send({ t: 'task', id, pts })
  }
  // Перенос к другу бесплатный: главное — быть вместе
  async join(id) { const q = this.peers.get(id); if (!q || this.nocab) return; const g = this.g; await g.travel(q.x + 3, q.y + 1).catch(() => false); g.pause(false) }
}
export { COOP }
