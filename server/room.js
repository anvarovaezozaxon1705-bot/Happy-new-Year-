import { DurableObject } from 'cloudflare:workers'
import RULES, { think } from '../src/net/rules.js'
import { advance, begin, spec } from '../src/city/coop.js'

const DAY = 864e5, clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n)
// Одна комната — один объект. Партия лежит в хранилище, поэтому обрыв связи её не портит.
export class Room extends DurableObject {
  constructor(ctx, env) { super(ctx, env); this.pos = new Map(); this.rate = new Map(); ctx.blockConcurrencyWhile(async () => { this.r = await ctx.storage.get('r') }) }
  async create(code, game, opt) {
    if (this.r) return false
    this.r = { code, game, opt: { limit: opt?.limit }, phase: 'lobby', players: [], order: [], state: null, round: 0, wins: {}, next: 1, task: null, due: 0, empty: Date.now() }
    await this.save(); return true
  }
  async exists() { return !!this.r }
  async save() {
    const r = this.r, on = this.online(); if (on.size) r.empty = 0; else r.empty ||= Date.now()
    await this.ctx.storage.put('r', r)
    const at = [r.due, r.empty && r.empty + DAY, r.task && r.task.end + 500].filter(Boolean); if (at.length) await this.ctx.storage.setAlarm(Math.max(Date.now() + 50, Math.min(...at)))
  }
  online() { return new Set(this.ctx.getWebSockets().filter(w => w.readyState === 1).map(w => w.deserializeAttachment()?.id)) }
  async fetch(req) {
    if (!this.r) return new Response('Нет такой комнаты', { status: 404 })
    if (req.headers.get('upgrade') !== 'websocket') return new Response('ws', { status: 426 })
    const q = new URL(req.url).searchParams, token = clean(q.get('token'), 64), name = clean(q.get('name'), 14) || 'Гость', r = this.r
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server)
    const drop = text => { server.send(JSON.stringify({ t: 'err', text, fatal: true })); server.close(4000, 'no'); return new Response(null, { status: 101, webSocket: client }) }
    if (token.length < 16) return drop('Обнови страницу')
    let p = r.players.find(p => p.token === token)
    if (!p) { if (r.players.length >= RULES[r.game].max) { const on = this.online(), idle = r.players.find(o => !on.has(o.id) && (r.phase !== 'play' || !r.order.includes(o.id))); if (!idle) return drop('Комната заполнена'); r.players = r.players.filter(o => o !== idle) } p = { id: r.next++, token, name }; r.players.push(p) }
    let n = name, k = 2; while (r.players.some(o => o !== p && o.name === n)) n = `${name.slice(0, 11)} ${k++}`; p.name = n; p.left = false
    for (const w of this.ctx.getWebSockets()) if (w !== server && w.deserializeAttachment()?.id === p.id) { w.serializeAttachment({ id: 0 }); w.close(4001, 'other') }
    server.serializeAttachment({ id: p.id }); this.arm(); await this.save(); this.cast()
    return new Response(null, { status: 101, webSocket: client })
  }
  who(ws) { const id = ws.deserializeAttachment()?.id; return id ? this.r?.players.find(p => p.id === id) : null }
  seat(p) { return this.r.order.indexOf(p.id) }
  cast(only) {
    const r = this.r, R = RULES[r.game], on = this.online(), players = r.players.filter(p => !p.left).map(p => ({ id: p.id, name: p.name, on: on.has(p.id), wins: r.wins[p.id] || 0 })), host = this.host()
    for (const ws of this.ctx.getWebSockets()) {
      const p = this.who(ws); if (!p || (only && ws !== only)) continue
      const seat = this.seat(p); this.tell(ws, { t: 'room', now: Date.now(), code: r.code, game: r.game, opt: r.opt, phase: r.phase, round: r.round, n: r.n || 0, due: r.due, players, order: r.order, host, me: p.id, seat, table: r.order.map(id => { const q = r.players.find(p => p.id === id); return { name: q?.name || 'Игрок', on: on.has(id) } }), state: r.state && seat >= 0 ? R.view(r.state, seat) : null, wait: r.state ? R.wait(r.state) : [], task: r.task })
    }
  }
  host() { const on = this.online(); return (this.r.players.find(p => on.has(p.id)) || this.r.players[0])?.id }
  tell(ws, m) { try { ws.send(JSON.stringify(m)) } catch { /* уже закрыт */ } }
  all(m, but) { for (const ws of this.ctx.getWebSockets()) if (ws !== but && this.who(ws)) this.tell(ws, m) }
  // Если ждём тех, кто отключился, ходим за них быстрее
  arm() {
    const r = this.r, R = RULES[r.game]; r.due = 0; if (r.phase !== 'play' || !r.state) return
    const w = R.wait(r.state); if (!w.length) return
    const on = this.online(), gone = w.every(i => !on.has(r.order[i])); r.due = Date.now() + (gone ? Math.min(20000, think(R, r.state)) : think(R, r.state))
    if (gone && w.every(i => r.players.find(p => p.id === r.order[i])?.left !== false && !on.has(r.order[i]))) r.due = Date.now() + (r.players.some(p => on.has(p.id)) ? 8000 : 60000)
  }
  put(state) {
    const r = this.r, R = RULES[r.game]; r.state = state; r.n = (r.n || 0) + 1
    if (R.over(state) && r.phase === 'play') { r.phase = 'over'; for (const i of R.win(state)) r.wins[r.order[i]] = (r.wins[r.order[i]] || 0) + 1 }
    this.arm()
  }
  async webSocketMessage(ws, raw) {
    const r = this.r, p = this.who(ws); if (!p || typeof raw !== 'string' || raw.length > 4000) return
    const now = Date.now(), q = this.rate.get(p.id) || { t: now, n: 0 }; if (now - q.t > 1000) { q.t = now; q.n = 0 } this.rate.set(p.id, q); if (++q.n > 30) return
    let m; try { m = JSON.parse(raw) } catch { return } if (!m || typeof m !== 'object') return
    if (m.t === 'pos') return this.move(ws, p, m, now)
    try {
      const R = RULES[r.game]
      if (m.t === 'say') return this.all({ t: 'say', id: p.id, name: p.name, k: Math.max(0, Math.min(7, m.k | 0)) })
      if (m.t === 'start' && r.game !== 'world') {
        if (p.id !== this.host()) throw new Error('Начинает тот, кто создал комнату')
        if (r.phase === 'play') return
        const on = this.online(); r.players = r.players.filter(p => on.has(p.id)); const list = r.players.slice(0, R.max)
        if (list.length < R.min) throw new Error(`Нужно минимум ${R.min}`)
        r.order = list.map(p => p.id); r.phase = 'play'; if ([0, 15, 30].includes(m.limit)) r.opt.limit = m.limit
        this.put(R.make(list.length, r.opt, r.round++, list.map(p => p.name)))
      } else if (m.t === 'act' && r.phase === 'play') { if (this.seat(p) < 0 || !m.a || typeof m.a !== 'object') return; this.put(R.act(r.state, this.seat(p), m.a)) }
      else if (m.t === 'leave') { p.left = true; if (!r.order.includes(p.id) || r.phase !== 'play') r.players = r.players.filter(o => o !== p); this.pos.delete(p.id); ws.serializeAttachment({ id: 0 }); ws.close(1000, 'bye'); this.all({ t: 'bye', id: p.id }); this.arm() }
      else if (m.t === 'task' && r.game === 'world') {
        if (r.task) throw new Error('Сначала закончите текущее задание')
        const on = this.online(), my = this.pos.get(p.id), T = spec(m.id)
        if (T && ['race', 'tag', 'hide'].includes(T.kind) && r.players.some(o => on.has(o.id) && !(my && this.pos.get(o.id) && Math.hypot(my.x - this.pos.get(o.id).x, my.y - this.pos.get(o.id).y) < 90))) throw new Error('Сначала встаньте рядом: в телефоне есть кнопка «К другу»')
        r.task = begin(m.id, m.pts, r.players.filter(p => on.has(p.id)).map(p => p.id), now); this.all({ t: 'news', text: `${p.name}: «${spec(m.id).name}». Поехали!` })
      } else if (m.t === 'stop' && r.task) { r.task = null; this.all({ t: 'news', text: `${p.name} отменяет задание` }) }
      else return
      await this.save(); this.cast()
    } catch (e) { this.tell(ws, { t: 'err', text: e instanceof TypeError ? 'Сейчас так нельзя' : e.message }); this.cast(ws) }
  }
  async move(ws, p, m, now) {
    if (this.r.game !== 'world' || ![m.x, m.y, m.a, m.v].every(Number.isFinite)) return
    const s = { id: p.id, x: m.x, y: m.y, a: m.a, v: m.v, car: clean(m.d, 8), c: /^#[0-9a-f]{6}$/.test(m.c) ? m.c : '#eef0f0', bus: clean(m.b, 14), guest: m.g | 0, at: now }
    this.pos.set(p.id, s); const t = this.r.task, hidden = t?.kind === 'hide' && p.id !== t.it && !t.found.includes(p.id), out = JSON.stringify({ t: 'pos', ...s }), far = hidden && JSON.stringify({ t: 'bye', id: p.id })
    for (const w of this.ctx.getWebSockets()) { const o = w !== ws && this.who(w); if (!o) continue; const q = hidden && o.id === t.it && this.pos.get(o.id); try { w.send(hidden && o.id === t.it && !(q && Math.hypot(q.x - s.x, q.y - s.y) < 30) ? far : out) } catch { /* закрыт */ } }
    if (t && now - (this.tick || 0) > 300) { this.tick = now; await this.coop(now) }
  }
  async coop(now) {
    const r = this.r, on = this.online(), x = advance(r.task, [...this.pos.values()].filter(p => on.has(p.id) && now - p.at < 8000), now)
    if (x.task === r.task) return
    r.task = x.task; if (x.result) this.all({ t: 'done', ...x.result }); await this.save(); this.cast()
  }
  async webSocketClose(ws) { const p = this.who(ws); if (!this.r) return; ws.serializeAttachment({ id: 0 }); if (p) { this.pos.delete(p.id); this.all({ t: 'bye', id: p.id }) } if (this.r.phase === 'lobby' && this.r.game !== 'world' && p && p.id !== this.r.players[0]?.id) p.left = false; this.arm(); await this.save(); this.cast() }
  async webSocketError(ws) { await this.webSocketClose(ws) }
  async alarm() {
    const r = this.r, now = Date.now(); if (!r) return
    if (!this.online().size && r.empty && now - r.empty >= DAY) { await this.ctx.storage.deleteAll(); this.r = undefined; return }
    if (r.task && now >= r.task.end) await this.coop(now)
    if (r.due && now >= r.due - 100 && r.phase === 'play') {
      const R = RULES[r.game]
      try { if (R.late) this.put(R.late(r.state)); else for (const i of R.wait(r.state)) if (r.phase === 'play' && R.wait(r.state).includes(i)) this.put(R.act(r.state, i, R.bot(r.state, i))) } catch (e) { console.error('ход за игрока', e.message); r.due = now + 30000 }
      this.cast()
    }
    await this.save()
  }
}
