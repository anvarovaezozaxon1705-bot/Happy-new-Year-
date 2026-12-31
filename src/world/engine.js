import { sfx } from '../audio.js'
import { cover } from '../gift.js'
import { W, H, ROADS, BUILDINGS, HOME, FENCE, POND, TREE, TREES, BENCHES, LAMPS, MEMORIES, placeAt } from './map.js'
import { COLLECT, HER, LOT, NPCS, SECRETS } from './quests.js'

const TAU = Math.PI * 2
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
const FONT = '"Russo One", sans-serif'

const glowCache = {}
function glow(color) {
  if (glowCache[color]) return glowCache[color]
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  r.addColorStop(0, color); r.addColorStop(1, 'transparent')
  g.fillStyle = r; g.globalAlpha = 0.55; g.fillRect(0, 0, 128, 128)
  return (glowCache[color] = c)
}

const KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }

export class Game {
  // save — прогресс мира; on — { save, hud, dialog, memory, finale }
  constructor(canvas, { save, face, photos, on }) {
    this.cv = canvas; this.g = canvas.getContext('2d')
    this.s = structuredClone(save); this.face = face; this.photos = photos; this.on = on
    this.p = { x: 1400, y: 1310, a: Math.PI / 2, walk: 0, vx: 0, vy: 0, ...(save.pos || {}) }
    this.her = this.s.stage === 5 ? { x: this.p.x + 40, y: this.p.y } : this.s.stage === 6 ? { x: 1480, y: 1210 } : { ...HER }
    this.car = { x: 740, y: 1250, a: -Math.PI / 2, v: 0, c: '#1f9dff' }
    this.driving = false; this.paused = false; this.keys = new Set(); this.stick = { x: 0, y: 0 }
    this.t = 0; this.talk = {}; this.near = null; this.hudKey = ''; this.sparks = []; this.shake = 0
    this.traffic = []
    const loops = [{ x0: 905, y0: 705, x1: 1895, y1: 1495, dir: -1 }, { x0: 975, y0: 775, x1: 1825, y1: 1425, dir: 1 }]
    loops.forEach((l, k) => [0, .36, .7].forEach((o, i) =>
      this.traffic.push({ l, d: o * 2 * (l.x1 - l.x0 + l.y1 - l.y0), v: 0, honk: 0, c: ['#ff4f7b', '#ffd35c', '#8c6bff', '#3fe0d0', '#f2f5ff', '#ff8a3d'][k * 3 + i] })))
    this.traffic.forEach(c => this.place(c))
    this.snow = Array.from({ length: 90 }, () => [Math.random(), Math.random(), .4 + Math.random()])
    this.unstick(this.p, 14)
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
    let last = performance.now()
    const loop = now => {
      this.raf = requestAnimationFrame(loop)
      const dt = Math.min(.04, (now - last) / 1000); last = now
      this.t += dt
      if (!this.paused) this.update(dt)
      this.draw()
    }
    this.raf = requestAnimationFrame(loop)
    this.hud()
  }
  destroy() {
    cancelAnimationFrame(this.raf); this.ro.disconnect()
    removeEventListener('keydown', this.kd); removeEventListener('keyup', this.ku); removeEventListener('blur', this.blur)
    this.store()
  }
  resize() {
    const r = this.cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1)
    this.w = r.width || 1; this.h = r.height || 1
    this.cv.width = this.w * d; this.cv.height = this.h * d
    this.zoom = Math.max(.82, Math.min(1.35, Math.max(this.w, this.h) / 1000)); this.dpr = d
  }
  pause(v) { this.paused = v; if (v) this.blur() }
  store() { this.on.save({ ...this.s, pos: { x: Math.round(this.p.x), y: Math.round(this.p.y) } }) }

  // ---------- логика ----------
  solids() { return this.s.stage >= 5 ? [...BUILDINGS, HOME, ...FENCE] : [...BUILDINGS, ...FENCE] }
  collide(o, r, skipCar) {
    let hit = false
    for (const b of this.solids()) {
      const nx = Math.max(b.x, Math.min(o.x, b.x + b.w)), ny = Math.max(b.y, Math.min(o.y, b.y + b.h))
      let dx = o.x - nx, dy = o.y - ny
      const d = Math.hypot(dx, dy)
      if (d >= r) continue
      hit = true
      if (d > .001) { o.x = nx + dx / d * r; o.y = ny + dy / d * r; continue }
      const gaps = [[o.x - b.x, -1, 0], [b.x + b.w - o.x, 1, 0], [o.y - b.y, 0, -1], [b.y + b.h - o.y, 0, 1]].sort((a, c) => a[0] - c[0])[0]
      o.x += gaps[1] * (gaps[0] + r); o.y += gaps[2] * (gaps[0] + r)
    }
    const round = [TREE, ...TREES, ...this.traffic.map(c => ({ x: c.x, y: c.y, r: 26 }))]
    if (!skipCar) round.push({ x: this.car.x, y: this.car.y, r: 24 })
    for (const c of round) {
      const d = dist(o, c), m = r + c.r
      if (d < m) { hit = true; const k = d || 1; o.x = c.x + (d ? (o.x - c.x) / k : 1) * m; o.y = c.y + (o.y - c.y) / k * m }
    }
    const cx = Math.max(40, Math.min(W - 40, o.x)), cy = Math.max(40, Math.min(H - 40, o.y))
    if (cx !== o.x || cy !== o.y) { hit = true; o.x = cx; o.y = cy }
    return hit
  }
  unstick(o, r) { for (let i = 0; i < 6; i++) if (!this.collide(o, r)) break }
  place(c) {
    const { l } = c, w = l.x1 - l.x0, h = l.y1 - l.y0, P = 2 * (w + h)
    let d = ((c.d % P) + P) % P
    const flip = l.dir < 0 ? Math.PI : 0
    let to
    if (d < w) { c.x = l.x0 + d; c.y = l.y0; to = 0 }
    else if ((d -= w) < h) { c.x = l.x1; c.y = l.y0 + d; to = Math.PI / 2 }
    else if ((d -= h) < w) { c.x = l.x1 - d; c.y = l.y1; to = Math.PI }
    else { d -= w; c.x = l.x0; c.y = l.y1 - d; to = -Math.PI / 2 }
    to += flip
    c.a = c.a === undefined ? to : c.a + turn(c.a, to) * .16
    c.dir = to
  }
  update(dt) {
    let ix = this.stick.x, iy = this.stick.y
    for (const k of this.keys) { ix += KEYS[k][0]; iy += KEYS[k][1] }
    const m = Math.hypot(ix, iy)
    if (m > 1) { ix /= m; iy /= m }
    const mag = Math.min(1, m), p = this.p
    if (this.driving) {
      const c = this.car
      if (mag > .15) {
        const diff = turn(c.a, Math.atan2(iy, ix))
        c.a += Math.max(-3.4 * dt, Math.min(3.4 * dt, diff)) * Math.min(1, .35 + c.v / 160)
        const aim = 430 * mag * (Math.abs(diff) > 1.6 ? .35 : 1)
        c.v += (aim - c.v) * Math.min(1, dt * 1.7)
      } else c.v *= Math.exp(-dt * 2.2)
      c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt
      if (this.collide(c, 26, true)) { if (c.v > 130) { sfx('bump'); this.shake = .25 } c.v *= .55 }
      p.x = c.x; p.y = c.y
    } else {
      const ice = ((p.x - POND.x) / POND.rx) ** 2 + ((p.y - POND.y) / POND.ry) ** 2 < 1
      const grip = Math.min(1, dt * (ice ? 1.3 : 14)), sp = 205
      p.vx += (ix * sp - p.vx) * grip; p.vy += (iy * sp - p.vy) * grip
      p.x += p.vx * dt; p.y += p.vy * dt
      if (mag > .1) {
        p.a += turn(p.a, Math.atan2(iy, ix)) * Math.min(1, dt * 14)
        const was = Math.sin(p.walk) > 0
        p.walk += dt * 11 * mag
        if (Math.sin(p.walk) > 0 !== was) sfx('step')
      }
      this.collide(p, 14)
    }
    for (const c of this.traffic) {
      const ahead = { x: c.x + Math.cos(c.dir) * 62, y: c.y + Math.sin(c.dir) * 62 }
      const things = [p, this.car, ...this.traffic.filter(o => o !== c)]
      const stop = things.some(o => dist(ahead, o) < 48)
      c.v += ((stop ? 0 : 120) - c.v) * Math.min(1, dt * (stop ? 9 : 2))
      if (stop && dist(ahead, p) < 48 && this.t > c.honk) { sfx('horn'); c.honk = this.t + 3.5; c.beep = this.t + .9 }
      c.d += c.v * dt * c.l.dir
      this.place(c)
    }
    if (this.s.stage === 5) {
      const h = this.her, d = dist(h, p)
      if (d > 700) { h.x = p.x - 50; h.y = p.y }
      if (d > 52) { const v = Math.min(420, 90 + (d - 52) * 4) * dt; h.x += (p.x - h.x) / d * v; h.y += (p.y - h.y) / d * v; h.a = Math.atan2(p.y - h.y, p.x - h.x); h.walk = (h.walk || 0) + dt * 11 }
      if (!this.driving) this.collide(h, 12)
      // Упёрлась в стену — через секунду догоняет по другой улице.
      const now = dist(h, p)
      this.lost = d > 90 && now > d - 40 * dt ? (this.lost || 0) + dt : 0
      if (this.lost > 1) { this.lost = 0; h.x = p.x - Math.cos(p.a) * 60; h.y = p.y - Math.sin(p.a) * 60; this.collide(h, 12) }
      if (dist(p, TREE) < 130 && !this.driving) this.finale()
    }
    MEMORIES.forEach(([x, y], i) => {
      if (!this.s.memories.includes(i) && Math.hypot(p.x - x, p.y - y) < 40) {
        this.s.memories = [...this.s.memories, i]; sfx('secret'); this.store(); this.on.memory(i)
      }
    })
    this.near = this.findNear()
    this.shake = Math.max(0, this.shake - dt)
    if (this.show) this.fireworks(dt)
    if ((this.saveAt ?? 0) < this.t) { this.saveAt = this.t + 4; this.store() }
    this.hud()
  }

  goals() {
    const { stage, items } = this.s
    if (stage === 0) return [{ x: 1400, y: 1230 }]
    if (stage === 1) return [HER]
    if (stage === 5) return [TREE]
    const left = (COLLECT[stage] || []).filter(q => !items.includes(q.id))
    if (left.length) return left
    return stage === 2 ? [HER] : stage === 4 ? [LOT] : []
  }
  hint() {
    const { stage } = this.s, set = COLLECT[stage], n = set?.filter(q => this.s.items.includes(q.id)).length, full = set && n === set.length
    return [
      'Поговори с Дедом Морозом у ёлки',
      'Она ждёт в парке у замёрзшего пруда',
      full ? 'Отнеси подарки ей в парк' : `Цветы, кофе и игрушка: ${n} из 3`,
      `Закрой побочные линии: ${n} из 3`,
      full ? 'Отнеси всё на участок под счастье' : `Собери основу отношений: ${n} из 4`,
      'Прогуляйтесь вместе к ёлке на площади',
      'Миссия пройдена. Город твой: ищи секреты',
    ][stage]
  }
  findNear() {
    if (this.driving) return this.car.v < 160 ? { label: 'Выйти', do: () => this.exitCar() } : null
    const { stage, items } = this.s, list = [], p = this.p
    const add = (o, label, fn, r = 62) => { const d = dist(p, o); if (d < r) list.push({ d, x: o.x, y: o.y, label, do: fn }) }
    for (const n of NPCS) add(n, 'Поговорить', () => this.chat(n))
    if (stage !== 5) add(this.her, 'Поговорить', () => this.chatHer())
    for (const q of COLLECT[stage] || []) if (!items.includes(q.id)) add(q, q.label, () => this.collect(q))
    if (stage === 4 && COLLECT[4].every(q => items.includes(q.id))) add(LOT, 'Построить', () => this.build(), 90)
    for (const s of SECRETS) add(s, s.label, () => this.secret(s))
    add(this.car, 'Сесть в машину', () => { this.driving = true; sfx('car') }, 58)
    return list.sort((a, b) => a.d - b.d)[0] || null
  }
  act() { this.near?.do() }
  exitCar() {
    this.driving = false; const c = this.car; c.v = 0
    this.p.x = c.x - Math.sin(c.a) * 46; this.p.y = c.y + Math.cos(c.a) * 46; this.p.vx = this.p.vy = 0
    this.unstick(this.p, 14)
    if (this.s.stage === 5) { this.her.x = this.p.x + 20; this.her.y = this.p.y + 20 }
  }
  setStage(n) { this.s.stage = n; sfx('win'); this.store(); this.hud() }
  chat(n) {
    if (n.id === 'santa' && this.s.stage === 0)
      return this.on.dialog(n.name, ['Тимур! Наконец-то. Город обновился до версии 2026, а твоя личная жизнь всё ещё в бета-тесте.', 'Держи главную миссию: PERSONAL LIFE UPDATE. Пять заданий, одна награда.', 'Начни с парка. Там у пруда стоит Она. И умоляю, не начни с философии.'], () => this.setStage(1))
    const i = this.talk[n.id] || 0
    this.talk[n.id] = (i + 1) % n.lines.length
    this.on.dialog(n.name, n.lines[i])
  }
  chatHer() {
    const { stage, items } = this.s, her = 'Она'
    if (stage === 0) return this.on.dialog(her, ['Привет! Кажется, сначала с тобой хотел поговорить Дед Мороз. Он у ёлки.'])
    if (stage === 1) return this.on.dialog(her, ['Привет. Ты уже пять минут стоишь и что-то обдумываешь.', 'Давай без предисловий. Цветы, кофе и что-нибудь плюшевое — и я поверю, что ты умеешь завершать квесты.'], () => this.setStage(2))
    if (stage === 2 && COLLECT[2].every(q => items.includes(q.id))) return this.on.dialog(her, ['Цветы, кофе и… медведь? С сорок седьмой попытки? Это самое романтичное, что я слышала.', 'Только у тебя на карте ещё три жёлтых сердечка. Разберись с ними, пожалуйста. По-хорошему.'], () => this.setStage(3))
    this.on.dialog(her, [{ 2: 'Цветы на Цветочной улице, кофе в кафе «Пауза», игрушка у игрового клуба. Я записала, чтобы ты не отложил.', 3: 'Сначала закрой параллельные линии. Я подожду, у меня кофе.', 4: 'Доверие, юмор, забота, время. Потом на участок, он южнее площади.' }[stage] ?? 'Хороший у нас город. И линия одна.'])
  }
  collect(q) {
    const done = () => {
      this.s.items = [...this.s.items, q.id]; sfx('pickup')
      if (this.s.stage === 3 && COLLECT[3].every(x => this.s.items.includes(x.id))) {
        this.setStage(4)
        this.on.dialog('Система', ['Параллельные сюжетные линии остановлены. Процессору сразу стало легче.', 'Следующее задание: построить крепкие отношения. Материалы уже на карте.'])
      }
      this.store(); this.hud()
    }
    q.say ? this.on.dialog(q.who, q.say, done) : done()
  }
  build() {
    this.setStage(5); this.shake = .4
    this.her = { x: LOT.x + 50, y: LOT.y + 20, a: 0 }
    this.unstick(this.p, 14)
    this.on.dialog('Она', ['Доверие, юмор, забота и время. Смотри-ка, стоит. И даже не по инструкции.', 'Пойдём к ёлке? Просто пройдёмся. Вместе.'])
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
    const h = { stage: this.s.stage, hint: this.hint(), place: placeAt(this.p.x, this.p.y), memories: this.s.memories.length, secrets: this.s.secrets.length, act: this.near?.label || '', driving: this.driving }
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
  light(x, y, r, color, a = 1) {
    const g = this.g
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = a
    g.drawImage(glow(color), x - r, y - r, r * 2, r * 2)
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  }
  seen(x, y, m = 80) { const v = this.view; return x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m }
  draw() {
    const { g, p, zoom } = this, k = zoom * this.dpr, vw = this.w / zoom, vh = this.h / zoom
    const lead = this.driving ? this.car.v * .22 : 0
    const tx = p.x + Math.cos(this.car.a) * lead, ty = p.y + Math.sin(this.car.a) * lead
    this.cam ??= { x: tx, y: ty }
    this.cam.x += (tx - this.cam.x) * .14; this.cam.y += (ty - this.cam.y) * .14
    const cam = {
      x: vw > W ? W / 2 : Math.max(vw / 2, Math.min(W - vw / 2, this.cam.x)),
      y: vh > H ? H / 2 : Math.max(vh / 2, Math.min(H - vh / 2, this.cam.y)),
    }
    const j = this.shake * 14, ox = (Math.random() - .5) * j, oy = (Math.random() - .5) * j
    this.view = { x: cam.x - vw / 2, y: cam.y - vh / 2, w: vw, h: vh, cx: cam.x, cy: cam.y }
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#04050d'; g.fillRect(0, 0, this.cv.width, this.cv.height)
    g.setTransform(k, 0, 0, k, (this.w / 2) * this.dpr - (cam.x + ox) * k, (this.h / 2) * this.dpr - (cam.y + oy) * k)
    this.ground()
    this.marks()
    const actors = [...NPCS.map(n => ({ ...n, a: Math.atan2(p.y - n.y, p.x - n.x), far: dist(n, p) > 180 }))]
    if (!(this.s.stage === 5 && this.driving)) actors.push({ ...this.her, c: '#ff5fb0', hair: '#5a2b1d', girl: true, name: 'Она', a: this.her.a ?? Math.PI / 2 })
    for (const n of actors) if (this.seen(n.x, n.y)) this.person(n)
    this.vehicle(this.car, this.driving)
    for (const c of this.traffic) if (this.seen(c.x, c.y)) this.vehicle(c, true)
    if (!this.driving) this.person({ ...p, c: '#1f7dff', me: true })
    for (const [x, y] of LAMPS) if (this.seen(x, y, 170)) {
      g.fillStyle = '#33406f'; g.fillRect(x - 3, y - 3, 6, 6); this.light(x, y, 150, '#5b86ff', .55); this.light(x, y, 26, '#dfe8ff', .9)
    }
    const tall = [...TREES.filter(t => this.seen(t.x, t.y)).map(t => ({ d: dist(t, cam), f: () => this.fir(t, 1) })), { d: dist(TREE, cam), f: () => this.fir(TREE, 3.2) }]
    for (const b of this.s.stage >= 5 ? [...BUILDINGS, HOME] : BUILDINGS)
      if (b.x < this.view.x + vw + 160 && b.x + b.w > this.view.x - 160 && b.y < this.view.y + vh + 160 && b.y + b.h > this.view.y - 160)
        tall.push({ d: Math.hypot(b.x + b.w / 2 - cam.x, b.y + b.h / 2 - cam.y), f: () => this.building(b) })
    tall.sort((a, b) => b.d - a.d).forEach(t => t.f())
    this.sparks.forEach(s => { g.globalAlpha = Math.min(1, s.l); g.fillStyle = s.c; g.fillRect(s.x - 2.5, s.y - 2.5, 5, 5) })
    g.globalAlpha = 1
    this.labels(actors)
    // экранный слой
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    g.fillStyle = '#e8f1ff'
    for (const s of this.snow) {
      const x = (((s[0] * this.w + Math.sin(this.t * .7 + s[1] * 9) * 22 - cam.x * zoom * .6 * s[2]) % this.w) + this.w) % this.w
      const y = (((s[1] * this.h + this.t * 55 * s[2] - cam.y * zoom * .6 * s[2]) % this.h) + this.h) % this.h
      g.globalAlpha = .25 + s[2] * .35; g.beginPath(); g.arc(x, y, s[2] * 1.7, 0, TAU); g.fill()
    }
    g.globalAlpha = 1
    this.arrow(cam)
  }
  ground() {
    const { g } = this
    const V = ROADS.size
    g.fillStyle = '#0c1533'; g.fillRect(20, 20, W - 40, H - 40)
    g.fillStyle = '#0a0d1c'
    for (const x of ROADS.v) g.fillRect(x, 20, V, H - 40)
    for (const y of ROADS.h) g.fillRect(20, y, W - 40, V)
    // бордюры
    g.strokeStyle = '#2b3b74'; g.lineWidth = 3
    const xs = [20, ROADS.v[0], ROADS.v[0] + V, ROADS.v[1], ROADS.v[1] + V, W - 20], ys = [20, ROADS.h[0], ROADS.h[0] + V, ROADS.h[1], ROADS.h[1] + V, H - 20]
    const tint = ['#101a3d', '#0f1838', '#d7e4ff14', '#101a3b', '#151f49', '#121a3e', '#181a3c', '#101a3a', '#0b1a26']
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
      const x = xs[c * 2], y = ys[r * 2], w = xs[c * 2 + 1] - x, h = ys[r * 2 + 1] - y
      g.fillStyle = tint[r * 3 + c]; g.beginPath(); g.roundRect(x, y, w, h, 22); g.fill(); g.stroke()
    }
    g.strokeStyle = '#6f83c955'; g.lineWidth = 4; g.setLineDash([34, 30]); g.beginPath()
    for (const x of ROADS.v) { g.moveTo(x + 80, 20); g.lineTo(x + 80, H - 20) }
    for (const y of ROADS.h) { g.moveTo(20, y + 80); g.lineTo(W - 20, y + 80) }
    g.stroke(); g.setLineDash([])
    g.fillStyle = '#0a0d1c'
    for (const x of ROADS.v) for (const y of ROADS.h) g.fillRect(x, y, V, V)
    g.fillStyle = '#aebcf03d'
    for (const x of ROADS.v) for (const y of ROADS.h) for (let i = 0; i < 6; i++) {
      g.fillRect(x + 14 + i * 24, y - 34, 12, 26); g.fillRect(x + 14 + i * 24, y + V + 8, 12, 26)
      g.fillRect(x - 34, y + 14 + i * 24, 26, 12); g.fillRect(x + V + 8, y + 14 + i * 24, 26, 12)
    }
    // площадь
    if (this.seen(TREE.x, TREE.y, 420)) {
      g.lineWidth = 3
      for (let i = 1; i < 5; i++) { g.strokeStyle = i % 2 ? '#2fb4ff40' : '#a45cff40'; g.beginPath(); g.arc(TREE.x, TREE.y, 46 + i * 34, 0, TAU); g.stroke() }
      g.fillStyle = '#ffffff24'; g.font = `44px ${FONT}`; g.textAlign = 'center'; g.fillText('2 0 2 7', TREE.x, 1350)
    }
    // парк
    if (this.seen(POND.x, POND.y, 520)) {
      g.strokeStyle = '#2a3a6e'; g.lineWidth = 26; g.beginPath(); g.moveTo(1950, 640); g.quadraticCurveTo(2120, 520, 2330, 520); g.quadraticCurveTo(2620, 520, 2690, 640); g.stroke()
      g.fillStyle = '#9fd2ff'; g.beginPath(); g.ellipse(POND.x, POND.y, POND.rx + 9, POND.ry + 9, 0, 0, TAU); g.fill()
      g.fillStyle = '#3a78bd'; g.beginPath(); g.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, TAU); g.fill()
      g.strokeStyle = '#c9e6ff66'; g.lineWidth = 2; g.beginPath()
      for (const [a, b, c, d] of [[-90, -10, -20, 22], [20, -50, 80, -14], [-30, 48, 60, 36], [-70, -40, -34, -56]]) { g.moveTo(POND.x + a, POND.y + b); g.lineTo(POND.x + c, POND.y + d) }
      g.stroke()
    }
    // секретная зона
    if (this.seen(2320, 1810, 460)) {
      g.strokeStyle = '#1fe0a03a'; g.lineWidth = 2; g.beginPath()
      for (let i = 0; i <= 12; i++) { g.moveTo(2014 + i * 51, 1614); g.lineTo(2014 + i * 51, 2026) }
      for (let i = 0; i <= 8; i++) { g.moveTo(2014, 1614 + i * 51.5); g.lineTo(2626, 1614 + i * 51.5) }
      g.stroke()
      for (const f of FENCE) { g.fillStyle = '#3b4a86'; g.fillRect(f.x, f.y, f.w, f.h); g.fillStyle = '#ffb02e'; for (let o = 8; o < Math.max(f.w, f.h) - 14; o += 44) f.w > f.h ? g.fillRect(f.x + o, f.y + 4, 18, 6) : g.fillRect(f.x + 4, f.y + o, 6, 18) }
      g.fillStyle = '#ffb02e'; g.font = `20px ${FONT}`; g.textAlign = 'center'; g.fillText('НЕ ВХОДИТЬ (вход с юга)', 2320, 1590)
      g.save(); g.translate(2480, 1720)
      this.light(0, 0, 130, '#1fe0a0', .7); g.fillStyle = '#7f8fd0'; g.beginPath(); g.ellipse(0, 0, 62, 62, 0, 0, TAU); g.fill()
      g.fillStyle = '#4b5aa0'; g.beginPath(); g.arc(0, 0, 44, 0, TAU); g.fill(); g.fillStyle = '#8ff5d2'; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill()
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + this.t; g.fillStyle = i % 2 ? '#fff' : '#ff7ad1'; g.beginPath(); g.arc(Math.cos(a) * 53, Math.sin(a) * 53, 4, 0, TAU); g.fill() }
      g.restore()
    }
    // участок
    if (this.s.stage < 5 && this.seen(1400, 1720, 200)) {
      g.setLineDash([14, 10]); g.strokeStyle = '#ffd27a'; g.lineWidth = 4; g.strokeRect(HOME.x, HOME.y, HOME.w, HOME.h); g.setLineDash([])
      g.fillStyle = '#ffd27a'; g.font = `17px ${FONT}`; g.textAlign = 'center'; g.fillText('УЧАСТОК', 1400, 1712); g.fillText('ПОД СЧАСТЬЕ', 1400, 1736)
    }
    // столики кафе
    if (this.seen(330, 1940, 260)) for (const [x, y] of [[190, 1950], [300, 1960], [410, 1930]]) {
      g.fillStyle = '#20285a'; for (const a of [0, 2.1, 4.2]) { g.beginPath(); g.arc(x + Math.cos(a) * 28, y + Math.sin(a) * 28, 9, 0, TAU); g.fill() }
      g.fillStyle = '#ffb45e'; g.beginPath(); g.arc(x, y, 19, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 4, y - 3, 5, 0, TAU); g.fill()
    }
    for (const [x, y] of BENCHES) if (this.seen(x, y)) { g.fillStyle = '#8a5a3a'; g.fillRect(x - 34, y - 9, 68, 18); g.fillStyle = '#5e3b26'; g.fillRect(x - 34, y - 1, 68, 3) }
  }
  marks() {
    const { g, t } = this, pulse = Math.sin(t * 4) * 4
    MEMORIES.forEach(([x, y], i) => {
      if (this.s.memories.includes(i) || !this.seen(x, y)) return
      this.light(x, y, 56 + pulse * 2, '#7fd4ff'); g.save(); g.translate(x, y + pulse * .5); g.rotate(-.12 + Math.sin(t * 2) * .08)
      g.fillStyle = '#fff'; g.fillRect(-14, -17, 28, 34); g.fillStyle = '#2f5fd0'; g.fillRect(-11, -14, 22, 21); g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(4, -7, 4, 0, TAU); g.fill(); g.restore()
    })
    for (const q of COLLECT[this.s.stage] || []) if (!this.s.items.includes(q.id) && this.seen(q.x, q.y)) {
      this.light(q.x, q.y, 74, '#ffc93d'); g.save(); g.translate(q.x, q.y + pulse * .6); this.icon(q.icon); g.restore()
    }
    for (const o of this.goals()) if (this.seen(o.x, o.y)) {
      g.strokeStyle = '#ffd23d'; g.lineWidth = 4; g.globalAlpha = .8; g.beginPath(); g.arc(o.x, o.y, (o === TREE ? 120 : 34) + pulse, 0, TAU); g.stroke(); g.globalAlpha = 1
    }
    for (const s of SECRETS) if (this.seen(s.x, s.y)) { g.save(); g.translate(s.x, s.y); this.secretArt(s.id); g.restore() }
  }
  icon(k) {
    const { g } = this, c = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
    if (k === 'flower') { g.fillStyle = '#3ddc84'; g.fillRect(-2, 0, 4, 18); for (let i = 0; i < 5; i++) c(Math.cos(i * 1.256) * 8, -5 + Math.sin(i * 1.256) * 8, 6, '#ff7ad1'); c(0, -5, 5, '#ffe27a') }
    if (k === 'cup') { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-11, -12); g.lineTo(11, -12); g.lineTo(8, 15); g.lineTo(-8, 15); g.fill(); g.fillStyle = '#a5622f'; g.fillRect(-10, -4, 20, 9); g.fillStyle = '#58301a'; g.fillRect(-13, -16, 26, 5) }
    if (k === 'bear') { c(-9, -11, 6, '#b9793f'); c(9, -11, 6, '#b9793f'); c(0, 0, 14, '#cf8f50'); c(0, 5, 6, '#f1cfa0'); c(-5, -3, 2, '#221'); c(5, -3, 2, '#221'); c(0, 3, 2, '#221') }
    if (k === 'heart') { c(-7, -5, 9, '#ffc93d'); c(7, -5, 9, '#ffc93d'); g.beginPath(); g.moveTo(-15, 0); g.lineTo(15, 0); g.lineTo(0, 17); g.fill() }
    if (k === 'brick') { for (const [x, y] of [[-17, 2], [1, 2], [-8, -9]]) { g.fillStyle = '#ff8f5a'; g.fillRect(x, y, 16, 9); g.fillStyle = '#ffc2a0'; g.fillRect(x, y, 16, 2) } }
  }
  secretArt(id) {
    const { g } = this, c = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
    if (id === 'duck') { c(0, 2, 11, '#ffd93d'); c(8, -7, 7, '#ffd93d'); g.fillStyle = '#ff8a2b'; g.fillRect(13, -8, 7, 4); c(10, -9, 1.6, '#111') }
    if (id === 'snowman') { c(0, 10, 20, '#dfeaff'); c(0, -8, 14, '#f5f9ff'); c(-5, -11, 2, '#111'); c(5, -11, 2, '#111'); g.fillStyle = '#ff8a2b'; g.beginPath(); g.moveTo(0, -8); g.lineTo(15, -5); g.lineTo(0, -4); g.fill(); g.fillStyle = '#2b2f55'; g.fillRect(-13, -23, 26, 5); g.fillRect(-8, -35, 16, 13) }
    if (id === 'cat') { g.fillStyle = '#23283f'; g.beginPath(); g.ellipse(0, 6, 11, 15, 0, 0, TAU); g.fill(); c(0, -10, 10, '#23283f'); g.beginPath(); g.moveTo(-10, -13); g.lineTo(-8, -24); g.lineTo(-1, -18); g.moveTo(10, -13); g.lineTo(8, -24); g.lineTo(1, -18); g.fill(); c(-4, -11, 2.4, '#8dff8a'); c(4, -11, 2.4, '#8dff8a'); g.strokeStyle = '#23283f'; g.lineWidth = 5; g.beginPath(); g.moveTo(8, 16); g.quadraticCurveTo(24, 14, 20 + Math.sin(this.t * 3) * 4, 0); g.stroke() }
    if (id === 'core') { this.light(0, -50, 120, '#2fb4ff'); g.fillStyle = '#111a3a'; g.fillRect(-44, -92, 88, 78); g.strokeStyle = '#2fb4ff'; g.lineWidth = 3; g.strokeRect(-44, -92, 88, 78); for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { g.fillStyle = Math.sin(this.t * 5 + i * 7 + j * 13) > 0 ? '#5effc0' : '#234'; g.fillRect(-35 + j * 12.5, -83 + i * 16, 8, 6) } }
    if (id === 'stash') { g.fillStyle = '#a77445'; g.fillRect(-17, -13, 34, 26); g.fillStyle = '#c99762'; g.fillRect(-17, -13, 34, 8); g.fillStyle = '#e9d2a8'; g.fillRect(-4, -13, 8, 26) }
  }
  person(n) {
    const { g } = this, s = n.walk ? Math.sin(n.walk) * 6 : 0
    g.fillStyle = '#0006'; g.beginPath(); g.ellipse(n.x + 4, n.y + 7, 17, 13, 0, 0, TAU); g.fill()
    g.save(); g.translate(n.x, n.y); g.rotate(n.a)
    g.fillStyle = '#0e1228'; g.fillRect(-4 + s, -10, 12, 7); g.fillRect(-4 - s, 3, 12, 7)
    g.fillStyle = n.c; g.beginPath(); g.roundRect(-9, -17, 18, 34, 9); g.fill()
    g.beginPath(); g.roundRect(-3 - s * .8, -20, 15, 8, 4); g.roundRect(-3 + s * .8, 12, 15, 8, 4); g.fill()
    if (n.girl) { g.fillStyle = n.hair; g.beginPath(); g.ellipse(-7, 0, 13, 12, 0, 0, TAU); g.fill() }
    g.fillStyle = n.hat || n.hair || '#2a2233'; g.beginPath(); g.arc(0, 0, 11, 0, TAU); g.fill()
    g.fillStyle = '#f0c3a0'; g.beginPath(); g.arc(4, 0, 7.5, 0, TAU); g.fill()
    if (n.hat) { g.fillStyle = '#fff'; g.beginPath(); g.arc(6, 0, 7, -1.5, 1.5); g.fill(); g.beginPath(); g.arc(-11, 0, 5, 0, TAU); g.fill() }
    g.restore()
    // У Тимура вместо лица — фото, всегда ровно, в неоновом кольце.
    if (n.me && this.face) {
      const r = 21, y = n.y - 8 + Math.abs(s) * .25
      g.save(); g.beginPath(); g.arc(n.x, y, r, 0, TAU); g.clip(); cover(g, this.face, n.x - r, y - r, r * 2, r * 2); g.restore()
      g.strokeStyle = '#2fb4ff'; g.lineWidth = 3; g.beginPath(); g.arc(n.x, y, r, 0, TAU); g.stroke()
    } else if (n.me) { g.strokeStyle = '#2fb4ff'; g.lineWidth = 2.5; g.beginPath(); g.arc(n.x, n.y, 23, 0, TAU); g.stroke() }
  }
  vehicle(c, on) {
    const { g } = this
    if (on) { this.light(c.x + Math.cos(c.a) * 95, c.y + Math.sin(c.a) * 95, 85, '#ffeeb0', .7); this.light(c.x, c.y, 70, c.c, .5) }
    g.save(); g.translate(c.x, c.y); g.rotate(c.a)
    g.fillStyle = '#0007'; g.beginPath(); g.roundRect(-36, -16, 76, 40, 10); g.fill()
    g.fillStyle = '#05060c'; for (const x of [-26, 14]) { g.fillRect(x, -21, 15, 5); g.fillRect(x, 16, 15, 5) }
    g.fillStyle = c.c; g.beginPath(); g.roundRect(-38, -18, 76, 36, 11); g.fill()
    g.fillStyle = '#0b1230'; g.beginPath(); g.roundRect(-24, -14, 42, 28, 7); g.fill()
    g.fillStyle = c.c; g.fillRect(-15, -14, 22, 28); g.fillStyle = '#ffffff3a'; g.fillRect(-34, -3, 68, 6)
    g.fillStyle = '#fff6cf'; g.fillRect(34, -15, 4, 8); g.fillRect(34, 7, 4, 8)
    g.fillStyle = '#ff3355'; g.fillRect(-38, -15, 4, 8); g.fillRect(-38, 7, 4, 8)
    g.restore()
    if (c === this.car && this.driving && this.face) {
      g.save(); g.beginPath(); g.arc(c.x, c.y, 15, 0, TAU); g.clip(); cover(g, this.face, c.x - 15, c.y - 15, 30, 30); g.restore()
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.beginPath(); g.arc(c.x, c.y, 15, 0, TAU); g.stroke()
    }
  }
  fir(t, big) {
    const { g, view: v } = this, R = big > 1 ? 105 : t.s, layers = big > 1 ? 7 : 4, high = big > 1 ? .34 : .13
    g.fillStyle = '#0005'; g.beginPath(); g.arc(t.x + 8, t.y + 10, R, 0, TAU); g.fill()
    if (big > 1) this.light(t.x, t.y, 260, '#5fd0ff', .8)
    for (let i = 0; i < layers; i++) {
      const f = i / layers, z = 1 + f * high, x = v.cx + (t.x - v.cx) * z, y = v.cy + (t.y - v.cy) * z, r = R * (1 - f * .88), n = 11
      g.fillStyle = ['#0d4a4a', '#10605a', '#14766a', '#1b8f7c', '#23a58b', '#35bd9c', '#59d6b4'][big > 1 ? i : i + 1]
      g.beginPath()
      for (let q = 0; q < n * 2; q++) { const a = q / (n * 2) * TAU + i * .4, rr = q % 2 ? r * .74 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) }
      g.fill()
      if (big > 1) for (let q = 0; q < 9; q++) {
        const a = q / 9 * TAU + i * .7, on = Math.sin(this.t * 3 + q * 2 + i) > -.2
        g.fillStyle = on ? ['#ff4f7b', '#ffd93d', '#54d8ff', '#c98bff'][(q + i) % 4] : '#26406a'
        g.beginPath(); g.arc(x + Math.cos(a) * r * .8, y + Math.sin(a) * r * .8, 4.5, 0, TAU); g.fill()
      } else { g.fillStyle = '#e8f3ff'; g.globalAlpha = .5; g.beginPath(); g.arc(x - r * .2, y - r * .25, r * .28, 0, TAU); g.fill(); g.globalAlpha = 1 }
    }
    if (big > 1) {
      const z = 1 + high * 1.05, x = v.cx + (t.x - v.cx) * z, y = v.cy + (t.y - v.cy) * z
      this.light(x, y, 80, '#ffe27a'); g.fillStyle = '#ffe27a'; g.beginPath()
      for (let q = 0; q < 10; q++) { const a = q / 10 * TAU - Math.PI / 2, r = q % 2 ? 9 : 22; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) }
      g.fill()
    }
  }
  building(b) {
    const { g, view: v } = this, k = 1 + b.z
    const X = x => v.cx + (x - v.cx) * k, Y = y => v.cy + (y - v.cy) * k
    const x0 = X(b.x), y0 = Y(b.y), x1 = X(b.x + b.w), y1 = Y(b.y + b.h)
    const walls = []
    if (v.cy < b.y) walls.push([b.x, b.y, b.x + b.w, b.y, x0, y0, x1, y0, .75])
    if (v.cy > b.y + b.h) walls.push([b.x, b.y + b.h, b.x + b.w, b.y + b.h, x0, y1, x1, y1, .9])
    if (v.cx < b.x) walls.push([b.x, b.y, b.x, b.y + b.h, x0, y0, x0, y1, .6])
    if (v.cx > b.x + b.w) walls.push([b.x + b.w, b.y, b.x + b.w, b.y + b.h, x1, y0, x1, y1, .6])
    for (const [ax, ay, bx, by, cx, cy, dx, dy, shade] of walls) {
      g.fillStyle = b.c; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.lineTo(dx, dy); g.lineTo(cx, cy); g.fill()
      g.fillStyle = `rgba(3,5,16,${1 - shade * .8})`; g.fill()
      const at = (u, w) => { const px = ax + (bx - ax) * u, py = ay + (by - ay) * u, qx = cx + (dx - cx) * u, qy = cy + (dy - cy) * u; return [px + (qx - px) * w, py + (qy - py) * w] }
      const n = Math.max(2, Math.round(Math.hypot(bx - ax, by - ay) / 32)), rows = Math.max(1, Math.round(b.z * 10))
      for (let i = 0; i < n; i++) for (let r = 0; r < rows; r++) {
        const lit = (Math.sin((i + 1) * 12.9 + (r + 1) * 78.2 + b.x) * 43758.5) % 1
        g.fillStyle = Math.abs(lit) > .55 ? (Math.abs(lit) > .8 ? '#ffd98a' : '#6fb7ff') : '#0a1130'
        const u = (i + .25) / n, u2 = (i + .75) / n, w = (r + .25) / rows, w2 = (r + .75) / rows
        g.beginPath(); g.moveTo(...at(u, w)); g.lineTo(...at(u2, w)); g.lineTo(...at(u2, w2)); g.lineTo(...at(u, w2)); g.fill()
      }
    }
    const w = x1 - x0, h = y1 - y0, edge = b.neon || (b.photo !== undefined ? '#2fb4ff' : '#4157a8')
    g.fillStyle = b.c; g.fillRect(x0, y0, w, h)
    g.fillStyle = '#ffffff0c'; g.fillRect(x0 + 10, y0 + 10, w - 20, h - 20)
    g.strokeStyle = edge; g.lineWidth = b.neon || b.photo !== undefined ? 5 : 3; g.strokeRect(x0 + 2, y0 + 2, w - 4, h - 4)
    const pic = b.photo !== undefined && this.photos[b.photo % Math.max(1, this.photos.length)]
    if (pic) {
      this.light(x0 + w / 2, y0 + h / 2, w * .85, '#2f7bff', .6)
      cover(g, pic, x0 + 12, y0 + 12, w - 24, h - 24)
      g.fillStyle = '#04061222'; for (let y = y0 + 12; y < y1 - 14; y += 5) g.fillRect(x0 + 12, y, w - 24, 1.5)
    } else if (b.photo !== undefined) {
      g.fillStyle = ['#17306f', '#3a1f74', '#0f4a66'][b.photo % 3]; g.fillRect(x0 + 12, y0 + 12, w - 24, h - 24)
      g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${w / 7}px ${FONT}`
      g.fillText(['С НОВЫМ', 'ТИМУР', '2027'][b.photo % 3], x0 + w / 2, y0 + h / 2 + (b.photo % 3 ? 0 : -w / 14))
      if (b.photo % 3 === 0) g.fillText('ГОДОМ', x0 + w / 2, y0 + h / 2 + w / 11)
      g.textBaseline = 'alphabetic'
    } else if (b.sign) {
      const size = Math.min(h * .3, w / b.sign.length * 1.35)
      this.light(x0 + w / 2, y0 + h / 2, w * .8, b.neon, .75)
      g.font = `${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'
      g.shadowColor = b.neon; g.shadowBlur = 18 * this.dpr; g.fillText(b.sign, x0 + w / 2, y0 + h / 2, w - 24); g.shadowBlur = 0; g.textBaseline = 'alphabetic'
    } else {
      g.fillStyle = '#05081a80'; g.fillRect(x0 + w * .16, y0 + h * .2, w * .26, h * .2); g.fillRect(x0 + w * .6, y0 + h * .56, w * .22, h * .22)
      g.fillStyle = '#dfeaff30'; g.beginPath(); g.ellipse(x0 + w * .3, y0 + h * .72, w * .2, h * .12, 0, 0, TAU); g.fill()
      g.fillStyle = Math.sin(this.t * 2 + b.x) > 0 ? '#ff4060' : '#402030'; g.beginPath(); g.arc(x0 + w * .86, y0 + h * .16, 4, 0, TAU); g.fill()
    }
  }
  tag(text, x, y, color = '#fff') {
    const { g } = this
    g.font = `15px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#04050dcc'; g.lineJoin = 'round'
    g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y)
  }
  labels(actors) {
    for (const n of actors) if (dist(n, this.p) < 170) this.tag(n.name, n.x, n.y - 30, n.girl ? '#ff9ed2' : '#cfe0ff')
    for (const q of COLLECT[this.s.stage] || []) if (q.name && !this.s.items.includes(q.id) && this.seen(q.x, q.y)) this.tag(q.name, q.x, q.y - 26, '#ffd27a')
    for (const c of this.traffic) if (c.beep > this.t) this.tag('БИП!', c.x, c.y - 34, '#ffd93d')
  }
  arrow(cam) {
    const list = this.goals()
    if (!list.length) return
    const o = list.reduce((a, b) => (dist(a, this.p) < dist(b, this.p) ? a : b)), { g } = this
    const x = (o.x - cam.x) * this.zoom + this.w / 2, y = (o.y - cam.y) * this.zoom + this.h / 2, m = 46
    if (x > m && x < this.w - m && y > m && y < this.h - m) return
    const cx = this.w / 2, cy = this.h / 2, a = Math.atan2(y - cy, x - cx)
    const k = Math.min((cx - m) / Math.abs(Math.cos(a) || 1e-6), (cy - 130) / Math.abs(Math.sin(a) || 1e-6))
    const px = cx + Math.cos(a) * k, py = cy + Math.sin(a) * k
    g.save(); g.translate(px, py)
    g.fillStyle = '#ffd23d'; g.strokeStyle = '#04050d'; g.lineWidth = 3
    g.save(); g.rotate(a); g.beginPath(); g.moveTo(20, 0); g.lineTo(-10, -14); g.lineTo(-4, 0); g.lineTo(-10, 14); g.closePath(); g.stroke(); g.fill(); g.restore()
    g.font = `13px ${FONT}`; g.textAlign = 'center'; g.strokeText(`${Math.round(dist(o, this.p) / 10)} м`, 0, 32); g.fillText(`${Math.round(dist(o, this.p) / 10)} м`, 0, 32)
    g.restore()
  }
  // Общая схема для мини-карты и полной карты.
  map(cv, full) {
    const g = cv.getContext('2d'), k = cv.width / W
    g.setTransform(k, 0, 0, k, 0, 0)
    g.fillStyle = '#0d1738'; g.fillRect(0, 0, W, H)
    g.fillStyle = '#33437f'; for (const x of ROADS.v) g.fillRect(x, 0, 160, H); for (const y of ROADS.h) g.fillRect(0, y, W, 160)
    g.fillStyle = '#4b93d8'; g.beginPath(); g.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, TAU); g.fill()
    for (const b of this.s.stage >= 5 ? [...BUILDINGS, HOME] : BUILDINGS) { g.fillStyle = b.neon || '#5265b3'; g.globalAlpha = b.neon ? .85 : .6; g.fillRect(b.x, b.y, b.w, b.h) }
    g.globalAlpha = 1; g.fillStyle = '#35c69f'; g.beginPath(); g.arc(TREE.x, TREE.y, 75, 0, TAU); g.fill()
    const dot = (x, y, r, c) => { g.fillStyle = '#04050d'; g.beginPath(); g.arc(x, y, r + 14, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill() }
    const u = full ? .55 : 1
    if (!this.driving) dot(this.car.x, this.car.y, 42 * u, '#1f9dff')
    for (const o of this.goals()) dot(o.x, o.y, 66 * u, '#ffd23d')
    dot(this.p.x, this.p.y, 62 * u, '#fff')
  }
}
