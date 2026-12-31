import * as T from 'three'
import { engine, sfx } from '../audio.js'
import { Sky, label, makeMaterials, tag, uni } from './look.js'
import * as M3 from './models.js'
import { dist, inPoly, onSeg, turn } from './geo.js'
import { Town } from './town.js'
import { MEMORIES } from './map.js'
import { spec } from './coop.js'
import { Online } from './online.js'
import { COLLECT, HER, LOT, NPCS, SECRETS } from './quests.js'

const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] }
const HEAD = 100, DWELL = 9, CRUISE = 11, FARE = { bus: 2000, metro: 2000, food: 5000 }
const PAINTS = ['#eef0f0', '#eef0f0', '#e6e8e8', '#2a2d31', '#8d949b', '#3c5a80', '#7c1f28', '#c9c2b2']
export const sum = n => `${Math.round(n).toLocaleString('ru-RU')} сум`
export const JOBS = {
  food: ['Курьер', 'Забери еду и довези горячей. Можно пешком, на машине быстрее', 'от 15 000 сум'],
  taxi: ['Таксист', 'Подбери пассажира на своей машине и отвези куда скажет', 'от 25 000 сум'],
  flyer: ['Промоутер', 'Раздай 8 листовок прохожим', '24 000 сум'],
}
const FOODS = ['плов', 'лагман', 'самсу', 'манты', 'шашлык', 'пиццу', 'норин', 'торт']
const HI = ['Ассалому алайкум!', 'С наступающим!', 'Привет! Хорошего вечера.', 'Не подскажешь, где метро? А, вижу.', 'Опаздываю, извини!', 'Красивый сегодня Ташкент, да?', 'Самса на углу горячая, рекомендую.', 'Ялла, праздник скоро!']
const ang = a => Math.PI / 2 - a // курс на карте → поворот модели

