// Спрайты города: люди, машины, ёлки, предметы. Всё рисуется кодом.
import { cover } from '../gift.js'

export const TAU = Math.PI * 2
export const FONT = '"Russo One", sans-serif'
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

export class Art {
  light(x, y, r, color, a = 1) {
    const g = this.g
    g.globalCompositeOperation = 'lighter'; g.globalAlpha = a
    g.drawImage(glow(color), x - r, y - r, r * 2, r * 2)
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1
  }
  seen(x, y, m = 80) { const v = this.view; return x > v.x - m && x < v.x + v.w + m && y > v.y - m && y < v.y + v.h + m }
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
    if (id === 'plov') { this.light(0, 0, 70, '#ffb45e'); c(0, 0, 25, '#20222e'); c(0, 0, 21, '#f2b14a'); for (let i = 0; i < 14; i++) c(Math.cos(i * 2.4) * (4 + i), Math.sin(i * 2.4) * (4 + i), 2.6, i % 3 ? '#ff7a2b' : '#7a3b1c') }
    if (id === 'plane') { this.light(0, 0, 110, '#9fd2ff'); g.fillStyle = '#f2f6ff'; g.beginPath(); g.ellipse(0, 0, 9, 44, 0, 0, TAU); g.fill(); g.fillStyle = '#7fb8ff'; g.beginPath(); g.moveTo(0, -12); g.lineTo(46, 14); g.lineTo(46, 22); g.lineTo(0, 8); g.lineTo(-46, 22); g.lineTo(-46, 14); g.fill(); g.beginPath(); g.moveTo(0, 28); g.lineTo(17, 42); g.lineTo(-17, 42); g.fill() }
    if (id === 'stash') { g.fillStyle = '#a77445'; g.fillRect(-17, -13, 34, 26); g.fillStyle = '#c99762'; g.fillRect(-17, -13, 34, 8); g.fillStyle = '#e9d2a8'; g.fillRect(-4, -13, 8, 26) }
  }
  person(n) {
    const { g } = this, s = n.walk ? Math.sin(n.walk) * 6 : 0
    g.fillStyle = '#0006'; g.beginPath(); g.ellipse(n.x + 4, n.y + 7, 17, 13, 0, 0, TAU); g.fill()
    g.save(); g.translate(n.x, n.y); g.scale(.85, .85); g.rotate(n.a)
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
    if (on) { this.light(c.x + Math.cos(c.a) * 78, c.y + Math.sin(c.a) * 78, 75, '#ffeeb0', .7); this.light(c.x, c.y, 70, c.c, .5) }
    g.save(); g.translate(c.x, c.y); g.scale(.78, .78); g.rotate(c.a)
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
  tag(text, x, y, color = '#fff') {
    const { g } = this
    g.font = `15px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 5; g.strokeStyle = '#04050dcc'; g.lineJoin = 'round'
    g.strokeText(text, x, y); g.fillStyle = color; g.fillText(text, x, y)
  }
}
