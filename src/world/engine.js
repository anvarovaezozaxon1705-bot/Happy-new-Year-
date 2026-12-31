import { sfx } from '../audio.js'
import { cover } from '../gift.js'
import { Art, FONT, TAU } from './art.js'
import { City, U, inPoly, onSeg } from './city.js'
import { MEMORIES } from './map.js'
import { COLLECT, HER, LOT, NPCS, SECRETS } from './quests.js'

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
const AREA = { 1: '#143a40', 2: '#13293a', 3: '#14473f', 4: '#3b7dc4', 5: '#28346b', 6: '#1c5a5c', 7: '#17303c', 8: '#161f4a' }
const ROAD = { 0: '#3b7dc4', 1: '#2b346a', 2: '#2b346a', 3: '#2b346a', 4: '#2b346a', 5: '#28315f', 6: '#28315f', 7: '#222b58', 8: '#33407f', 9: '#3d4c8f', 10: '#26305c', 11: '#54486f' }
const CARS = ['#ff4f7b', '#ffd35c', '#8c6bff', '#3fe0d0', '#f2f5ff', '#ff8a3d', '#f2f5ff', '#f2f5ff']

export class Game extends Art {
  // save — прогресс мира; on — { save, hud, dialog, memory, metro, finale, travel }
  constructor(canvas, { save, face, photos, meta, on }) {
    super()
    this.cv = canvas; this.g = canvas.getContext('2d')
    this.s = structuredClone(save); this.face = face; this.photos = photos; this.on = on; this.meta = meta
    const at = o => ({ ...o, x: meta.spots[o.at].x + (o.dx || 0) * U, y: meta.spots[o.at].y + (o.dy || 0) * U })
    this.npcs = NPCS.map(at); this.secrets = SECRETS.map(at); this.HER = at(HER); this.LOT = at(LOT)
    this.collect = Object.fromEntries(Object.entries(COLLECT).map(([k, v]) => [k, v.map(at)]))
    this.mem = MEMORIES.map(([k, dx, dy]) => at({ at: k, dx, dy }))
    this.TREE = { x: meta.spots.square.x, y: meta.spots.square.y, r: 44 }
    const hx = this.LOT.x, hy = this.LOT.y - 26 * U, w = 13 * U, h = 10 * U
    this.HOME = { p: new Float32Array([hx - w, hy - h, hx + w, hy - h, hx + w, hy + h, hx - w, hy + h]), x0: hx - w, y0: hy - h, x1: hx + w, y1: hy + h, cx: hx, cy: hy, f: 3, z: .13, turn: 1, area: 4 * w * h, c: '#5a2a50', neon: '#ffd27a', name: 'ДОМ', h: 3 }
    this.city = new City(meta); this.city.hide.push(this.HOME)
    const start = meta.spots.santa
    this.p = { x: start.x + 6 * U, y: start.y + 14 * U, a: -Math.PI / 2, walk: 0, vx: 0, vy: 0, ...(save.pos || {}) }
    this.her = this.s.stage === 5 ? { x: this.p.x + 40, y: this.p.y } : this.s.stage === 6 ? { x: this.TREE.x + 80, y: this.TREE.y + 70 } : { ...this.HER }
    this.car = { ...meta.spots.car, a: 0, v: 0, c: '#1f9dff', ...(save.car || {}) }
    this.driving = false; this.paused = true; this.keys = new Set(); this.stick = { x: 0, y: 0 }
    this.t = 0; this.talk = {}; this.near = null; this.hudKey = ''; this.sparks = []; this.shake = 0; this.traffic = []; this.z = 1; this.place = ''; this.placeAt = 0
    this.snow = Array.from({ length: 90 }, () => [Math.random(), Math.random(), .4 + Math.random()])
    this.kd = e => {
      if (e.target.closest?.('input,textarea')) return
      if (KEYS[e.code]) { this.keys.add(e.code); e.preventDefault() }
      if ((e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space') && !e.repeat && !this.paused) { e.preventDefault(); this.act() }
    }
    this.ku = e => this.keys.delete(e.code)
    this.blur = () => { this.keys.clear(); this.stick = { x: 0, y: 0 } }
    addEventListener('keydown', this.kd); addEventListener('keyup', this.ku); addEventListener('blur', this.blur)
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas)
    this.resize()
  }
  async start() {
    await this.city.prepare(this.p.x, this.p.y)
    if (this.dead) return
    this.unstick(this.p, 11)
    let last = performance.now()
    const loop = now => {
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(.04, (now - last) / 1000); last = now
      this.t += dt
      this.city.stream(this.p.x, this.p.y)
      if (!this.paused) this.update(dt)
      this.draw()
    }
    this.raf = requestAnimationFrame(loop)
    this.hud()
  }
  destroy() {
    this.dead = true
    cancelAnimationFrame(this.raf); this.ro.disconnect()
    removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); removeEventListener('blur', this.blur)
    this.store()
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1)
    this.w = r.width || 1; this.h = r.height || 1
    this.cv.width = this.w * d; this.cv.height = this.h * d
    this.base = Math.max(.7, Math.min(1.05, Math.max(this.w, this.h) / 1300)); this.dpr = d
  }
  get zoom() { return this.base * this.z }
  pause(v) { this.paused = v; if (v) this.blur() }
  store() {
    const r = o => ({ x: Math.round(o.x), y: Math.round(o.y) })
    this.on.save({ ...this.s, pos: r(this.p), car: r(this.car) })
  }

  // ---------- логика ----------
  collide(o, r, skipCar) {
    let hit = this.city.collide(o, r)
    if (this.s.stage >= 5) {
      const b = this.HOME, nx = Math.max(b.x0, Math.min(o.x, b.x1)), ny = Math.max(b.y0, Math.min(o.y, b.y1)), d = Math.hypot(o.x - nx, o.y - ny)
      if (d < r) { hit = true; if (d > .01) { o.x = nx + (o.x - nx) / d * r; o.y = ny + (o.y - ny) / d * r } else o.y = b.y1 + r }
    }
    const round = [this.TREE, ...this.traffic.map(c => ({ x: c.x, y: c.y, r: 20 }))]
    if (!skipCar) round.push({ x: this.car.x, y: this.car.y, r: 18 })
    for (const c of round) {
      const d = dist(o, c), m = r + c.r
      if (d < m) { hit = true; const k = d || 1; o.x = c.x + (d ? (o.x - c.x) / k : 1) * m; o.y = c.y + (o.y - c.y) / k * m }
    }
    if (inPoly(this.meta.border, o.x, o.y, U)) o.ok = [o.x, o.y]
    else if (o.ok) { hit = true; [o.x, o.y] = o.ok; if (this.t > (this.edge || 0)) { this.edge = this.t + 6; this.on.note('Граница Ташкента. Дальше — область') } }
    return hit
  }
  unstick(o, r) { for (let i = 0; i < 6; i++) if (!this.collide(o, r)) break }
  // Метро и такси: переносит в любую точку города
  async travel(x, y) {
    this.pause(true); this.driving = false
    await this.city.prepare(x, y)
    const q = this.city.nearestRoad(x, y) || this.city.nearestRoad(x, y, r => r.kind < 11, 600 * U)
    const p = this.p
    if (!q && !inPoly(this.meta.border, x, y, U)) return false
    p.x = q ? q.x : x; p.y = q ? q.y : y; p.vx = p.vy = 0; p.ok = [p.x, p.y]; this.traffic = []; this.cam = null
    // Своя машина ждёт рядом, на ближайшей проезжей улице
    const r = this.city.nearestRoad(p.x + 60, p.y, o => o.kind >= 4 && o.kind <= 7, 250 * U)
    if (r) Object.assign(this.car, { x: r.x, y: r.y, v: 0, ok: [r.x, r.y] })
    if (this.s.stage === 5) { this.her.x = p.x + 30; this.her.y = p.y + 10 }
    this.unstick(p, 11); this.placeAt = 0; this.store()
    return true
  }
  spawn() {
    const a = Math.random() * TAU, v = this.view, R = Math.hypot(v.w, v.h) / 2 + 120 + Math.random() * 300
    const q = this.city.nearestRoad(this.p.x + Math.cos(a) * R, this.p.y + Math.sin(a) * R, r => r.kind <= 5, 90 * U)
    if (!q || Math.hypot(q.x - this.p.x, q.y - this.p.y) < R * .8) return
    const r = q.road, fwd = r.one ? r.one === 1 : Math.random() > .5
    const c = { v: 60, honk: 0, c: CARS[Math.random() * CARS.length | 0], top: { 1: 330, 2: 260, 3: 220, 4: 180, 5: 120 }[r.kind], lane: Math.random() }
    this.enter(c, r, fwd)
    // Встаём на ближайший к точке отрезок
    let best = 1e9, at = 0
    for (let k = 0; k + 1 < c.n; k++) { const A = this.node(c, k), Z = this.node(c, k + 1), [x, y] = onSeg(...A, ...Z, q.x, q.y), d = Math.hypot(x - q.x, y - q.y); if (d < best) { best = d; at = k; c.x = x; c.y = y } }
    c.k = at; this.drive(c, 0); c.a = c.dir
    if (this.traffic.every(o => dist(o, c) > 90)) this.traffic.push(c)
  }
  enter(c, road, fwd) {
    c.road = road; c.fwd = fwd; c.n = road.p.length / 2; c.k = 0
    c.side = road.one ? (c.lane - .5) * Math.max(0, road.w - 34) : road.kind <= 3 ? road.w * (.14 + c.lane * .2) : road.w * .23
  }
  node(c, k) { const i = (c.fwd ? k : c.n - 1 - k) * 2; return [c.road.p[i], c.road.p[i + 1]] }
  // c.x, c.y — точка на оси дороги; рисуем со сдвигом в свою полосу
  drive(c, d) {
    for (let guard = 0; guard < 12; guard++) {
      if (c.k + 1 >= c.n) {
        const [x, y] = this.node(c, c.n - 1)
        const next = this.city.ends(x, y).filter(([r, start]) => r !== c.road && r.kind <= 5 && (!r.one || (r.one === 1) === start)).filter(([r, start]) => {
          const i = start ? 0 : r.p.length - 2, j = start ? 2 : r.p.length - 4
          return Math.abs(turn(c.dir, Math.atan2(r.p[j + 1] - r.p[i + 1], r.p[j] - r.p[i]))) < 2.2
        })
        if (!next.length) return false
        const [r, start] = next[Math.random() * next.length | 0]
        this.enter(c, r, start)
      }
      const [bx, by] = this.node(c, c.k + 1), L = Math.hypot(bx - c.x, by - c.y)
      if (L > .5) c.dir = Math.atan2(by - c.y, bx - c.x)
      if (d < L) { c.x += Math.cos(c.dir) * d; c.y += Math.sin(c.dir) * d; return true }
      d -= L; c.x = bx; c.y = by; c.k++
    }
    return true
  }
  update(dt) {
    let ix = this.stick.x, iy = this.stick.y
    for (const k of this.keys) { ix += KEYS[k][0]; iy += KEYS[k][1] }
    const m = Math.hypot(ix, iy)
    if (m > 1) { ix /= m; iy /= m }
    const mag = Math.min(1, m), p = this.p
    if (this.driving) {
      const c = this.car, ice = this.city.onIce(c.x, c.y)
      if (mag > .15) {
        const diff = turn(c.a, Math.atan2(iy, ix))
        c.a += Math.max(-3.6 * dt, Math.min(3.6 * dt, diff)) * Math.min(1, .35 + c.v / 160) * (ice ? .3 : 1)
        const aim = (this.top || 360) * mag * (Math.abs(diff) > 1.4 ? .3 : 1)
        c.v += (aim - c.v) * Math.min(1, dt * (aim > c.v ? .9 : 2.4))
      } else c.v *= Math.exp(-dt * (ice ? .5 : 2.2))
      c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt
      if (this.collide(c, 15, true)) { if (c.v > 150) { sfx('bump'); this.shake = .25 } c.v *= .6 }
      p.x = c.x; p.y = c.y; p.ok = c.ok
    } else {
      const grip = Math.min(1, dt * (this.city.onIce(p.x, p.y) ? 1.3 : 14)), sp = 175
      p.vx += (ix * sp - p.vx) * grip; p.vy += (iy * sp - p.vy) * grip
      p.x += p.vx * dt; p.y += p.vy * dt
      if (mag > .1) {
        p.a += turn(p.a, Math.atan2(iy, ix)) * Math.min(1, dt * 14)
        const was = Math.sin(p.walk) > 0
        p.walk += dt * 11 * mag
        if (Math.sin(p.walk) > 0 !== was) sfx('step')
      }
      this.collide(p, 11)
    }
    // Чем быстрее едем, тем выше камера
    const far = this.driving ? 1 - Math.min(.45, this.car.v / 1150) : 1
    this.z += (far - this.z) * Math.min(1, dt * 1.6)

    if (this.view && this.traffic.length < 16 && this.t > (this.spawnAt || 0)) { this.spawnAt = this.t + .12; this.spawn() }
    this.traffic = this.traffic.filter(c => {
      const ahead = { x: c.px + Math.cos(c.dir) * 48, y: c.py + Math.sin(c.dir) * 48 }
      const stop = c.px !== undefined && [p, this.car, ...this.traffic.filter(o => o !== c).map(o => ({ x: o.px, y: o.py }))].some(o => dist(ahead, o) < 32)
      c.wait = stop && c.v < 6 ? (c.wait || 0) + dt : 0
      c.v += ((stop ? 0 : c.top) - c.v) * Math.min(1, dt * (stop ? 9 : 1.4))
      if (stop && dist(ahead, p) < 32 && this.t > c.honk) { sfx('horn'); c.honk = this.t + 3.5; c.beep = this.t + .9 }
      if (!this.drive(c, c.v * dt)) return dist(c, p) < 500 && (c.top = 0, c.gone = (c.gone || 0) + dt) < 2
      c.a += turn(c.a, c.dir) * Math.min(1, dt * 9)
      c.px = c.x - Math.sin(c.a) * c.side; c.py = c.y + Math.cos(c.a) * c.side
      return dist(c, p) < Math.hypot(this.view.w, this.view.h) / 2 + 700 && c.wait < 9
    })
    if (this.s.stage === 5) {
      const h = this.her, d = dist(h, p)
      if (d > 700) { h.x = p.x - 50; h.y = p.y }
      if (d > 48) { const v = Math.min(420, 90 + (d - 48) * 4) * dt; h.x += (p.x - h.x) / d * v; h.y += (p.y - h.y) / d * v; h.a = Math.atan2(p.y - h.y, p.x - h.x); h.walk = (h.walk || 0) + dt * 11 }
      if (!this.driving) this.collide(h, 9)
      // Упёрлась в стену — через секунду догоняет по другой улице.
      const now = dist(h, p)
      this.lost = d > 90 && now > d - 40 * dt ? (this.lost || 0) + dt : 0
      if (this.lost > 1) { this.lost = 0; h.x = p.x - Math.cos(p.a) * 40; h.y = p.y - Math.sin(p.a) * 40; this.collide(h, 9) }
      if (dist(p, this.TREE) < 125 && !this.driving) this.finale()
    }
    this.mem.forEach((o, i) => {
      if (!this.s.memories.includes(i) && dist(p, o) < 44) { this.s.memories = [...this.s.memories, i]; sfx('secret'); this.store(); this.on.memory(i) }
    })
    if (this.t > this.placeAt) this.where()
    this.near = this.findNear()
    this.shake = Math.max(0, this.shake - dt)
    if (this.show) this.fireworks(dt)
    if ((this.saveAt ?? 0) < this.t) { this.saveAt = this.t + 4; this.store() }
    this.hud()
  }
  // Улица и район под ногами
  where() {
    this.placeAt = this.t + .4
    const { x, y } = this.p, any = this.city.nearestRoad(x, y, r => r.kind <= 7, 25 * U), named = this.city.nearestRoad(x, y, r => r.name && r.kind <= 8, 45 * U)
    this.top = any && any.d < any.road.w / 2 + 14 ? { 1: 640, 2: 560, 3: 500, 4: 430, 5: 330 }[any.road.kind] || 270 : 210
    this.place = [named?.road.name, this.meta.districts.find(d => inPoly(d.p, x, y, U))?.n].filter(Boolean).join(' · ') || 'Ташкент'
  }

  goals() {
    const { stage, items } = this.s
    if (stage === 0) return [this.npcs[0]]
    if (stage === 1) return [this.HER]
    if (stage === 5) return [this.TREE]
    const left = (this.collect[stage] || []).filter(q => !items.includes(q.id))
    if (left.length) return left
    return stage === 2 ? [this.HER] : stage === 4 ? [this.LOT] : []
  }
  hint() {
    const { stage } = this.s, set = this.collect[stage], n = set?.filter(q => this.s.items.includes(q.id)).length, full = set && n === set.length
    return [
      'Поговори с Дедом Морозом у ёлки на сквере',
      'Она ждёт в Национальном парке, у озера',
      full ? 'Отнеси подарки ей в Национальный парк' : `Цветы с Алайского, кофе с Бродвея, игрушка из Magic City: ${n} из 3`,
      `Закрой побочные линии: ${n} из 3`,
      full ? 'Отвези всё на участок у Центрального парка' : `Собери основу отношений: ${n} из 4`,
      'Прогуляйтесь вместе к ёлке на сквере Амира Темура',
      'Миссия пройдена. Весь Ташкент твой: ищи секреты',
    ][stage]
  }
  findNear() {
    if (this.driving) return this.car.v < 170 ? { label: 'Выйти', do: () => this.exitCar() } : null
    const { stage, items } = this.s, list = [], p = this.p
    const add = (o, label, fn, r = 58) => { const d = dist(p, o); if (d < r) list.push({ d, label, do: fn }) }
    for (const n of this.npcs) add(n, 'Поговорить', () => this.chat(n))
    if (stage !== 5) add(this.her, 'Поговорить', () => this.chatHer())
    for (const q of this.collect[stage] || []) if (!items.includes(q.id)) add(q, q.label, () => this.take(q), 66)
    if (stage === 4 && this.collect[4].every(q => items.includes(q.id))) add(this.LOT, 'Построить', () => this.build(), 100)
    for (const s of this.secrets) add(s, s.label, () => this.secret(s))
    for (const m of this.meta.metro) add(m, 'Спуститься в метро', () => this.on.metro(m), 62)
    add(this.car, 'Сесть в машину', () => { this.driving = true; this.car.a ||= 0; sfx('car') }, 54)
    return list.sort((a, b) => a.d - b.d)[0] || null
  }
  act() { this.near?.do() }
  exitCar() {
    this.driving = false; const c = this.car; c.v = 0
    this.p.x = c.x - Math.sin(c.a) * 34; this.p.y = c.y + Math.cos(c.a) * 34; this.p.vx = this.p.vy = 0
    this.unstick(this.p, 11)
    if (this.s.stage === 5) { this.her.x = this.p.x + 20; this.her.y = this.p.y + 20 }
  }
  setStage(n) { this.s.stage = n; sfx('win'); this.store(); this.hud() }
  chat(n) {
    if (n.id === 'santa' && this.s.stage === 0)
      return this.on.dialog(n.name, ['Тимур! Наконец-то. Ташкент обновился до версии 2026, а твоя личная жизнь всё ещё в бета-тесте.', 'Держи главную миссию: PERSONAL LIFE UPDATE. Пять заданий, одна награда.', 'Начни с Национального парка, там у озера стоит Она. Твоя синяя машина рядом, а метро вон там. И умоляю, не начинай с философии.'], () => this.setStage(1))
    const i = this.talk[n.id] || 0
    this.talk[n.id] = (i + 1) % n.lines.length
    this.on.dialog(n.name, n.lines[i])
  }
  chatHer() {
    const { stage, items } = this.s, her = 'Она'
    if (stage === 0) return this.on.dialog(her, ['Привет! Кажется, сначала с тобой хотел поговорить Дед Мороз. Он у ёлки на сквере.'])
    if (stage === 1) return this.on.dialog(her, ['Привет. Ты уже пять минут стоишь и что-то обдумываешь.', 'Давай без предисловий. Цветы, кофе и что-нибудь плюшевое — и я поверю, что ты умеешь завершать квесты.'], () => this.setStage(2))
    if (stage === 2 && this.collect[2].every(q => items.includes(q.id))) return this.on.dialog(her, ['Цветы, кофе и… медведь? С сорок седьмой попытки? Это самое романтичное, что я слышала.', 'Только у тебя на карте ещё три жёлтых сердечка. Разберись с ними, пожалуйста. По-хорошему.'], () => this.setStage(3))
    this.on.dialog(her, [{ 2: 'Цветы на Алайском базаре, кофе на Бродвее, игрушка в Magic City. Я записала, чтобы ты не отложил.', 3: 'Сначала закрой параллельные линии. Я подожду, у меня кофе.', 4: 'Доверие, юмор, забота, время. Потом на участок у Центрального парка.' }[stage] ?? 'Хороший у нас город. И линия одна.'])
  }
  take(q) {
    const done = () => {
      this.s.items = [...this.s.items, q.id]; sfx('pickup')
      if (this.s.stage === 3 && this.collect[3].every(x => this.s.items.includes(x.id))) {
        this.setStage(4)
        this.on.dialog('Система', ['Параллельные сюжетные линии остановлены. Процессору сразу стало легче.', 'Следующее задание: построить крепкие отношения. Материалы уже на карте.'])
      }
      this.store(); this.hud()
    }
    q.say ? this.on.dialog(q.who, q.say, done) : done()
  }
  build() {
    this.setStage(5); this.shake = .4
    this.her = { x: this.LOT.x + 40, y: this.LOT.y + 20, a: 0 }
    this.unstick(this.p, 11)
    this.on.dialog('Она', ['Доверие, юмор, забота и время. Смотри-ка, стоит. И даже не по инструкции.', 'Пойдём к ёлке на сквере? Просто прокатимся. Вместе.'])
  }
  finale() {
    this.s.stage = 6; this.store(); this.show = true; sfx('win'); this.hud()
    this.on.finale()
  }
  secret(s) {
    this.on.dialog(s.who, s.say, () => {
      if (this.s.secrets.includes(s.id)) return
      this.s.secrets = [...this.s.secrets, s.id]; sfx('secret'); this.store(); this.hud()
    })
  }
  hud() {
    const h = { stage: this.s.stage, hint: this.hint(), place: this.place, memories: this.s.memories.length, secrets: this.s.secrets.length, act: this.near?.label || '', speed: this.driving ? Math.round(this.car.v / 40) * 10 : null }
    const k = JSON.stringify(h)
    if (k !== this.hudKey) { this.hudKey = k; this.on.hud(h) }
  }

  // ---------- рисование ----------
  fireworks(dt) {
    if (Math.random() < dt * 1.6) {
      const x = this.p.x + (Math.random() - .5) * 700, y = this.p.y + (Math.random() - .5) * 500, c = ['#2fb4ff', '#b56bff', '#ffd27a', '#ff7ad1', '#ffffff'][Math.random() * 5 | 0]
      for (let i = 0; i < 34; i++) { const a = i / 34 * TAU, v = 120 + Math.random() * 90; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1.3, c }) }
      sfx('boom')
    }
    for (const s of this.sparks) { s.x += s.vx * dt; s.y += s.vy * dt; s.vx *= .97; s.vy *= .97; s.l -= dt }
    this.sparks = this.sparks.filter(s => s.l > 0)
  }
  draw() {
    const { g, p } = this
    const lead = this.driving ? this.car.v * .3 : 0
    const tx = p.x + Math.cos(this.car.a) * lead, ty = p.y + Math.sin(this.car.a) * lead
    this.cam ??= { x: tx, y: ty }
    this.cam.x += (tx - this.cam.x) * .14; this.cam.y += (ty - this.cam.y) * .14
    const { zoom } = this, k = zoom * this.dpr, vw = this.w / zoom, vh = this.h / zoom, cam = this.cam
    const j = this.shake * 14, ox = (Math.random() - .5) * j, oy = (Math.random() - .5) * j
    const v = this.view = { x: cam.x - vw / 2, y: cam.y - vh / 2, w: vw, h: vh, cx: cam.x, cy: cam.y }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0d1636'; g.fillRect(0, 0, this.cv.width, this.cv.height)
    g.setTransform(k, 0, 0, k, (this.w / 2) * this.dpr - (cam.x + ox) * k, (this.h / 2) * this.dpr - (cam.y + oy) * k)
    const near = this.city.buckets(v.x - 60, v.y - 60, v.x + vw + 60, v.y + vh + 60)
    this.ground(near); this.marks()
    const actors = this.npcs.map(n => ({ ...n, a: Math.atan2(p.y - n.y, p.x - n.x) }))
    if (!(this.s.stage === 5 && this.driving)) actors.push({ ...this.her, c: '#ff5fb0', hair: '#5a2b1d', girl: true, name: 'Она', a: this.her.a ?? Math.PI / 2 })
    for (const n of actors) if (this.seen(n.x, n.y)) this.person(n)
    this.vehicle(this.car, this.driving)
    for (const c of this.traffic) if (c.px !== undefined && this.seen(c.px, c.py)) this.vehicle({ ...c, x: c.px, y: c.py }, true)
    if (!this.driving) this.person({ ...p, c: '#1f7dff', me: true })
    let lamps = 0
    for (const b of near) for (const [x, y] of b.lamps) if (lamps < 70 && this.seen(x, y, 110)) { lamps++; this.light(x, y, 105, '#5b86ff', .5); this.light(x, y, 18, '#dfe8ff', .9) }
    this.tall(cam)
    // Кольцо поверх крыш, чтобы герой не терялся за домами
    const r = this.driving ? 34 : 20
    g.strokeStyle = '#7fd0ff'; g.lineWidth = 3; g.globalAlpha = .75; g.beginPath(); g.arc(p.x, p.y - (this.driving ? 0 : 7), r, 0, TAU); g.stroke(); g.globalAlpha = 1
    this.sparks.forEach(s => { g.globalAlpha = Math.min(1, s.l); g.fillStyle = s.c; g.fillRect(s.x - 2.5, s.y - 2.5, 5, 5) })
    g.globalAlpha = 1
    this.labels(actors)
    // экранный слой
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    g.fillStyle = '#e8f1ff'
    const wrap = (n, m) => ((n % m) + m) % m
    for (const s of this.snow) {
      const x = wrap(s[0] * this.w + Math.sin(this.t * .7 + s[1] * 9) * 22 - cam.x * zoom * .6 * s[2], this.w), y = wrap(s[1] * this.h + this.t * 55 * s[2] - cam.y * zoom * .6 * s[2], this.h)
      g.globalAlpha = .25 + s[2] * .35; g.beginPath(); g.arc(x, y, s[2] * 1.7, 0, TAU); g.fill()
    }
    g.globalAlpha = 1
    this.arrow(cam)
  }
  ground(near) {
    const { g } = this, seen = new Set()
    for (const kind of [8, 2, 7, 1, 3, 5, 6, 4]) for (const b of near) for (const a of b.areas) if (a.kind === kind && !seen.has(a)) {
      seen.add(a); g.fillStyle = AREA[kind]; g.fill(a.path)
      if (kind === 4) { g.strokeStyle = '#a9d8ff'; g.lineWidth = 6; g.stroke(a.path) }
      if (kind === 6) { g.strokeStyle = '#ffffff30'; g.lineWidth = 3; g.stroke(a.path) }
    }
    g.lineCap = 'round'; g.lineJoin = 'round'
    const each = (from, to, fn) => { for (const b of near) for (const id in b.roads) { const r = b.roads[id]; if (r.kind >= from && r.kind <= to) fn(r) } }
    each(0, 0, r => { g.strokeStyle = '#a9d8ff'; g.lineWidth = r.w + 8; g.stroke(r.path) })
    each(0, 0, r => { g.strokeStyle = ROAD[0]; g.lineWidth = r.w; g.stroke(r.path) })
    each(9, 11, r => { g.strokeStyle = ROAD[r.kind]; g.lineWidth = r.w; g.stroke(r.path) })
    each(1, 8, r => { g.strokeStyle = r.kind < 5 ? '#6f8be6' : '#3d4d94'; g.lineWidth = r.w + 6; g.stroke(r.path) })
    each(5, 8, r => { g.strokeStyle = ROAD[r.kind]; g.lineWidth = r.w; g.stroke(r.path) })
    each(1, 4, r => { g.strokeStyle = ROAD[r.kind]; g.lineWidth = r.w; g.stroke(r.path) })
    g.lineCap = 'butt'; g.setLineDash([22, 20]); g.strokeStyle = '#90a4e8a0'; g.lineWidth = 2.5
    for (const b of near) if (b.center) g.stroke(b.center)
    g.setLineDash([])
    const T = this.TREE
    if (this.seen(T.x, T.y, 300)) for (let i = 1; i < 5; i++) { g.lineWidth = 3; g.strokeStyle = i % 2 ? '#2fb4ff55' : '#a45cff55'; g.beginPath(); g.arc(T.x, T.y, 46 + i * 30, 0, TAU); g.stroke() }
    if (this.s.stage < 5 && this.seen(this.HOME.cx, this.HOME.cy, 160)) {
      const h = this.HOME
      g.setLineDash([14, 10]); g.strokeStyle = '#ffd27a'; g.lineWidth = 4; g.strokeRect(h.x0, h.y0, h.x1 - h.x0, h.y1 - h.y0); g.setLineDash([])
      g.fillStyle = '#ffd27a'; g.font = `15px ${FONT}`; g.textAlign = 'center'; g.fillText('УЧАСТОК', h.cx, h.cy - 5); g.fillText('ПОД СЧАСТЬЕ', h.cx, h.cy + 15)
    }
  }
  marks() {
    const { g, t } = this, pulse = Math.sin(t * 4) * 4
    for (const m of this.meta.metro) if (this.seen(m.x, m.y)) {
      this.light(m.x, m.y, 70, '#ff4f7b', .8); g.fillStyle = '#e0243f'; g.beginPath(); g.roundRect(m.x - 17, m.y - 17, 34, 34, 8); g.fill()
      g.fillStyle = '#fff'; g.font = `24px ${FONT}`; g.textAlign = 'center'; g.fillText('M', m.x, m.y + 9)
    }
    this.mem.forEach(({ x, y }, i) => {
      if (this.s.memories.includes(i) || !this.seen(x, y)) return
      this.light(x, y, 56 + pulse * 2, '#7fd4ff'); g.save(); g.translate(x, y + pulse * .5); g.rotate(-.12 + Math.sin(t * 2) * .08)
      g.fillStyle = '#fff'; g.fillRect(-14, -17, 28, 34); g.fillStyle = '#2f5fd0'; g.fillRect(-11, -14, 22, 21); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(4, -7, 4, 0, TAU); g.fill(); g.restore()
    })
    for (const q of this.collect[this.s.stage] || []) if (!this.s.items.includes(q.id) && this.seen(q.x, q.y)) {
      this.light(q.x, q.y, 74, '#ffc93d'); g.save(); g.translate(q.x, q.y + pulse * .6); this.icon(q.icon); g.restore()
    }
    for (const o of this.goals()) if (this.seen(o.x, o.y, 160)) {
      g.strokeStyle = '#ffd23d'; g.lineWidth = 4; g.globalAlpha = .8; g.beginPath(); g.arc(o.x, o.y, (o === this.TREE ? 120 : 32) + pulse, 0, TAU); g.stroke(); g.globalAlpha = 1
    }
    for (const s of this.secrets) if (this.seen(s.x, s.y, 120)) { g.save(); g.translate(s.x, s.y); this.secretArt(s.id); g.restore() }
  }
  tall(cam) {
    const v = this.view, list = [], seen = new Set()
    for (const b of this.city.buckets(v.x - 260, v.y - 260, v.x + v.w + 260, v.y + v.h + 260)) {
      for (const o of b.bld) if (!seen.has(o)) { seen.add(o); if (o.x0 < v.x + v.w + 20 && o.x1 > v.x - 20 && o.y0 < v.y + v.h + 20 && o.y1 > v.y - 20) list.push([Math.hypot(o.cx - cam.x, o.cy - cam.y), o, 0]) }
      for (const t of b.trees) if (this.seen(t.x, t.y, 50)) list.push([dist(t, cam), t, 1])
    }
    if (this.s.stage >= 5) list.push([Math.hypot(this.HOME.cx - cam.x, this.HOME.cy - cam.y), this.HOME, 0])
    if (this.seen(this.TREE.x, this.TREE.y, 200)) list.push([dist(this.TREE, cam), this.TREE, 2])
    list.sort((a, b) => b[0] - a[0])
    for (const [, o, k] of list) k === 0 ? this.building(o) : this.fir(o, k === 1 ? 1 : 3.2)
  }
  building(b) {
    const { g, view: v } = this, k = 1 + b.z, p = b.p, n = p.length
    const X = x => v.cx + (x - v.cx) * k, Y = y => v.cy + (y - v.cy) * k
    // Стены, повёрнутые к камере
    for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
      const ax = p[j], ay = p[j + 1], bx = p[i], by = p[i + 1], nx = (by - ay) * b.turn, ny = (ax - bx) * b.turn
      if (nx * (v.cx - ax) + ny * (v.cy - ay) <= 0) continue
      const L = Math.hypot(nx, ny) || 1, cx = X(ax), cy = Y(ay), dx = X(bx), dy = Y(by)
      g.fillStyle = ny / L > .5 ? '#141d4c' : ny / L < -.5 ? '#0b1234' : '#0f1740'
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(dx, dy); g.lineTo(cx, cy); g.fill()
      if (b.f < 2 || L < 24) continue
      const cols = Math.min(24, Math.max(1, Math.round(L / 26))), rows = Math.min(9, Math.max(1, Math.round(b.f * .7)))
      const at = (u, w) => { const x = ax + (bx - ax) * u, y = ay + (by - ay) * u; return [x + (X(x) - x) * w, y + (Y(y) - y) * w] }
      for (const [tone, color] of [[0, '#ffd98a'], [1, '#6fb7ff']]) {
        g.fillStyle = color; g.beginPath()
        for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
          const q = (c * 7 + r * 13 + i * 5 + b.h) % 9
          if (tone ? q !== 1 && q !== 4 : q !== 2 && q !== 6) continue
          const u = (c + .25) / cols, u2 = (c + .75) / cols, w = (r + .2) / rows, w2 = (r + .72) / rows
          g.moveTo(...at(u, w)); g.lineTo(...at(u2, w)); g.lineTo(...at(u2, w2)); g.lineTo(...at(u, w2))
        }
        g.fill()
      }
    }
    g.fillStyle = b.c; g.beginPath()
    for (let i = 0; i < n; i += 2) g.lineTo(X(p[i]), Y(p[i + 1]))
    g.closePath(); g.fill()
    const sign = b.name && (b.area > 900 * U * U || b === this.HOME)
    g.strokeStyle = b.shot ? '#2fb4ff' : sign ? b.neon : b.f > 2 ? '#6d7fe0' : '#4d62b5'; g.lineWidth = b.shot || sign ? 4 : 2; g.stroke()
    const x = X(b.cx), y = Y(b.cy)
    if (b.art === 'dome') {
      for (let i = 0; i < 9; i++) { const f = i / 9, q = k + f * .16, r = 45 * U * Math.cos(f * 1.35); g.fillStyle = ['#0e6f86', '#12819a', '#1794ad', '#1ea7bf', '#28b9cf', '#38c9dc', '#54d7e6', '#7ce4ef', '#b5f3f8'][i]; g.beginPath(); g.arc(v.cx + (b.cx - v.cx) * q, v.cy + (b.cy - v.cy) * q, r, 0, TAU); g.fill() }
      g.lineWidth = 2; g.strokeStyle = '#ffffff40'
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, q = k + .14; g.beginPath(); g.moveTo(X(b.cx) + Math.cos(a) * 45 * U, Y(b.cy) + Math.sin(a) * 45 * U); g.lineTo(v.cx + (b.cx - v.cx) * q + Math.cos(a) * 60, v.cy + (b.cy - v.cy) * q + Math.sin(a) * 60); g.stroke() }
    }
    if (b.shot) this.screen(b, X(b.shot.x), Y(b.shot.y), b.shot.s * k)
    else if (sign && b.art !== 'dome') {
      const w = (b.x1 - b.x0) * k, size = Math.max(11, Math.min(46, w / b.name.length * 1.5))
      this.light(x, y, Math.min(260, w * .7), b.neon, .5); g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#070b24'; g.lineJoin = 'round'
      g.strokeText(b.name, x, y + size * .35); g.fillStyle = '#fff'; g.fillText(b.name, x, y + size * .35)
    }
    if (b.art === 'tower') {
      for (let i = 0; i < 26; i++) {
        const f = i / 25, q = k + f * 1.15, r = f < .05 ? 60 : f > .38 && f < .52 ? 34 : 20 * (1 - f) + 3
        g.fillStyle = f > .38 && f < .52 ? '#8fd0ff' : i % 2 ? '#ff4f7b' : '#eef4ff'; g.beginPath(); g.arc(v.cx + (b.cx - v.cx) * q, v.cy + (b.cy - v.cy) * q, r, 0, TAU); g.fill()
      }
      if (Math.sin(this.t * 4) > 0) this.light(v.cx + (b.cx - v.cx) * (k + 1.15), v.cy + (b.cy - v.cy) * (k + 1.15), 90, '#ff3355', 1)
    }
  }
  // Экран с фото на крыше
  screen(b, x, y, s) {
    const { g } = this, h = s * .72, x0 = x - s / 2, y0 = y - h / 2, pic = this.photos[b.photo % Math.max(1, this.photos.length)]
    this.light(x, y, s, '#2f7bff', .6)
    g.fillStyle = '#05081a'; g.fillRect(x0 - 5, y0 - 5, s + 10, h + 10)
    if (pic) { cover(g, pic, x0, y0, s, h); g.fillStyle = '#04061222'; for (let q = y0; q < y0 + h; q += 5) g.fillRect(x0, q, s, 1.5) }
    else {
      g.fillStyle = ['#17306f', '#3a1f74', '#0f4a66'][b.photo % 3]; g.fillRect(x0, y0, s, h)
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `${s / 5.6}px ${FONT}`
      const t = [['С НОВЫМ', 'ГОДОМ'], ['ТИМУР'], ['2027']][b.photo % 3]
      t.forEach((l, i) => g.fillText(l, x, y + s / 16 + (i - (t.length - 1) / 2) * s / 5))
    }
    g.strokeStyle = '#2fb4ff'; g.lineWidth = 4; g.strokeRect(x0 - 5, y0 - 5, s + 10, h + 10)
  }
  labels(actors) {
    for (const n of actors) if (dist(n, this.p) < 170) this.tag(n.name, n.x, n.y - 28, n.girl ? '#ff9ed2' : '#cfe0ff')
    for (const m of this.meta.metro) if (this.seen(m.x, m.y)) this.tag(m.n, m.x, m.y - 26, '#ffc2cf')
    for (const q of this.collect[this.s.stage] || []) if (q.name && !this.s.items.includes(q.id) && this.seen(q.x, q.y)) this.tag(q.name, q.x, q.y + 38, '#ffd27a')
    for (const c of this.traffic) if (c.beep > this.t) this.tag('БИП!', c.px, c.py - 28, '#ffd93d')
  }
  arrow(cam) {
    const list = this.goals()
    if (!list.length) return
    const o = list.reduce((a, b) => (dist(a, this.p) < dist(b, this.p) ? a : b)), { g } = this
    const x = (o.x - cam.x) * this.zoom + this.w / 2, y = (o.y - cam.y) * this.zoom + this.h / 2, m = 46
    if (x > m && x < this.w - m && y > m && y < this.h - m) return
    const cx = this.w / 2, cy = this.h / 2, a = Math.atan2(y - cy, x - cx)
    const k = Math.min((cx - m) / Math.abs(Math.cos(a) || 1e-6), Math.max(60, cy - 130) / Math.abs(Math.sin(a) || 1e-6))
    g.save(); g.translate(cx + Math.cos(a) * k, cy + Math.sin(a) * k)
    g.fillStyle = '#ffd23d'; g.strokeStyle = '#04050d'; g.lineWidth = 3
    g.save(); g.rotate(a); g.beginPath(); g.moveTo(20, 0); g.lineTo(-10, -14); g.lineTo(-4, 0); g.lineTo(-10, 14); g.closePath(); g.stroke(); g.fill(); g.restore()
    const d = dist(o, this.p) / U, t = d < 1000 ? `${Math.round(d / 10) * 10} м` : `${(d / 1000).toFixed(1).replace('.', ',')} км`
    g.font = `14px ${FONT}`; g.textAlign = 'center'; g.strokeText(t, 0, 33); g.fillText(t, 0, 33)
    g.restore()
  }
  // Мини-карта: кусок обзорной карты вокруг игрока
  map(cv, img) {
    const g = cv.getContext('2d'), { width: w, height: h } = cv, span = 2600 * U, k = w / span, s = img.width / this.meta.W
    const x0 = this.p.x - span / 2, y0 = this.p.y - h / k / 2
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#050817'; g.fillRect(0, 0, w, h)
    g.drawImage(img, x0 * s, y0 * s, span * s, (h / k) * s, 0, 0, w, h)
    const dot = (o, r, c) => { const x = Math.max(r, Math.min(w - r, (o.x - x0) * k)), y = Math.max(r, Math.min(h - r, (o.y - y0) * k)); g.fillStyle = '#04050d'; g.beginPath(); g.arc(x, y, r + 2, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
    if (!this.driving) dot(this.car, 5, '#1f9dff')
    for (const o of this.goals()) dot(o, 8, '#ffd23d')
    dot(this.p, 8, '#fff')
  }
}