const s_hour = g => { g.s.hour = (g.net.clock() / 60) % 24 } // у друзей одно и то же время суток
export class Game {
  constructor(canvas, { save, meta, on, link }) {
    this.cv = canvas; this.on = on; this.meta = meta; this.s = structuredClone(save)
    const at = o => ({ ...o, x: meta.spots[o.at].x + (o.dx || 0), y: meta.spots[o.at].y + (o.dy || 0) })
    this.npcs = NPCS.map(at); this.secrets = SECRETS.map(at); this.HER = at(HER); this.LOT = at(LOT); this.TREE = { x: meta.spots.square.x, y: meta.spots.square.y, r: 6.4 }
    this.collect = Object.fromEntries(Object.entries(COLLECT).map(([k, v]) => [k, v.map(at)])); this.mem = MEMORIES.map(([k, dx, dy], i) => at({ at: k, dx: dx || 4 + i % 3, dy: dy || -3 }))
    const st = meta.spots.santa
    this.p = { x: st.x + 5, y: st.y + 9, a: -Math.PI / 2, v: 0, ...(this.s.pos || {}) }; this.car = { ...meta.spots.car, a: 0, v: 0, ...(this.s.car || {}) }
    this.her = this.s.stage === 5 ? { x: this.p.x + 2, y: this.p.y } : this.s.stage === 6 ? { x: this.TREE.x + 9, y: this.TREE.y + 5 } : { ...this.HER }
    this.yaw = this.p.a; this.pitch = .12; this.first = false; this.keys = new Set(); this.stick = { x: 0, y: 0 }; this.run = false
    this.t = 0; this.busT = 5000 + Math.random() * 500; this.paused = true; this.talk = {}; this.traffic = []; this.peds = []; this.place = ''; this.next = {}; this.sparks = []

    // ---------- сцена ----------
    const touch = matchMedia('(pointer:coarse)').matches; this.dpr = Math.min(touch ? 1.6 : 1.75, devicePixelRatio || 1); this.R = touch ? 560 : 700
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' })
    r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .95; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap
    this.scene = new T.Scene(); this.root = new T.Group(); this.scene.add(this.root); this.cam = new T.PerspectiveCamera(62, 1, .12, 3000)
    this.M = makeMaterials(); this.sky = new Sky(r, this.scene, touch ? 1024 : 2048)
    this.beam = new T.SpotLight('#fff0d0', 0, 55, .55, .6, 1.2); this.scene.add(this.beam, this.beam.target)
    this.lamp = [M3.lampGeo(), M3.lampHeadGeo(), new T.PlaneGeometry(20, 20).rotateX(-Math.PI / 2)]; this.treeG = M3.treeGeo()
    this.me = M3.person({ top: '#2a5a9c', legs: '#262d3b', shoes: '#f1efea' }, this.M.skin); this.root.add(this.me)
    this.people = new Map(); for (const n of this.npcs) this.body(n, { santa: { top: '#c4242f', legs: '#c4242f', hair: '#f3f1ec', hat: '#c4242f', beard: true, shoes: '#1c1a19' }, gamer: { top: '#5a3aa8' }, philo: { top: '#3f5f8a', beard: true, hair: '#8a8580' }, artist: { top: '#a8642e', hat: '#3a2f2a' }, deadline: { top: '#a01f3a', legs: '#17181c' }, taxi: { top: '#c9822b', beard: true }, seller: { top: '#7a5a34', hat: '#23262b', beard: true }, guard: { top: '#1f4f86', legs: '#1b2433', hat: '#1f4f86' } }[n.id])
    this.body(this.her, { girl: true, top: '#c23a6b', hair: '#3a2015', shoes: '#f0ece6' }, 'Мадина')
    for (const q of this.collect[3]) this.body(q, { sanjar: { top: '#2f6f55' }, dilya: { girl: true, top: '#d9a23a', hair: '#1c1411' }, bek: { top: '#7b3030', hat: '#2b2f38' } }[q.id])
    this.tree = M3.newYearTree(this.M); this.put(this.tree, this.TREE.x, this.TREE.y); this.root.add(this.tree)
    this.things = []
    for (const s of this.secrets) this.thing(s, M3.prop(s.id, this.M))
    this.mem.forEach((m, i) => this.thing({ ...m, mem: i }, M3.prop('card', this.M), 1.3))
    for (const n of [2, 4]) for (const q of this.collect[n]) this.thing({ ...q, need: n }, M3.prop('gift', this.M), .1)
    for (const m of meta.metro) { const q = this.thing(m, null); q.make = () => M3.metroGate(m.n, this.M); q.gate = true }
    this.kiosks = [...Object.entries(meta.spots).filter(([k]) => !['santa', 'car', 'square'].includes(k)).map(([, v]) => ({ x: v.x, y: v.y, off: 7 })), ...meta.metro.map(m => ({ x: m.x, y: m.y, off: 11 }))].map(k => { const q = this.thing(k, null); q.make = () => M3.kiosk(this.M); q.kiosk = true; return q.o })
    this.hub = new T.Group(); const mini = M3.newYearTree(this.M); mini.scale.setScalar(.22); this.hub.add(mini, ...[0, 1, 2, 3].map(i => { const g = M3.prop('gift', this.M); g.position.set(Math.cos(i * 1.6) * 2.2, 0, Math.sin(i * 1.6) * 2.2); g.rotation.y = i; return g })); this.put(this.hub, this.LOT.x + 5, this.LOT.y); this.root.add(this.hub)
    this.beacon = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 60, 20, 1, true).translate(0, 30, 0), new T.MeshBasicMaterial({ color: '#ffd23d', transparent: true, opacity: .2, side: T.DoubleSide, depthWrite: false, fog: false, blending: T.AdditiveBlending })); this.beacon.renderOrder = 8
    this.beacons = Array.from({ length: 4 }, () => { const b = this.beacon.clone(); b.visible = false; this.root.add(b); return b })
    const pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(new Float32Array(1500), 3)); pg.setAttribute('color', new T.BufferAttribute(new Float32Array(1500), 3)); this.fire = new T.Points(pg, new T.PointsMaterial({ size: 1.1, map: this.M.glow, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })); this.fire.frustumCulled = false; this.root.add(this.fire)
    this.initBuses(); this.myCar(); if (link) this.net = new Online(this, link)

    this.town = new Town(meta, { add: c => this.addCell(c), drop: c => { this.root.remove(c.group); c.group.traverse(o => { o.isInstancedMesh && o.dispose(); o.userData.own && o.geometry.dispose() }) } })
    this.bind(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas); this.resize()
  }
  put(o, x, y, a = 0, h = 0) { o.position.set(x, h, y); o.rotation.y = ang(a) }
  body(o, look, name = o.name) {
    const m = M3.person(look, this.M.skin), t = tag(name, { fg: look?.girl ? '#ffb3d9' : '#e8f1ff', scale: .62 }); t.position.y = 2.02; m.add(t); m.visible = false; this.root.add(m); this.people.set(o, m); o.a ??= Math.PI / 2
    return m
  }
  thing(o, mesh, h = 0) { const q = { o, mesh, h }; if (mesh) { mesh.visible = false; this.put(mesh, o.x, o.y, o.a || 1, h); this.root.add(mesh) } this.things.push(q); return q }
  addCell(c) {
    const g = c.group = new T.Group(); g.position.set(c.x, 0, c.y)
    const geo = b => { const q = new T.BufferGeometry(); q.setAttribute('position', new T.BufferAttribute(b.p, 3)); q.setAttribute('normal', new T.BufferAttribute(b.n, 4, true)); q.setAttribute('aUv', new T.BufferAttribute(b.u, 3)); q.setAttribute('color', new T.BufferAttribute(b.c, 4, true)); q.setIndex(new T.BufferAttribute(b.i, 1)); return q }
    const gr = geo(c.ground); let from = 0
    c.ground.steps.forEach((to, i) => { const q = i ? new T.BufferGeometry() : gr; if (i) { for (const k in gr.attributes) q.setAttribute(k, gr.attributes[k]); q.setIndex(gr.index); q.boundingSphere = gr.boundingSphere } else gr.computeBoundingSphere(); q.setDrawRange(from, to - from); from = to; const m = new T.Mesh(q, this.M.ground); m.renderOrder = -10 + i; m.receiveShadow = true; m.userData.own = true; g.add(m) })
    for (const t of c.tiles) { const m = new T.Mesh(geo(t), this.M.wall); m.castShadow = m.receiveShadow = true; m.userData.own = true; g.add(m) }
    const m4 = new T.Matrix4(), q = new T.Quaternion(), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), s = new T.Vector3()
    // Деревья группами по 250 м, чтобы не рисовать то, что за спиной
    const groups = new Map(); for (let i = 0; i < c.trees.length; i += 4) { const k = `${c.trees[i] / 250 | 0},${c.trees[i + 1] / 250 | 0},${c.trees[i + 3]}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i) }
    for (const [k, l] of groups) { const im = new T.InstancedMesh(this.treeG, this.M.trees[+k.split(',')[2]], l.length); l.forEach((i, n) => { const [x, y, z] = [c.trees[i], c.trees[i + 1], c.trees[i + 2]]; m4.compose(v.set(x, 0, y), q.setFromAxisAngle(up, x * 7 + y), s.set(z, z * (1 + (x % 1) * .25), z)); im.setMatrixAt(n, m4) }); im.computeBoundingSphere(); im.castShadow = true; g.add(im) }
    const n = c.lamps.length / 4; if (n) for (const [i, mat] of [[0, this.M.body], [1, this.M.lampHead], [2, this.M.pool]]) { const im = new T.InstancedMesh(this.lamp[i], mat, n); for (let k = 0; k < n; k++) { const [x, y, a, b] = c.lamps.subarray(k * 4, k * 4 + 4); m4.compose(i === 2 ? v.set(x + a * 2, .03, y + b * 2) : v.set(x, 0, y), q.setFromAxisAngle(up, Math.atan2(a, b)), s.set(1, 1, 1)); im.setMatrixAt(k, m4) } im.computeBoundingSphere(); if (i === 2) im.renderOrder = -5; if (i === 1) c.heads = im; g.add(im) }
    for (const o of c.special) { const m = o.kind === 'dome' ? M3.dome(this.M) : M3.tower(this.M); m.position.set(o.x, 0, o.y); g.add(m) }
    for (const o of c.signs) { o.x += c.x; o.y += c.y }
    this.root.add(g); this.next.signs = 0
  }
  bind() {
    const down = e => {
      if (e.target.closest?.('input,textarea')) return
      if (KEYS[e.code]) { this.keys.add(e.code); e.preventDefault() }
      if (e.code.startsWith('Shift')) this.keys.add('Run')
      if (e.code === 'Space') { this.keys.add('Brake'); e.preventDefault() }
      if (this.paused || e.repeat) return
      if (e.code === 'KeyE' || e.code === 'Enter') { e.preventDefault(); this.act() }
      if (e.code === 'KeyV') this.view()
      if (e.code === 'KeyH' && this.driving) sfx('horn')
    }
    const upk = e => { this.keys.delete(e.code); if (e.code.startsWith('Shift')) this.keys.delete('Run'); if (e.code === 'Space') this.keys.delete('Brake') }
    const drag = new Map(), pd = e => { drag.set(e.pointerId, [e.clientX, e.clientY]); try { this.cv.setPointerCapture(e.pointerId) } catch { /* палец уже поднят */ } if (e.pointerType === 'mouse' && !this.paused) { const q = this.cv.requestPointerLock?.(); q?.catch?.(() => {}) } }
    const pm = e => { if (document.pointerLockElement === this.cv) return this.look(e.movementX, e.movementY, .0024); const q = drag.get(e.pointerId); if (!q) return; this.look(e.clientX - q[0], e.clientY - q[1], e.pointerType === 'touch' ? .0062 : .004); drag.set(e.pointerId, [e.clientX, e.clientY]) }
    const pu = e => drag.delete(e.pointerId), bl = () => this.blur()
    const L = [[window, 'keydown', down], [window, 'keyup', upk], [window, 'blur', bl], [this.cv, 'pointerdown', pd], [this.cv, 'pointermove', pm], [this.cv, 'pointerup', pu], [this.cv, 'pointercancel', pu]]
    L.forEach(l => l[0].addEventListener(l[1], l[2])); this.unbind = () => L.forEach(l => l[0].removeEventListener(l[1], l[2]))
  }
  look(dx, dy, k) { if (this.paused) return; this.yaw += dx * k; this.pitch = Math.max(-.75, Math.min(.9, this.pitch + dy * k)); this.looked = this.t }
  view() { this.first = !this.first; sfx('click') }
  blur() { this.keys.clear(); this.stick = { x: 0, y: 0 } }
  pause(v) { this.paused = v; if (v) { this.blur(); engine(0); if (document.pointerLockElement === this.cv) document.exitPointerLock() } }
  resize() { const q = this.cv.parentElement.getBoundingClientRect(); this.w = q.width || 1; this.h = q.height || 1; this.r.setPixelRatio(this.dpr); this.r.setSize(this.w, this.h, false); this.cam.aspect = this.w / this.h; this.cam.fov = this.w < this.h ? 74 : 62; this.cam.updateProjectionMatrix() }
  ready(x = this.p.x, y = this.p.y) { return new Promise((ok, no) => { const t0 = performance.now(), f = () => { if (this.dead) return ok(false); if (this.town.stream(x, y, 420)) return ok(true); if (performance.now() - t0 > 45000) return no(new Error('Карта не загрузилась')); setTimeout(f, 40) }; f() }) }
  async start() {
    await this.ready(); if (this.dead) return
    this.unstick(this.p, .4); let last = performance.now()
    const loop = now => { this.raf = requestAnimationFrame(loop); const raw = (now - last) / 1000, dt = Math.min(.05, raw); last = now; if (!this.lost) { this.step(dt); this.tune(raw) } }
    this.cv.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true }); this.cv.addEventListener('webglcontextrestored', () => { this.lost = false })
    this.where(); this.raf = requestAnimationFrame(loop); this.hud()
  }
  // Подстраивает качество под телефон
  tune(raw) {
    if (document.hidden || raw > .5) return; const q = this.q ??= { n: 0, s: 0, lvl: 0, skip: 90 }; if (q.skip-- > 0) return
    q.n++; q.s += raw; if (q.s < 3) return
    const fps = q.n / q.s; this.fps = fps; q.n = q.s = 0
    if (fps < 33 && q.lvl < 4) { q.lvl++; q.skip = 60; if (q.lvl === 1) this.dpr = Math.min(this.dpr, 1.2); if (q.lvl === 2) { this.sky.sun.castShadow = false } if (q.lvl === 3) { this.dpr = 1; this.R = 420; this.scene.fog.near = 80; this.scene.fog.far = 400 } if (q.lvl === 4) this.dpr = .8; this.resize() }
  }
  destroy() { this.dead = true; this.net?.destroy(); cancelAnimationFrame(this.raf); this.ro.disconnect(); this.unbind(); engine(0); this.store(); this.town.destroy(); this.scene.traverse(o => { if (o.isInstancedMesh) o.dispose() }); this.r.dispose(); this.r.forceContextLoss() }
  store() { const f = o => ({ x: +o.x.toFixed(1), y: +o.y.toFixed(1), a: +(o.a || 0).toFixed(2) }); this.on.save({ ...this.s, pos: f(this.p), car: f(this.car) }) }
  pay(n, why) { this.s.money = Math.max(0, this.s.money + n); if (n > 0) sfx('pickup'); if (why) this.on.note(`${n > 0 ? '+' : '−'}${sum(Math.abs(n))} · ${why}`); this.store() }

  // ---------- физика ----------
  collide(o, r, me) {
    let hit = this.town.collide(o, r)
    const round = [this.TREE]; if (!me?.car) for (const d of [-1.1, 0, 1.1]) round.push({ x: this.car.x + Math.cos(this.car.a) * d, y: this.car.y + Math.sin(this.car.a) * d, r: .85 })
    for (const c of this.traffic) if (c.px !== undefined && Math.abs(c.px - o.x) < 5 && Math.abs(c.py - o.y) < 5) for (const d of [-1.1, 0, 1.1]) round.push({ x: c.px + Math.cos(c.a) * d, y: c.py + Math.sin(c.a) * d, r: .85 })
    for (const c of round) { const d = dist(o, c), m = r + c.r; if (d < m) { hit = true; const k = d || 1; o.x = c.x + (d ? (o.x - c.x) / k : 1) * m; o.y = c.y + (o.y - c.y) / k * m } }
    if (this.town.wet(o.x, o.y) || !inPoly(this.meta.border, o.x, o.y)) { if (o.ok) { [o.x, o.y] = o.ok; hit = true; if (this.t > (this.edge || 0)) { this.edge = this.t + 6; this.on.note(this.town.wet(o.x, o.y) ? 'Вода холодная, туда не надо' : 'Дальше вода или граница Ташкента') } } } else o.ok = [o.x, o.y]
    return hit
  }
  unstick(o, r, me) { for (let i = 0; i < 8; i++) if (!this.collide(o, r, me)) break }
  myCar() { if (this.carM) this.root.remove(this.carM); this.kind = this.s.ride; this.carM = M3.car(this.kind, this.s.paint[this.kind] || '#eef0f0', this.M, true); this.carM.userData.marker = true; this.root.add(this.carM); if (this.sky.env) M3.setEnv(this.M, this.sky.env) }
  parkNear(x, y) { const r = this.town.road(x, y, o => o.kind >= 4 && o.kind <= 7, 160); if (!r) return false; const l = Math.hypot(r.dx, r.dy) || 1, o = Math.max(0, r.road.w / 2 - 1.2); Object.assign(this.car, { x: r.x - r.dy / l * o, y: r.y + r.dx / l * o, a: Math.atan2(r.dy, r.dx), v: 0, ok: null }); this.unstick(this.car, 1, { car: true }); return true }
  async travel(x, y) {
    this.pause(true); this.driving = false; this.ride = null; this.guest = null; this.moving = true; try { await this.ready(x, y) } finally { this.moving = false } if (this.dead) return false
    const q = this.town.road(x, y) || this.town.road(x, y, r => r.kind < 11, 400); if (!q && !inPoly(this.meta.border, x, y)) return false
    const p = this.p; p.x = x; p.y = y; if (q && (q.d > 14 || this.town.inside(x, y, 1) || this.town.wet(x, y))) { p.x = q.x; p.y = q.y } p.ok = [p.x, p.y]; this.clear()
    const c = this.side(p.x, p.y); if (c) { p.x = c.x; p.y = c.y } this.parkNear(p.x + 6, p.y); if (this.s.stage === 5) { this.her.x = p.x + 1.5; this.her.y = p.y }
    this.unstick(p, .4); this.where(); this.store(); return true
  }
  // Тротуар рядом, если стоим на проезжей части
  side(x, y) { const q = this.town.road(x, y, r => r.kind <= 7, 30); if (!q || q.d > q.road.w / 2 + .4) return null; const l = Math.hypot(q.dx, q.dy) || 1; for (const e of [1, -1]) { const o = (q.road.w / 2 + 1.6) * e, s = { x: q.x - q.dy / l * o, y: q.y + q.dx / l * o }; if (!this.town.inside(s.x, s.y, .4) && !this.town.wet(s.x, s.y)) return s } return null }
  clear() { for (const c of [...this.traffic, ...this.peds]) this.root.remove(c.m); this.traffic = []; this.peds = [] }

  // ---------- машины и прохожие ----------
  enter(c, road, fwd) { c.road = road; c.fwd = fwd; c.n = road.p.length / 2; c.k = 0; c.side = c.walk ? (road.kind >= 8 ? c.lane * road.w * .3 : c.lane * (road.w / 2 + 1.5)) : road.one ? (c.lane - .5) * Math.max(0, road.w - 4.4) : road.kind <= 3 ? road.w * (.13 + c.lane * .22) : road.w * .24 }
  node(c, k) { const i = (c.fwd ? k : c.n - 1 - k) * 2; return [c.road.p[i], c.road.p[i + 1]] }
  go(c, d) {
    for (let g = 0; g < 12; g++) {
      if (c.k + 1 >= c.n) {
        const [x, y] = this.node(c, c.n - 1), ok = c.walk ? r => r.kind >= 3 && r.kind <= 9 : r => r.kind <= 5
        const next = this.town.ends(x, y).filter(([r, s]) => r !== c.road && ok(r) && (c.walk || !r.one || (r.one === 1) === s)).filter(([r, s]) => { const i = s ? 0 : r.p.length - 2, j = s ? 2 : r.p.length - 4; return Math.abs(turn(c.dir, Math.atan2(r.p[j + 1] - r.p[i + 1], r.p[j] - r.p[i]))) < 2.2 })
        if (!next.length) { if (!c.walk) return false; c.lane *= -1; this.enter(c, c.road, !c.fwd) } else { const [r, s] = next[Math.random() * next.length | 0]; this.enter(c, r, s) }
      }
      const [bx, by] = this.node(c, c.k + 1), L = Math.hypot(bx - c.x, by - c.y); if (L > .05) c.dir = Math.atan2(by - c.y, bx - c.x)
      if (d < L) { c.x += Math.cos(c.dir) * d; c.y += Math.sin(c.dir) * d; return true }
      d -= L; c.x = bx; c.y = by; c.k++
    }
    return true
  }
  spawn(walk) {
    const a = Math.random() * 6.283, R = walk ? 18 + Math.random() * 60 : 90 + Math.random() * 130, x = this.p.x + Math.cos(a) * R, y = this.p.y + Math.sin(a) * R
    const q = this.town.road(x, y, walk ? r => r.kind >= 3 && r.kind <= 9 : r => r.kind <= 5, walk ? 40 : 70); if (!q || Math.hypot(q.x - this.p.x, q.y - this.p.y) < (walk ? 14 : 70)) return
    const r = q.road, fwd = walk || !r.one ? Math.random() > .5 : r.one === 1, c = { walk, v: walk ? 1.2 + Math.random() * .5 : 6, top: walk ? 1.15 + Math.random() * .6 : { 1: 19, 2: 15, 3: 13, 4: 11, 5: 7 }[r.kind] * (.85 + Math.random() * .3), lane: walk ? (Math.random() > .5 ? 1 : -1) : Math.random(), honk: 0 }
    this.enter(c, r, fwd); let best = 1e9, at = 0
    for (let k = 0; k + 1 < c.n; k++) { const A = this.node(c, k), Z = this.node(c, k + 1), [px, py] = onSeg(...A, ...Z, q.x, q.y), d = Math.hypot(px - q.x, py - q.y); if (d < best) { best = d; at = k; c.x = px; c.y = py } }
    c.k = at; if (!this.go(c, .1)) return; c.a = c.dir; this.lay(c)
    const all = walk ? this.peds : this.traffic; if (all.some(o => Math.hypot(o.px - c.px, o.py - c.py) < (walk ? 2 : 9)) || (!walk && Math.hypot(c.px - this.car.x, c.py - this.car.y) < 9)) return
    c.m = walk ? M3.passer(this.M.skin) : M3.car(['sedan', 'sedan', 'sedan', 'small', 'van', 'suv'][Math.random() * 6 | 0], PAINTS[Math.random() * 8 | 0], this.M); this.root.add(c.m); all.push(c)
  }
  lay(c) { c.px = c.x - Math.sin(c.a) * c.side; c.py = c.y + Math.cos(c.a) * c.side }
  life(dt) {
    const p = this.p; this.next.car ??= 0; const low = this.q?.lvl > 1
    if (this.t > this.next.car) { this.next.car = this.t + .1; if (this.traffic.length < (low ? 8 : 16)) this.spawn(false); if (this.peds.length < (low ? 7 : 14)) this.spawn(true) }
    const cars = [...this.traffic.map(c => ({ x: c.px, y: c.py, c })), { x: this.car.x, y: this.car.y }, ...(this.driving || this.ride || this.guest ? [] : [{ x: p.x, y: p.y, me: true }]), ...this.busNow.map(b => ({ x: b.x, y: b.y, r: 5 }))]
    const keep = (list, far) => list.filter(c => { if (c.out || Math.hypot(c.px - p.x, c.py - p.y) > far) { this.root.remove(c.m); return false } return true })
    for (const c of this.traffic) {
      const L = 4 + c.v * .75, ax = Math.cos(c.a), ay = Math.sin(c.a); let gap = 99, me = false
      for (const o of cars) { if (o.c === c) continue; const dx = o.x - c.px, dy = o.y - c.py, f = dx * ax + dy * ay, s = Math.abs(dy * ax - dx * ay); if (f > .5 && f < L + 3 + (o.r || 0) && s < 1.75) { if (f < gap) { gap = f; me = o.me || !o.c } } }
      const aim = gap < 99 ? Math.max(0, (gap - 5.4) * .9) : c.top; c.v += (Math.min(c.top, aim) - c.v) * Math.min(1, dt * (aim < c.v ? 5 : .7)); if (c.v < .05) c.v = 0
      c.wait = c.v < .3 ? (c.wait || 0) + dt : 0; if (me && c.wait > 1.2 && this.t > c.honk) { sfx('horn'); c.honk = this.t + 7 }
      if (!this.go(c, c.v * dt) || c.wait > 25) c.out = true
      c.a += turn(c.a, c.dir) * Math.min(1, dt * (1.2 + c.v * .35)); this.lay(c); this.put(c.m, c.px, c.py, c.a)
    }
    for (const c of this.peds) {
      const d = Math.hypot(p.x - c.px, p.y - c.py), chat = c.talk > this.t, quick = this.driving && this.car.v > 2 && d < 6
      if (quick) { const s = Math.sign((c.px - p.x) * -Math.sin(this.car.a) + (c.py - p.y) * Math.cos(this.car.a)) || 1; c.jump = Math.min(4, (c.jump || 0) + dt * 9); c.js = s; if (!c.yell) { c.yell = 1; this.on.note('Прохожий: «Эй, аккуратнее!»') } } else c.jump = Math.max(0, (c.jump || 0) - dt)
      if (!chat) this.go(c, c.v * dt); c.a += turn(c.a, chat ? Math.atan2(p.y - c.py, p.x - c.px) : c.dir) * Math.min(1, dt * 6); this.lay(c)
      if (c.jump) { c.px += -Math.sin(this.car.a) * c.js * c.jump; c.py += Math.cos(this.car.a) * c.js * c.jump }
      this.put(c.m, c.px, c.py, c.a); M3.pose(c.m, chat ? 0 : c.v, dt, chat)
    }
    this.traffic = keep(this.traffic, 270); this.peds = keep(this.peds, 110)
  }

  // ---------- автобусы: ездят по расписанию, по настоящим улицам ----------
  initBuses() {
    this.lines = this.meta.buses.map(l => {
      const P = l.p, D = [0]; for (let i = 2; i < P.length; i += 2) D.push(D.at(-1) + Math.hypot(P[i] - P[i - 2], P[i + 1] - P[i - 1]))
      const A = [0]; for (let i = 1; i < l.s.length; i++) A.push(A[i - 1] + DWELL + (l.s[i][0] - l.s[i - 1][0]) / CRUISE + 4)
      return { ...l, D, A, total: A.at(-1) + DWELL, pool: [] }
    })
    this.stops = []
    this.lines.forEach((l, li) => l.s.forEach(([s, n], i) => { const q = this.on3(l, s); this.stops.push({ li, i, n: n || 'Остановка', x: q.x - q.dy * 9, y: q.y + q.dx * 9, q }) }))
    this.busNow = []
  }
  on3(l, s) { const D = l.D, P = l.p; let a = 0, b = D.length - 1; s = Math.max(0, Math.min(D[b], s)); while (b - a > 1) { const m = a + b >> 1; D[m] <= s ? a = m : b = m } const L = D[b] - D[a] || 1, t = (s - D[a]) / L, i = a * 2; return { x: P[i] + (P[i + 2] - P[i]) * t, y: P[i + 1] + (P[i + 3] - P[i + 1]) * t, dx: (P[i + 2] - P[i]) / L, dy: (P[i + 3] - P[i + 1]) / L } }
  // Где автобус через w секунд после выезда
  busAt(l, w) {
    let i = l.A.length - 1; while (i > 0 && l.A[i] > w) i--
    const u = w - l.A[i] - DWELL; if (u <= 0 || i === l.A.length - 1) return { s: l.s[i][0], i, stop: true, left: -u }
    const X = l.s[i + 1][0] - l.s[i][0], D = X / CRUISE + 4, v = CRUISE; return { s: l.s[i][0] + (u < 4 ? v * u * u / 8 : u < D - 4 ? v * (u - 2) : X - v * (D - u) ** 2 / 8), i, stop: false, left: D - u }
  }
  buses(dt) {
    this.busT = this.net ? this.net.clock() : this.busT + dt; const p = this.p; this.busNow = []
    this.lines.forEach((l, li) => {
      let used = 0
      for (let k = Math.ceil((this.busT - l.total) / HEAD); k <= this.busT / HEAD; k++) {
        const w = this.busT - k * HEAD, st = this.busAt(l, w), c = this.on3(l, st.s), mine = this.ride && this.ride.li === li && this.ride.k === k
        if (!mine && Math.hypot(c.x - p.x, c.y - p.y) > 330) continue
        const b = this.on3(l, st.s - 4), f = this.on3(l, st.s + 4), a = Math.atan2(f.y - b.y, f.x - b.x), o = 3.1, x = (b.x + f.x) / 2 - Math.sin(a) * o, y = (b.y + f.y) / 2 + Math.cos(a) * o
        const m = l.pool[used++] ??= (() => { const m = M3.bus(l.n, l.c, this.M); this.root.add(m); return m })(); m.visible = true; this.put(m, x, y, a); const q = { li, k, x, y, a, st, l, w }; this.busNow.push(q); if (mine) this.ride.b = q
      }
      for (; used < l.pool.length; used++) l.pool[used].visible = false
    })
  }
  eta(s) { const l = this.lines[s.li], a = l.A[s.i], k = Math.ceil((this.busT - a - DWELL + 3) / HEAD); return a + k * HEAD - this.busT }
  board(b) { if (this.s.money < FARE.bus) return this.on.note(`Проезд ${sum(FARE.bus)}. Не хватает, но можно подработать`); this.pay(-FARE.bus, `Автобус №${b.l.n}`); this.ride = { li: b.li, k: b.k, b }; this.yaw = b.a + 1.1; this.pitch = .02; sfx('car') }
  getOff() { const b = this.ride.b, s = this.stops.find(s => s.li === b.li && s.i === b.st.i); this.ride = null; this.p.x = s.x; this.p.y = s.y; this.p.ok = null; this.p.v = 0; if (this.s.stage === 5) { this.her.x = s.x + 1; this.her.y = s.y + 1 } this.unstick(this.p, .4); this.yaw = b.a; this.store() }

  // ---------- кадр ----------
  step(dt) {
    this.t += dt; uni.time.value = this.t; const p = this.p; if (!this.moving) this.town.stream(p.x, p.y, this.R)
    if (!this.paused) { this.s.hour = (this.s.hour + dt / 60) % 24; this.buses(dt); this.move(dt); this.life(dt); this.logic(dt) } else { this.busNow.length || this.buses(0) }
    if (this.net) { s_hour(this); this.net.step(dt) }
    this.draw(dt)
  }
  move(dt) {
    let ix = this.stick.x, iy = -this.stick.y; for (const k of this.keys) if (KEYS[k]) { ix += KEYS[k][0]; iy += KEYS[k][1] } const m = Math.hypot(ix, iy); if (m > 1) { ix /= m; iy /= m }
    const p = this.p, c = this.car; if (this.net?.frozen) ix = iy = 0
    if (this.guest) { const q = this.net.peers.get(this.guest); if (!q?.car) return this.leaveGuest(q); p.x = q.x; p.y = q.y; p.a = q.a; p.v = 0; p.ok = null; if (this.t - (this.looked || 0) > 1.4) this.yaw += turn(this.yaw, q.a) * Math.min(1, dt * 2.6); return }
    if (this.ride) { const b = this.ride.b; if (!b || !this.busNow.includes(b)) { this.ride.b = this.busNow.find(q => q.li === this.ride.li && q.k === this.ride.k) } const q = this.ride.b; if (!q) { this.ride = null; return } p.x = q.x; p.y = q.y; p.a = q.a; if (this.ride.a !== undefined) this.yaw += turn(this.ride.a, q.a); this.ride.a = q.a; if (q.st.i === q.l.s.length - 1 && q.st.left < 1.5) { this.on.note('Конечная. Просьба освободить салон'); this.getOff() } return }
    if (this.driving) {
      const K = M3.CARS[this.kind], brake = this.keys.has('Brake'), gas = Math.abs(iy) > .12 ? iy : 0, top = K.top * (c.v < 0 ? .25 : 1)
      if (brake) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 16 * dt); else if (gas) c.v += (Math.sign(gas) !== Math.sign(c.v) && Math.abs(c.v) > .5 ? 13 : K.acc * Math.max(0, 1 - Math.abs(c.v) / (top * Math.max(.3, Math.abs(gas))))) * Math.sign(gas) * dt
      else c.v -= c.v * .45 * dt + Math.sign(c.v) * Math.min(Math.abs(c.v), .5 * dt)
      this.steer = (this.steer || 0) + (ix * (this.stick.x ? Math.abs(ix) : 1) - (this.steer || 0)) * Math.min(1, dt * 5); const grip = 1 / (1 + Math.abs(c.v) * .055)
      c.a += this.steer * c.v * .3 * grip * dt * (brake && Math.abs(c.v) > 6 ? 1.5 : 1); c.x += Math.cos(c.a) * c.v * dt; c.y += Math.sin(c.a) * c.v * dt
      // Два круга: перед и зад машины
      let hit = false; for (const d of [K.l * .3, -K.l * .3]) { const o = { x: c.x + Math.cos(c.a) * d, y: c.y + Math.sin(c.a) * d, ok: c.ok && [c.ok[0] + Math.cos(c.a) * d, c.ok[1] + Math.sin(c.a) * d] }, x = o.x, y = o.y; if (this.collide(o, K.w / 2, { car: true })) { hit = true; c.x += o.x - x; c.y += o.y - y } else if (d < 0) c.ok = [c.x, c.y] }
      if (hit) { if (Math.abs(c.v) > 5) { sfx('bump'); this.shake = .3; if (this.job?.type === 'taxi' && this.job.step) { this.job.pay = Math.max(8000, this.job.pay - 3000); this.on.note('Пассажир: «Осторожно!» Оплата меньше на 3 000') } } c.v *= -.15 }
      p.x = c.x; p.y = c.y; p.a = c.a; p.v = Math.abs(c.v); p.ok = c.ok; engine(.16 + Math.min(1, Math.abs(c.v) / K.top) * .84)
      if (this.t - (this.looked || 0) > 1.4 && Math.abs(c.v) > 1) this.yaw += turn(this.yaw, c.v < -1 ? c.a + Math.PI : c.a) * Math.min(1, dt * 2.6)
    } else {
      const run = (this.keys.has('Run') || this.run) && this.s.energy > 2 && m > .5, aim = m > .08 ? Math.min(1, m) * (run ? 6.4 : 2.3) : 0; p.v += (aim - p.v) * Math.min(1, dt * 9)
      this.s.energy = Math.max(0, Math.min(100, this.s.energy + (run && aim ? -3.2 : 1.1) * dt)); if (this.s.energy <= 2 && this.run) { this.run = false; this.on.note('Устаёшь. Самса или чай вернут силы') }
      if (aim) { p.want = this.yaw + Math.atan2(ix, iy); p.a += turn(p.a, p.want) * Math.min(1, dt * 11); const f = Math.sin(this.me.userData.phase) > 0; if (f !== this.foot) { this.foot = f; sfx('step') } }
      if (p.v > .05) { p.x += Math.cos(p.want ?? p.a) * p.v * dt; p.y += Math.sin(p.want ?? p.a) * p.v * dt } this.collide(p, .38)
      // На телефоне камера сама плавно поворачивает за тобой
      if (this.stick.x && this.t - (this.looked || 0) > .8) this.yaw += this.stick.x * dt * .9
    }
  }
  leaveGuest(q) { this.guest = null; const p = this.p; if (q) { p.x = q.x - Math.sin(q.a) * 1.7; p.y = q.y + Math.cos(q.a) * 1.7 } p.v = 0; this.unstick(p, .4); this.store() }
  logic(dt) {
    const p = this.p, s = this.s
    if (s.stage === 5) { const h = this.her, d = dist(h, p); if (this.driving || this.ride || this.guest) { h.x = p.x; h.y = p.y; h.hide = true } else { h.hide = false; h.v = d > 2 ? Math.min(6.5, 1 + (d - 2) * 2) : 0; if (h.v) { h.a = Math.atan2(p.y - h.y, p.x - h.x); h.x += Math.cos(h.a) * h.v * dt; h.y += Math.sin(h.a) * h.v * dt; this.collide(h, .35) } if (d > 22) { h.x = p.x - Math.cos(p.a) * 2; h.y = p.y - Math.sin(p.a) * 2; this.unstick(h, .35) } } if (dist(p, this.TREE) < 17 && !this.driving && !this.ride && !this.guest) this.finale() }
    this.mem.forEach((o, i) => { if (!s.memories.includes(i) && !this.driving && !this.ride && !this.guest && dist(p, o) < 2.2) { s.memories = [...s.memories, i]; sfx('secret'); this.pay(10000); this.on.memory(i) } })
    this.work(dt); if (this.t > (this.next.where || 0)) this.where(); this.near = this.findNear(); this.shake = Math.max(0, (this.shake || 0) - dt); if (this.show) this.fireworks(dt)
    if (this.t > (this.next.save || 0)) { this.next.save = this.t + 5; this.store() } this.hud()
  }
  where() { this.next.where = this.t + .5; const { x, y } = this.p, n = this.town.road(x, y, r => r.name && r.kind <= 8, 55); this.place = [n?.road.name, this.meta.districts.find(d => inPoly(d.p, x, y))?.n].filter(Boolean).join(' · ') || 'Ташкент' }
  goals() {
    const together = this.net?.goals(); if (together) return together
    if (this.job) return this.job.at ? [this.job.at] : []; const { stage, items } = this.s
    if (stage === 0) return [this.npcs[0]]; if (stage === 1) return [this.HER]; if (stage === 5) return [this.TREE]
    const left = (this.collect[stage] || []).filter(q => !items.includes(q.id)); return left.length ? left : stage === 2 ? [this.HER] : stage === 4 ? [this.LOT] : []
  }
  hint() {
    const together = this.net?.hint(); if (together) return together
    const j = this.job; if (j) return j.text; const { stage } = this.s, set = this.collect[stage], n = set?.filter(q => this.s.items.includes(q.id)).length, full = set && n === set.length
    return ['Поговори с Дедом Морозом у ёлки', 'Мадина ждёт в Национальном парке, у озера', full ? 'Отнеси подарки Мадине в парк' : `Цветы с Алайского, кофе с Бродвея, игрушка из Magic City: ${n} из 3`, `Позови друзей: ${n} из 3`, full ? 'Отвези всё к Центральному парку' : `Собери всё для праздника: ${n} из 4`, 'Вместе к ёлке на сквере Амира Темура', 'Город твой: работай, катайся, ищи секреты'][stage]
  }

  // ---------- работа ----------
  spotNear(r0, r1, ok = r => r.kind >= 4 && r.kind <= 6) {
    for (let i = 0; i < 60; i++) { const a = Math.random() * 6.283, R = r0 + Math.random() * (r1 - r0), q = this.town.road(this.p.x + Math.cos(a) * R, this.p.y + Math.sin(a) * R, ok, 60); if (!q) continue; const s = this.side(q.x, q.y), d = s && dist(s, this.p); if (s && d > r0 * .7 && d < r1 * 1.2 && inPoly(this.meta.border, s.x, s.y)) return s }
    return null
  }
  hire(type) {
    if (this.job) return this.on.note('Сначала закончи текущий заказ'); if (this.ride) return this.on.note('Сначала выйди из автобуса')
    if (type === 'flyer') this.job = { type, n: 0, text: 'Раздай листовки прохожим: 0 из 8' }
    else {
      const at = type === 'taxi' ? this.spotNear(90, 330, r => r.kind >= 4 && r.kind <= 5) || this.spotNear(60, 500) : this.spotNear(70, 280); if (!at) return this.on.note('Рядом заказов нет. Попробуй на другой улице')
      const f = FOODS[Math.random() * FOODS.length | 0]; this.job = type === 'taxi' ? { type, step: 0, at, text: 'Подъедь к пассажиру на машине' } : { type, step: 0, at, food: f, text: `Забери ${f} в кафе` }
      at.m = M3.passer(this.M.skin); this.put(at.m, at.x, at.y, Math.atan2(this.p.y - at.y, this.p.x - at.x)); this.root.add(at.m)
    }
    sfx('talk'); this.hud()
  }
  quit(note = 'Заказ отменён') { if (this.job?.at?.m) this.root.remove(this.job.at.m); this.job = null; if (note) this.on.note(note); this.hud() }
  done(pay, why) { this.quit(''); this.s.jobs = (this.s.jobs || 0) + 1; this.pay(pay, why); sfx('win') }
  work(dt) {
    const j = this.job; if (!j) return
    if (j.t !== undefined) { j.t -= dt; if (j.type === 'food') j.text = j.t > 0 ? `Довези ${j.food}: ${Math.floor(j.t / 60)}:${String(Math.floor(j.t % 60)).padStart(2, '0')}` : `Довези ${j.food}: остывает, плата меньше` }
    if (j.type === 'taxi' && this.driving && this.car.v < 1.5 && dist(this.p, j.at) < 9) {
      if (!j.step) { const to = this.spotNear(450, 1100, r => r.kind >= 4 && r.kind <= 5) || this.spotNear(250, 800); if (!to) return this.quit('Пассажир передумал'); const d = dist(to, this.p); this.root.remove(j.at.m); Object.assign(j, { step: 1, at: to, pay: Math.round((18000 + d * 32) / 1000) * 1000, t: d / 7 + 25, text: 'Отвези пассажира' }); sfx('car'); this.on.note('Пассажир сел. Поехали!') }
      else this.done(j.pay + (j.t > 0 ? 7000 : 0), j.t > 0 ? 'Поездка и чаевые за скорость' : 'Поездка')
    }
  }
  give(q) {
    const j = this.job
    if (j.type === 'food' && !j.step) { const to = this.spotNear(220, 750); if (!to) return this.quit('Клиент отменил заказ'); const d = dist(to, this.p); this.root.remove(j.at.m); to.m = M3.passer(this.M.skin); this.put(to.m, to.x, to.y, 0); this.root.add(to.m); Object.assign(j, { step: 1, at: to, pay: Math.round((9000 + d * 26) / 1000) * 1000, t: d / 2.6 + 45 }); sfx('pickup'); this.on.note(`Вези ${j.food} клиенту`) }
    else if (j.type === 'food') this.done(j.t > 0 ? j.pay : Math.round(j.pay / 2000) * 1000, j.t > 0 ? 'Доставка вовремя' : 'Доставка с опозданием')
    else if (q) { q.talk = this.t + 1.6; q.got = true; j.n++; sfx('pickup'); j.text = `Раздай листовки прохожим: ${j.n} из 8`; if (j.n >= 8) this.done(24000, 'Листовки розданы') }
  }
  buy(kind) { const k = M3.CARS[kind]; if (!this.s.cars.includes(kind)) { if (this.s.money < k.price) return this.on.note(`Не хватает ${sum(k.price - this.s.money)}`); this.s.cars = [...this.s.cars, kind]; this.pay(-k.price, k.name); sfx('win') } this.s.ride = kind; this.myCar(); this.call() }
  color(c) { this.s.paint = { ...this.s.paint, [this.s.ride]: c }; this.myCar(); this.store() }
  call() { if (this.driving || this.ride || this.guest) return; this.on.note(this.parkNear(this.p.x, this.p.y) ? 'Машина стоит рядом с тобой' : 'Сюда машина не проедет'); this.store() }

  // ---------- действия ----------
  findNear() {
    if (this.ride) { const b = this.ride.b; return b.st.stop ? { label: 'Выйти', do: () => this.getOff() } : this.net ? null : { label: 'Быстрее до остановки', do: () => { this.busT += Math.max(0, b.st.left - 3.2) } } }
    if (this.driving) return Math.abs(this.car.v) < 3 ? { label: 'Выйти', do: () => this.exitCar() } : null
    if (this.guest) { const q = this.net.peers.get(this.guest); return q && Math.abs(q.v) < 3 ? { label: 'Выйти', do: () => this.leaveGuest(q) } : null }
    const { stage, items } = this.s, l = [], p = this.p, add = (o, label, fn, r = 2.8) => { const d = dist(p, o); if (d < r) l.push({ d, label, do: fn }) }
    for (const n of this.npcs) add(n, 'Поговорить', () => this.chat(n)); if (stage !== 5) add(this.her, 'Поговорить', () => this.chatHer())
    for (const q of this.collect[stage] || []) if (!items.includes(q.id)) add(q, q.label, () => this.take(q), 3.2)
    if (stage === 4 && this.collect[4].every(q => items.includes(q.id))) add(this.LOT, 'Украсить', () => this.build(), 7)
    for (const s of this.secrets) add(s, s.label, () => this.secret(s)); for (const m of this.meta.metro) add(m, 'Спуститься в метро', () => this.on.metro(m), 5)
    for (const k of this.kiosks) if (k.set) add(k, `Самса и чай · ${sum(FARE.food)}`, () => this.eat(), 3.6)
    const j = this.job; if (j?.type === 'food') add(j.at, j.step ? 'Отдать заказ' : 'Забрать заказ', () => this.give(), 3.4)
    if (j?.type === 'flyer') for (const q of this.peds) if (!q.got) add({ x: q.px, y: q.py }, 'Дать листовку', () => this.give(q), 3)
    for (const b of this.busNow) if (b.st.stop && b.st.left > .6 && b.st.i < b.l.s.length - 1) add({ x: b.x - Math.sin(b.a) * 2, y: b.y + Math.cos(b.a) * 2 }, `Сесть в №${b.l.n} · ${sum(FARE.bus)}`, () => this.board(b), 9)
    if (!l.length) for (const s of this.stops) if (s.i < this.lines[s.li].s.length - 1) add(s, 'Расписание автобусов', () => this.on.bus(this.board4(s)), 5)
    this.net?.near(add)
    add(this.car, 'Сесть в машину', () => { this.driving = true; this.car.v = 0; this.yaw = this.car.a; this.looked = 0; this.pitch = .1; sfx('car') }, 3.4)
    if (!l.length) for (const q of this.peds) add({ x: q.px, y: q.py }, 'Поздороваться', () => { q.talk = this.t + 2.6; sfx('talk'); this.on.note(`Прохожий: «${HI[Math.random() * HI.length | 0]}»`) }, 2)
    return l.sort((a, b) => a.d - b.d)[0] || null
  }
  act() { if (!this.paused) this.near?.do() }
  board4(s) { return { n: s.n, list: this.stops.filter(o => dist(o, s) < 45 && o.i < this.lines[o.li].s.length - 1).map(o => { const l = this.lines[o.li]; return { num: l.n, c: l.c, to: this.ends4(l), next: [...new Set(l.s.slice(o.i + 1).map(x => x[1]).filter(Boolean))].slice(0, 3), eta: Math.max(0, this.eta(o)), wait: () => { if (this.net) return this.on.note(`№${l.n} будет через ${Math.round(Math.max(0, this.eta(o)))} с`); this.busT += Math.max(0, this.eta(o) - 6); this.on.note(`№${l.n} подъезжает`) } } }).sort((a, b) => a.eta - b.eta) } }
  ends4(l) { const e = l.p.slice(-2); let b = null; for (const [k, n] of Object.entries({ chorsu: 'Чорсу', central: 'Центральный парк', square: 'Сквер Амира Темура', vokzal: 'Вокзал', yunusobod: 'Юнусабад', airport: 'Аэропорт', novza: 'Новза', sergeli: 'Сергели', newtash: 'Янги Ташкент', compass: 'Compass', victory: 'Парк Победы' })) { const s = this.meta.spots[k], d = Math.hypot(s.x - e[0], s.y - e[1]); if (!b || d < b[0]) b = [d, n] } return b[1] }
  eat() { if (this.s.money < FARE.food) return this.on.note('Не хватает денег. Открой телефон, там есть работа'); this.pay(-FARE.food, 'Самса горячая, силы вернулись'); this.s.energy = 100; sfx('pickup') }
  exitCar() { this.driving = false; engine(0); const c = this.car; c.v = 0; const K = M3.CARS[this.kind], o = K.w / 2 + .6; this.p.x = c.x + Math.sin(c.a) * o; this.p.y = c.y - Math.cos(c.a) * o; this.p.v = 0; this.p.ok = c.ok; this.unstick(this.p, .4); if (this.s.stage === 5) { this.her.x = c.x - Math.sin(c.a) * o; this.her.y = c.y + Math.cos(c.a) * o } this.store() }
  setStage(n) { this.s.stage = n; sfx('win'); if (n > 1) this.pay(30000); this.store(); this.hud() }
  chat(n) {
    if (n.id === 'santa' && this.s.stage === 0) return this.on.dialog(n.name, ['Наконец-то! Новый год на носу, а твои друзья по всему Ташкенту разбежались.', 'Собери всех вместе у этой ёлки. Пять заданий, за каждое заплачу.', 'Начни с Национального парка, там у озера ждёт Мадина. Твоя машина через дорогу. А если нужны деньги, открой телефон: там работа.'], () => this.setStage(1))
    const i = this.talk[n.id] || 0; this.talk[n.id] = (i + 1) % n.lines.length; this.on.dialog(n.name, n.lines[i])
  }
  chatHer() {
    const { stage, items } = this.s, her = 'Мадина'
    if (stage === 0) return this.on.dialog(her, ['Привет! Кажется, сначала с тобой хотел поговорить Дед Мороз. Он у ёлки на сквере.'])
    if (stage === 1) return this.on.dialog(her, ['Привет! Я уже начала думать, что праздник отменили.', 'Нужны подарки: цветы, кофе на всех и что-нибудь плюшевое. Справишься?'], () => this.setStage(2))
    if (stage === 2 && this.collect[2].every(q => items.includes(q.id))) return this.on.dialog(her, ['Цветы, кофе и… медведь? С сорок седьмой попытки? Герой.', 'Теперь зови наших: Санжар у цирка, Диля в Tashkent City, Бек на Анхоре.'], () => this.setStage(3))
    this.on.dialog(her, [{ 2: 'Цветы на Алайском базаре, кофе на Бродвее, игрушка в Magic City.', 3: 'Санжар у цирка, Диля в Tashkent City, Бек на Анхоре. Я подожду, у меня кофе.', 4: 'Гирлянда, торт, самса, мандарины. Потом всё к Центральному парку.' }[stage] ?? 'Хороший у нас город. И компания хорошая.'])
  }
  take(q) {
    const done = () => { this.s.items = [...this.s.items, q.id]; sfx('pickup'); if (this.s.stage === 3 && this.collect[3].every(x => this.s.items.includes(x.id))) { this.setStage(4); this.on.dialog('Чат With friendS', ['Все в сборе! Санжар даже вышел из дома.', 'Осталось подготовить праздник: гирлянда, торт, самса и мандарины. Точки на карте.']) } this.store(); this.hud() }
    q.say ? this.on.dialog(q.who, q.say, done) : done()
  }
  build() { this.setStage(5); this.her.x = this.LOT.x + 1.5; this.her.y = this.LOT.y + 1; this.unstick(this.her, .35); this.on.dialog('Мадина', ['Смотри, как красиво вышло. Это теперь наш штаб.', 'Поехали к ёлке на сквере, все уже там!']) }
  finale() { this.s.stage = 6; this.pay(100000); this.show = true; sfx('win'); this.hud(); this.on.finale() }
  secret(s) { this.on.dialog(s.who, s.say, () => { if (this.s.secrets.includes(s.id)) return; this.s.secrets = [...this.s.secrets, s.id]; sfx('secret'); this.pay(15000, 'Секрет найден'); this.hud() }) }
  hud() {
    const s = this.s, b = this.ride?.b, min = Math.floor((s.hour % 1) * 6) * 10, h = { stage: s.stage, hint: this.hint(), coop: this.net?.task ? spec(this.net.task.id).name : '', job: this.job ? JOBS[this.job.type][0] : '', place: b ? `${b.st.stop ? 'Остановка' : 'Следующая'}: ${b.l.s[b.st.stop ? b.st.i : b.st.i + 1]?.[1] || 'по пути'}` : this.place, memories: s.memories.length, secrets: s.secrets.length, act: this.near?.label || '', speed: this.driving ? Math.round(Math.abs(this.car.v) * 3.6) : null, money: s.money, energy: Math.round(s.energy / 5) * 5, clock: `${String(Math.floor(s.hour)).padStart(2, '0')}:${String(min).padStart(2, '0')}`, run: this.run, ride: b?.l.n || '' }
    const k = JSON.stringify(h); if (k !== this.hudKey) { this.hudKey = k; this.on.hud(h) }
  }

  // ---------- рисование ----------
  fireworks(dt) { if (Math.random() < dt * 2) { const a = Math.random() * 6.283, d = 25 + Math.random() * 45, c = new T.Color(['#4fc3ff', '#b56bff', '#ffd27a', '#ff7ad1', '#ffffff'][Math.random() * 5 | 0]); for (let i = 0; i < 70; i++) { const q = new T.Vector3().randomDirection().multiplyScalar(9 + Math.random() * 5); this.sparks.push({ x: this.p.x + Math.cos(a) * d, y: 34 + Math.random() * .1, z: this.p.y + Math.sin(a) * d, v: q, l: 1.7, c }) } sfx('boom') } }
  draw(dt) {
    const { p, s, M } = this, ox = Math.round(p.x / 400) * 400, oy = Math.round(p.y / 400) * 400; this.root.position.set(-ox, 0, -oy)
    const inside = this.ride?.b, H = { x: p.x - ox, z: p.y - oy }
    if (this.sky.set(s.hour, H)) M3.setEnv(M, this.sky.env); const n = uni.night.value; M.pool.opacity = n * .62; M.lampHead.color.set('#8f9398').lerp(new T.Color('#ffd9a0').multiplyScalar(1.5), n); M3.carLights(n)
    // Герой и камера
    this.me.visible = !this.driving && !this.guest && !inside && !this.first; if (!this.driving && !inside) { this.put(this.me, p.x, p.y, p.a); M3.pose(this.me, this.paused ? 0 : p.v, dt) }
    const c = this.car, g = this.carM; this.put(g, c.x, c.y, c.a); g.visible = !(this.driving && this.first); if (this.driving) { for (const [h, w, front] of g.userData.wheels) { w.rotation.x += c.v * dt / .3; if (front) h.rotation.y = -(this.steer || 0) * .45 } g.rotation.z = (this.steer || 0) * Math.min(.05, Math.abs(c.v) * .002) }
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch); let x, y, h
    if (inside) { const b = inside; x = b.x - Math.sin(b.a) * .72 + Math.cos(b.a) * -1.5; y = b.y + Math.cos(b.a) * .72 + Math.sin(b.a) * -1.5; h = 1.92 }
    else if (this.first) { h = this.driving || this.guest ? 1.32 : 1.66 + (p.v > .3 ? Math.sin(this.me.userData.phase * 2) * .025 : 0); x = p.x + (this.driving ? Math.cos(c.a) * .5 : 0); y = p.y + (this.driving ? Math.sin(c.a) * .5 : 0) }
    else {
      const auto = this.driving || this.guest, D = auto ? 6.6 + (this.guest ? 1 : Math.min(3, Math.abs(c.v) * .07)) : 3.5, base = auto ? 1.5 : 1.6, sh = auto ? 0 : .5, tx = p.x - sy * sh, ty = p.y + cy * sh, dx = -cy * cp * D, dy = -sy * cp * D, dh = Math.max(-base + .35, sp * D + (auto ? .9 : .2))
      const k = Math.max(.14, this.town.sight(tx, ty, base, tx + dx, ty + dy, base + dh) - .07); this.zoom = k < (this.zoom ?? 1) ? k : Math.min(k, (this.zoom ?? 1) + dt * 1.6); x = tx + dx * this.zoom; y = ty + dy * this.zoom; h = base + dh * this.zoom
    }
    const q = this.shake ? (Math.random() - .5) * this.shake * .4 : 0; this.cam.position.set(x - ox + q, h + q, y - oy); this.cam.lookAt(x - ox + cy * cp * 10, h + q - sp * 10, y - oy + sy * cp * 10)
    const on = this.driving && n > .25; this.beam.intensity = on ? 160 * n : 0; if (on) { this.beam.position.set(c.x - ox + Math.cos(c.a) * 2, .9, c.y - oy + Math.sin(c.a) * 2); this.beam.target.position.set(c.x - ox + Math.cos(c.a) * 22, 0, c.y - oy + Math.sin(c.a) * 22) }
    // Люди и предметы появляются только рядом
    for (const [o, m] of this.people) { const d = dist(o, p), is3 = this.collect[3].includes(o); m.visible = d < 130 && !o.hide && !(is3 && s.stage !== 3 && s.stage < 6) && !(is3 && s.stage === 3 && s.items.includes(o.id)); if (!m.visible) continue; if (o !== this.her && d < 12) o.a += turn(o.a, Math.atan2(p.y - o.y, p.x - o.x)) * Math.min(1, dt * 5); if (o === this.her && s.stage !== 5 && d < 12) o.a = Math.atan2(p.y - o.y, p.x - o.x); this.put(m, is3 && s.stage === 6 ? this.TREE.x + 8 + this.collect[3].indexOf(o) * 1.4 : o.x, is3 && s.stage === 6 ? this.TREE.y + 7 : o.y, o.a); M3.pose(m, o.v || 0, dt, d < 5 && !o.v) }
    for (const t of this.things) {
      const o = t.o, d = dist(o, p), vis = d < 160 && !(o.mem !== undefined && s.memories.includes(o.mem)) && !(o.need && (s.stage !== o.need || s.items.includes(o.id)))
      if (vis && t.make && !t.mesh) this.install(t); if (t.mesh) { t.mesh.visible = vis; if (o.mem !== undefined || o.need) { t.mesh.rotation.y = this.t * 1.4; t.mesh.position.y = t.h + Math.sin(this.t * 2) * .08 } }
    }
    for (const st of this.stops) if (!st.m && Math.hypot(st.x - p.x, st.y - p.y) < 170) this.installStop(st)
    this.hub.visible = s.stage >= 5; this.tree.userData.bulbs.forEach((b, i) => { b.material.color.setScalar(1).lerp(new T.Color(['#ff3b30', '#ffd23d', '#34c8ff', '#ff5fb0', '#7dff7a'][i]), .85).multiplyScalar(Math.sin(this.t * 3 + i * 1.3) > 0 ? 1.5 : .35) })
    const goals = this.goals(); this.beacons.forEach((b, i) => { const o = goals[i]; b.visible = !!o; if (o) { const d = dist(o, p), k = d > 600 ? 600 / d : 1; b.position.set(p.x + (o.x - p.x) * k, 0, p.y + (o.y - p.y) * k); const w = Math.max(.5, Math.min(5, d / 60)); b.scale.set(w, d > 60 ? 2 : .5, w); b.material.opacity = d < 4 ? .06 : .2 } })
    if (this.t > (this.next.signs || 0)) { this.next.signs = this.t + .7; this.signs() }
    if (this.sparks.length || this.lit) { const P = this.fire.geometry.attributes.position, C = this.fire.geometry.attributes.color; this.sparks = this.sparks.filter(k => (k.l -= dt) > 0).slice(-500); this.sparks.forEach((k, i) => { k.v.y -= 5 * dt; k.v.multiplyScalar(1 - dt * .9); k.x += k.v.x * dt; k.y += k.v.y * dt; k.z += k.v.z * dt; P.setXYZ(i, k.x, k.y, k.z); const l = Math.min(1, k.l) * 2; C.setXYZ(i, k.c.r * l, k.c.g * l, k.c.b * l) }); P.needsUpdate = C.needsUpdate = true; this.fire.geometry.setDrawRange(0, this.sparks.length); this.lit = this.sparks.length > 0 }
    this.r.render(this.scene, this.cam)
  }
  // Киоск и вход в метро ставим сбоку от дороги, а не поперёк
  install(t) {
    const o = t.o, off = t.gate ? 0 : o.off; let best = { x: o.x, y: o.y, a: 0 }
    if (this.town.road(o.x, o.y, () => true, 40)) for (const r of [off, off + 5, off + 11, off + 18]) { let ok = false; for (let i = 0; i < 12; i++) { const a = i * .5236 + .3, x = o.x + Math.cos(a) * (r + (t.gate ? 5 : 0)), y = o.y + Math.sin(a) * (r + (t.gate ? 5 : 0)), q = this.town.road(x, y, () => true, 40), pad = t.gate ? 3.2 : 2.3; if (q && q.d > q.road.w / 2 + pad && !this.town.inside(x, y, pad) && !this.town.wet(x, y)) { best = { x, y, a: Math.atan2(q.y - y, q.x - x) }; ok = true; break } } if (ok) break }
    if (t.gate) { o.x = best.x + Math.cos(best.a) * 4; o.y = best.y + Math.sin(best.a) * 4 } else { o.x = best.x + Math.cos(best.a) * 2.2; o.y = best.y + Math.sin(best.a) * 2.2; o.set = true }
    t.mesh = t.make(); this.put(t.mesh, best.x, best.y, best.a); this.root.add(t.mesh)
  }
  installStop(st) {
    if (![...this.town.cells.values()].some(c => c.ready && st.x >= c.x && st.x < c.x + 1000 && st.y >= c.y && st.y < c.y + 1000)) return
    const twin = this.stops.find(o => o !== st && o.m && Math.hypot(o.q.x - st.q.x, o.q.y - st.q.y) < 14 && o.q.dx * st.q.dx + o.q.dy * st.q.dy > .7); if (twin) { st.x = twin.x; st.y = twin.y; st.m = twin.m; return }
    const q = st.q, r = this.town.road(q.x, q.y, r => r.kind <= 5, 25); for (let o = (r?.road.w || 12) / 2 + 2; o < 24; o += 1.5) { const x = q.x - q.dy * o, y = q.y + q.dx * o, w = this.town.road(x, y, r => r.kind <= 7, 25); if ((!w || w.d > w.road.w / 2 + 1.4) && !this.town.inside(x, y, 1.6)) { st.x = x; st.y = y; break } }
    const lines = [...new Set(this.stops.filter(o => Math.hypot(o.q.x - q.x, o.q.y - q.y) < 14).map(o => this.lines[o.li].n))].join(', '); st.m = M3.stopShelter(st.n, lines, this.M); this.put(st.m, st.x, st.y, Math.atan2(-q.dx, q.dy)); this.root.add(st.m)
  }
  signs() {
    this.sg ??= new Map(); const near = []; for (const c of this.town.cells.values()) if (c.ready) for (const o of c.signs) { const d = dist(o, this.p); if (d < 150) near.push([d, o]) } near.sort((a, b) => a[0] - b[0]); const keep = new Set(near.slice(0, 16).map(n => n[1]))
    for (const [o, m] of this.sg) if (!keep.has(o)) { this.root.remove(m); m.geometry.dispose(); m.material.dispose(); this.sg.delete(o) }
    for (const o of keep) if (!this.sg.has(o)) { const w = Math.min(o.w * .8, Math.max(3, o.n.length * .5)), bg = ['#1d3f7a', '#7a1f24', '#175a43', '#23262b', '#8a5a14'][o.n.length % 5], m = new T.Mesh(new T.PlaneGeometry(w, w / 7), new T.MeshBasicMaterial({ map: label(o.n, { bg, w: 896, h: 128, size: 78, round: 10 }) })); m.position.set(o.x, o.h, o.y); m.rotation.y = Math.atan2(o.nx, o.nz); this.root.add(m); this.sg.set(o, m) }
  }
  map(cv, img) {
    const g = cv.getContext('2d'), { width: w, height: h } = cv, k = w / 900, s = img.width / this.meta.W, p = this.p; g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#0c1433'; g.fillRect(0, 0, w, h); g.imageSmoothingEnabled = true
    g.drawImage(img, (p.x - 450) * s, (p.y - h / k / 2) * s, 900 * s, h / k * s, 0, 0, w, h)
    const dot = (o, r, c) => { const x = Math.max(r, Math.min(w - r, (o.x - p.x) * k + w / 2)), y = Math.max(r, Math.min(h - r, (o.y - p.y) * k + h / 2)); g.fillStyle = '#04050d'; g.beginPath(); g.arc(x, y, r + 2, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill() }
    for (const st of this.stops) if (Math.abs(st.x - p.x) < 440 && Math.abs(st.y - p.y) < 350) dot(st, 4, '#3ddc84'); if (!this.driving) dot(this.car, 5, '#1f9dff'); for (const o of this.goals()) dot(o, 8, '#ffd23d'); if (this.net) for (const q of this.net.peers.values()) dot(q, 6, '#ff7ad1')
    g.translate(w / 2, h / 2); g.rotate(this.yaw); g.fillStyle = '#fff'; g.strokeStyle = '#04050d'; g.lineWidth = 3; g.beginPath(); g.moveTo(13, 0); g.lineTo(-9, -9); g.lineTo(-4, 0); g.lineTo(-9, 9); g.closePath(); g.stroke(); g.fill()
  }
  // Стрелка на экране, когда цель не видна
  bearing() { const l = this.goals(); if (!l.length) return null; const o = l.reduce((a, b) => dist(a, this.p) < dist(b, this.p) ? a : b), d = dist(o, this.p); return { a: turn(this.yaw, Math.atan2(o.y - this.p.y, o.x - this.p.x)), d } }
}
