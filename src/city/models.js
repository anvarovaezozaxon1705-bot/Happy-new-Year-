// Люди, машины, автобусы и мелочи города. Собраны из простых форм кодом.
import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { label } from './look.js'
const c3 = h => new T.Color(h)
function paint(g, color, bone) {
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv'); g.deleteAttribute('uv1')
  const n = g.attributes.position.count, c = c3(color), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); g.setAttribute('color', new T.BufferAttribute(a, 3))
  if (bone !== undefined) { const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4); for (let i = 0; i < n; i++) { si[i * 4] = bone; sw[i * 4] = 1 } g.setAttribute('skinIndex', new T.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4)) }
  return g
}
const box = (w, h, d, x, y, z, c, b) => paint(new T.BoxGeometry(w, h, d).translate(x, y, z), c, b)
const ball = (r, x, y, z, c, b, sx = 1, sy = 1, sz = 1, seg = 14) => paint(new T.SphereGeometry(r, seg, 10).scale(sx, sy, sz).translate(x, y, z), c, b)
const pipe = (r0, r1, h, x, y, z, c, b, seg = 10) => paint(new T.CylinderGeometry(r0, r1, h, seg).translate(x, y, z), c, b)
const lathe = (pts, sx, sz, c, b) => paint(new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 16).scale(sx, 1, sz), c, b)
export const merge = l => mergeGeometries(l)

// ---------- человек: 11 костей ----------
const J = [[0, .95, 0, -1], [0, .22, 0, 0], [0, .34, 0, 1], [.178, .265, 0, 1], [0, -.29, 0, 3], [-.178, .265, 0, 1], [0, -.29, 0, 5], [.095, -.02, 0, 0], [0, -.43, 0, 7], [-.095, -.02, 0, 0], [0, -.43, 0, 9]]
const abs = i => { let p = [0, 0, 0]; while (i >= 0) { p = [p[0] + J[i][0], p[1] + J[i][1], p[2] + J[i][2]]; i = J[i][3] } return p }
const geos = new Map()
export function person({ top = '#28466e', legs = '#2b3140', skin = '#d9a883', hair = '#1d1613', shoes = '#ece9e4', girl = false, hat = null, beard = false, bag = null } = {}, mat) {
  const key = [top, legs, skin, hair, shoes, girl, hat, beard, bag].join()
  if (!geos.has(key)) {
    const g = [], P = J.map((_, i) => abs(i)), dark = '#' + c3(top).multiplyScalar(.7).getHexString()
    // Куртка: таз, грудь, воротник
    g.push(lathe([[0, .84], [.166, .85], [.174, .95], [.16, 1.08], [.172, 1.22], [.185, 1.34], [.17, 1.41], [.12, 1.455], [.065, 1.485], [0, 1.49]], girl ? .9 : 1.06, .68, top, 1))
    g.push(lathe([[0, .8], [.15, .81], [.16, .87], [.15, .93], [0, .94]], girl ? 1 : 1.06, .72, girl ? top : legs, 0))
    if (girl) g.push(lathe([[.2, .58], [.19, .7], [.165, .95], [.15, 1.0]], 1, .8, top, 0))
    g.push(box(.012, .5, .02, 0, 1.17, .118, dark, 1), lathe([[.085, 1.42], [.09, 1.47], [.075, 1.51]], 1, .9, dark, 1))
    // Голова и лицо
    g.push(pipe(.052, .058, .12, 0, 1.5, 0, skin, 2), ball(.105, 0, 1.635, .005, skin, 2, .86, 1.16, .98, 18), ball(.018, 0, 1.625, .107, skin, 2, .8, 1.5, 1))
    for (const s of [-1, 1]) { g.push(ball(.015, s * .036, 1.652, .087, '#fbfaf6', 2), ball(.0085, s * .036, 1.652, .099, '#2a1b12', 2), box(.034, .007, .012, s * .036, 1.678, .094, hair, 2), ball(.022, s * .092, 1.635, 0, skin, 2, .5, 1.2, .8)) }
    g.push(box(.042, .008, .01, 0, 1.578, .094, girl ? '#b0484f' : '#a8685a', 2))
    if (beard) g.push(ball(.1, 0, 1.56, .045, hair, 2, .8, 1.15, .7))
    if (hat) g.push(ball(.112, 0, 1.7, -.004, hat, 2, .92, .82, 1.02), pipe(.108, .108, .045, 0, 1.703, 0, '#f3f0ea', 2, 16), ball(.03, 0, 1.79, 0, '#f3f0ea', 2))
    else g.push(paint(new T.SphereGeometry(.114, 20, 12, 0, Math.PI * 2, 0, 1.78).scale(.92, 1.14, 1.04).rotateX(-.5).translate(0, 1.648, -.01), hair, 2))
    if (girl) g.push(ball(.1, 0, 1.55, -.05, hair, 2, .95, 1.7, .6))
    if (bag) g.push(box(.4, .42, .3, 0, 1.24, -.27, bag, 1), box(.402, .05, .302, 0, 1.36, -.27, '#ffffff', 1))
    for (const [a, s] of [[3, 1], [5, -1]]) {
      const [x, y] = P[a], y2 = P[a + 1][1]
      g.push(ball(.06, x - s * .006, y - .012, 0, top, a), pipe(.057, .05, .29, x, y - .145, 0, top, a), ball(.05, x, y2, 0, top, a + 1), pipe(.049, .038, .24, x, y2 - .12, 0, top, a + 1), pipe(.03, .028, .05, x, y2 - .25, 0, skin, a + 1), ball(.042, x, y2 - .3, .006, skin, a + 1, .62, 1.25, .95))
    }
    for (const a of [7, 9]) {
      const [x, y] = P[a], y2 = P[a + 1][1]
      g.push(ball(.082, x, y, 0, legs, a), pipe(.084, .062, .44, x, y - .21, 0, legs, a), ball(.062, x, y2, 0, legs, a + 1), pipe(.061, .047, .4, x, y2 - .2, 0, legs, a + 1), box(.085, .06, .13, x, y2 - .455, 0, shoes, a + 1), ball(.05, x, y2 - .455, .085, shoes, a + 1, .88, .7, 1.7), box(.09, .02, .25, x, y2 - .485, .035, '#3a3a3c', a + 1))
    }
    geos.set(key, merge(g))
  }
  const bones = J.map(([x, y, z]) => { const b = new T.Bone(); b.position.set(x, y, z); return b }); J.forEach((j, i) => j[3] >= 0 && bones[j[3]].add(bones[i]))
  const m = new T.SkinnedMesh(geos.get(key), mat); m.add(bones[0]); m.updateMatrixWorld(true); m.bind(new T.Skeleton(bones)); m.castShadow = true; m.frustumCulled = false
  m.userData = { bones, phase: Math.random() * 6 }
  return m
}
// v — скорость м/с, dt — шаг. Походка, бег, ожидание.
export function pose(m, v, dt, talk) {
  const u = m.userData, b = u.bones, run = Math.max(0, Math.min(1, (v - 2.2) / 2.5)), k = Math.min(1, v / 1.1); u.phase += dt * (v > .1 ? 3.4 + v * 1.65 : 1.2)
  const s = Math.sin(u.phase), c = Math.cos(u.phase), A = k * (.44 + run * .42)
  b[0].position.y = .95 + (k ? Math.abs(c) * .03 * k * (1 + run) - .02 * k : Math.sin(u.phase) * .003); b[0].rotation.y = s * .07 * k; b[1].rotation.set(.02 + run * .16, -s * .13 * k, 0); b[2].rotation.x = -run * .1
  const leg = (h, q, ss, cc) => { b[h].rotation.x = -ss * A; b[q].rotation.x = Math.max(.04, (cc > 0 ? cc : 0) * (.75 + run * .75) * k + (.1 + run * .25) * k) }
  leg(7, 8, s, c); leg(9, 10, -s, -c)
  b[3].rotation.set(s * A * .85, 0, .09); b[5].rotation.set(-s * A * .85, 0, -.09); b[4].rotation.x = -(.14 + run * 1.15 + k * .1); b[6].rotation.x = -(.14 + run * 1.15 + k * .1)
  if (talk) { b[3].rotation.x = -.5 + Math.sin(u.phase * 3) * .15; b[4].rotation.x = -1.1 + Math.sin(u.phase * 4) * .2 }
}
const pick = a => a[Math.random() * a.length | 0]
export const passer = mat => { const girl = Math.random() > .5; return person({ girl, top: pick(girl ? ['#7a2f3e', '#c9b79c', '#2f3a56', '#8a5f86', '#3d5a4c', '#d5d0c8'] : ['#23272e', '#3a4657', '#5a4a36', '#27435c', '#4a4f45', '#6b2c2c']), legs: pick(['#20242c', '#2d3a52', '#3a342e', '#15181d']), skin: pick(['#d9a883', '#c99470', '#e3b998']), hair: pick(['#17110e', '#2a1c14', '#3b2a1e']), shoes: pick(['#22201e', '#e8e5df', '#5a4030']), hat: Math.random() > .75 ? pick(['#2b2f38', '#7d2f36', '#c7bda8']) : null }, mat) }

// ---------- машины ----------
// w,l — размеры; body — профиль кузова, roof — профиль стёкол (доля длины, высота в м)
export const CARS = {
  small: { name: 'Малыш', price: 0, top: 27, acc: 3.6, w: 1.5, l: 3.5, r: .27, h: .78, cab: [[-.44, .78], [-.4, 1.32], [-.33, 1.46], [.08, 1.46], [.3, .82]], hood: .74, info: 'Маленький, верный, твой с первого дня' },
  sedan: { name: 'Седан', price: 350000, top: 40, acc: 5.4, w: 1.74, l: 4.45, r: .31, h: .82, cab: [[-.39, .84], [-.24, 1.36], [-.16, 1.43], [.05, 1.43], [.24, .86]], hood: .78, info: 'Самая ташкентская машина. Белая, конечно' },
  suv: { name: 'Кроссовер', price: 800000, top: 45, acc: 6, w: 1.88, l: 4.6, r: .37, h: 1.02, cab: [[-.47, 1.03], [-.42, 1.6], [-.34, 1.7], [.06, 1.7], [.24, 1.06]], hood: .98, info: 'Ямы на дороге больше не аргумент' },
  sport: { name: 'Спорткар', price: 2000000, top: 62, acc: 10, w: 1.94, l: 4.5, r: .35, h: .74, cab: [[-.36, .8], [-.16, 1.16], [-.08, 1.2], [.04, 1.19], [.24, .77]], hood: .68, info: 'До Чимгана за одну песню' },
  van: { w: 1.5, l: 3.6, r: .27, h: .86, cab: [[-.48, .88], [-.47, 1.72], [-.42, 1.8], [.3, 1.8], [.44, .92]], hood: .84 },
}
const carGeo = new Map()
function carParts(k) {
  if (carGeo.has(k)) return carGeo.get(k)
  const q = CARS[k], L = q.l, W = q.w, ex = (pts, w, bev) => { const s = new T.Shape(); pts.forEach((p, i) => i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])); return new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * .6, bevelSegments: 3, steps: 1, curveSegments: 8 }).translate(0, 0, -w / 2 + bev).rotateY(-Math.PI / 2) }
  const wz = L * .3, arch = (z, a = []) => { for (let i = 0; i <= 8; i++) { const t = Math.PI * i / 8; a.push([z + Math.cos(t) * (q.r + .06), .24 + Math.sin(t) * (q.r + .06)]) } return a }
  const h = q.h, body = [[L / 2 - .02, .32], [L / 2, .55], [L / 2 - .08, q.hood - .08], [L * .24, h], [-L * .4, h + .02], [-L / 2 + .06, h - .02], [-L / 2, .6], [-L / 2 + .03, .3], [-wz - q.r - .06, .24], ...arch(-wz).reverse(), ...arch(wz).reverse(), [wz + q.r + .06, .24]]
  // Кузов красится, низ и мелочи нет
  const cab = q.cab.map(p => [p[0] * L, p[1]]), roof = cab.slice(1, -1).map(p => [p[0], p[1]])
  const roofPoly = [...roof.map(p => [p[0], p[1] + .018]), ...[...roof].reverse().map(p => [p[0] * .985, p[1] - .045])]
  const paintG = [ex(body, W, .07), ex(roofPoly, W * .84, .05)]
  for (const s of [-1, 1]) for (const [a, b] of [[0, 1], [cab.length - 2, cab.length - 1]]) { const A = cab[a], B = cab[b], len = Math.hypot(B[0] - A[0], B[1] - A[1]); paintG.push(new T.BoxGeometry(.05, .06, len).rotateX(-Math.atan2(B[1] - A[1], B[0] - A[0])).translate(s * W * .425, (A[1] + B[1]) / 2, (A[0] + B[0]) / 2)) }
  const glass = ex(cab, W * .85, .05), trim = [], lt = [], tl = []
  trim.push(box(W * .96, .16, L * .94, 0, .3, 0, '#1a1b1d'), box(W * .6, .1, .04, 0, .52, L / 2 + .01, '#141517'), box(.5, .11, .02, 0, .4, L / 2 + .035, '#f5f5f2'), box(.5, .11, .02, 0, .62, -L / 2 - .02, '#f5f5f2'))
  for (const s of [-1, 1]) {
    trim.push(box(.14, .1, .09, s * (W / 2 + .05), h + .1, L * .17, '#22252a'), box(.012, .012, L * .42, s * (W / 2 + .002), h - .1, -L * .06, '#30343a'))
    for (const z of [L * .02, -L * .2]) trim.push(box(.02, .025, .14, s * (W / 2 + .012), h - .14, z, '#d6d8da'))
    lt.push(box(W * .2, .11, .06, s * W * .36, q.hood - .16, L / 2 - .015, '#ffffff')); tl.push(box(W * .17, .15, .05, s * W * .38, h - .13, -L / 2 + .005, '#ffffff'))
  }
  const wheel = merge([paint(new T.CylinderGeometry(q.r, q.r, .2, 20).rotateZ(Math.PI / 2), '#17181a'), paint(new T.CylinderGeometry(q.r * .64, q.r * .64, .21, 14).rotateZ(Math.PI / 2), '#b9bdc2'), paint(new T.CylinderGeometry(q.r * .2, q.r * .2, .22, 8).rotateZ(Math.PI / 2), '#5b5f64'), ...[0, 1, 2, 3, 4].map(i => paint(new T.BoxGeometry(.215, q.r * .5, .035).translate(0, q.r * .38, 0).rotateX(i * 1.257), '#3a3d41'))])
  const wheels = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b]) => [a * (W / 2 - .1), q.r, b * wz])
  const strip = g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g }
  const out = { paint: merge(paintG.map(strip)), glass: strip(glass), trim: merge([...trim, ...wheels.map(p => wheel.clone().translate(...p))]), trimOnly: merge(trim), wheel, wheels, light: merge(lt), tail: merge(tl) }
  carGeo.set(k, out); return out
}
let envNow = null
const paints = new Map(), headM = new T.MeshBasicMaterial({ color: '#fff' }), tailM = new T.MeshBasicMaterial({ color: '#8c1a1a' })
export const carLights = n => { headM.color.setScalar(.75 + n * .6); tailM.color.set('#7a1616').lerp(new T.Color('#ff2a20'), n) }
export const paintMat = color => { if (!paints.has(color)) paints.set(color, new T.MeshStandardMaterial({ color, roughness: .3, metalness: .3, envMap: envNow })); return paints.get(color) }
export const setEnv = (M, env) => { envNow = env; for (const m of [...paints.values(), M.chrome, M.glassy]) { m.envMap = env; m.needsUpdate = true } }
export function car(kind, color, M, own) {
  const q = carParts(kind), g = new T.Group(), a = new T.Mesh(q.paint, paintMat(color)), b = new T.Mesh(q.glass, M.chrome), c = new T.Mesh(own ? q.trimOnly : q.trim, M.body)
  a.castShadow = b.castShadow = true; g.add(a, b, c, new T.Mesh(q.light, headM), new T.Mesh(q.tail, tailM)); g.userData.kind = kind
  if (own) { g.userData.wheels = q.wheels.map((p, i) => { const w = new T.Mesh(q.wheel, M.body), h = new T.Group(); h.position.set(...p); h.add(w); g.add(h); w.castShadow = true; return [h, w, i < 2] }) }
  return g
}
// ---------- автобус: виден и снаружи, и изнутри ----------
const busGeo = new Map()
export function bus(num, color, M) {
  if (!busGeo.has(color)) {
    const p = [], W = 2.5, L = 11.5, H = 3.05, w = W / 2, l = L / 2, wht = '#eef0ee'
    p.push(box(W, .12, L, 0, .42, 0, '#5a5d60'), box(W - .1, .22, L - .1, 0, .3, 0, '#1c1d1f'), box(W, .1, L, 0, H, 0, wht), box(1.6, .22, 3, 0, H + .15, 1, '#dfe2e0'))
    for (const s of [-1, 1]) {
      p.push(box(.07, .78, L, s * w, .82, 0, color), box(.08, .1, L, s * w, 1.22, 0, wht), box(.07, .3, L, s * w, 2.86, 0, color))
      for (let z = -l; z <= l + .01; z += L / 7) p.push(box(.08, 1.6, .1, s * w, 2, z, '#2a2d31'))
      p.push(box(.04, .04, L - .6, s * .62, 2.42, 0, '#e3b23c'))
      for (let z = -l + 1.2; z < l - 2.2; z += .86) { if (s < 0 && Math.abs(z - .4) < .9) continue; p.push(box(.86, .09, .44, s * .78, .92, z, '#2c5d8f'), box(.86, .62, .08, s * .78, 1.25, z - .22, '#2c5d8f'), box(.08, .4, .08, s * .78, .68, z, '#777a7d')) }
      for (const z of [-3, 3.4]) p.push(paint(new T.CylinderGeometry(.5, .5, .34, 22).rotateZ(Math.PI / 2).translate(s * (w - .14), .5, z), '#17181a'), paint(new T.CylinderGeometry(.28, .28, .36, 14).rotateZ(Math.PI / 2).translate(s * (w - .14), .5, z), '#a9adb1'))
      for (const z of [-3.6, -.6, 2.6]) p.push(pipe(.022, .022, 2.5, s * .45, 1.7, z, '#e3b23c', undefined, 6))
    }
    // Двери справа по ходу (ось X влево от водителя положительная)
    for (const z of [4.6, .4]) p.push(box(.09, 2, 1.25, -w - .01, 1.45, z, '#33373b'), box(.1, 1.75, .5, -w - .02, 1.5, z - .29, '#8fa6b3'), box(.1, 1.75, .5, -w - .02, 1.5, z + .29, '#8fa6b3'))
    p.push(box(W, .95, .1, 0, .85, l, color), box(W, 2.6, .1, 0, 1.7, -l, color), box(W, .34, .1, 0, 2.88, l, '#121417'), box(1.7, .8, .11, 0, 2.2, -l - .01, '#2a3238'), box(.9, .5, .5, .5, 1.1, l - .6, '#26292d'))
    const lt = [-1, 1].map(s => box(.38, .18, .06, s * .9, .78, l + .05, '#ffffff')), tl = [-1, 1].map(s => box(.22, .5, .06, s * 1.05, 1.15, -l - .05, '#ffffff')), gl = []
    for (const s of [-1, 1]) gl.push(new T.PlaneGeometry(L, 1.5).rotateY(s * Math.PI / 2).translate(s * w, 1.98, 0)); gl.push(new T.PlaneGeometry(W, 1.42).translate(0, 2.02, l))
    busGeo.set(color, [merge(p), merge(lt), merge(tl), merge(gl)])
  }
  const [a, b, c, d] = busGeo.get(color), g = new T.Group(), m = new T.Mesh(a, M.body), gl = new T.Mesh(d, M.glassy); m.castShadow = m.receiveShadow = true; gl.renderOrder = 5
  const sg = new T.Mesh(new T.PlaneGeometry(1.5, .3), new T.MeshBasicMaterial({ map: label(`${num}`, { bg: '#0a0a08', fg: '#ffb02e', w: 256, h: 64, size: 50 }) })); sg.position.set(0, 2.88, 5.81)
  g.add(m, new T.Mesh(b, headM), new T.Mesh(c, tailM), gl, sg); return g
}
// ---------- мелочи города ----------
export const lampGeo = () => merge([pipe(.06, .1, 7.6, 0, 3.8, 0, '#5d6267', undefined, 8), box(.07, .07, 1.7, 0, 7.6, .8, '#5d6267')])
export const lampHeadGeo = () => new T.BoxGeometry(.24, .1, .6).translate(0, 7.55, 1.6)
export function treeGeo() { const g = [0, 1, 2].map(i => new T.PlaneGeometry(7.6, 9.6).translate(0, 4.75, 0).rotateY(i * Math.PI / 3)); const m = merge(g), n = m.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return m }
export function stopShelter(name, lines, M) {
  const g = new T.Group(), m = new T.Mesh(merge([box(4, .1, 1.7, 0, 2.55, 0, '#3c6f5a'), box(.08, 2.5, .08, -1.9, 1.25, -.75, '#4a4f54'), box(.08, 2.5, .08, 1.9, 1.25, -.75, '#4a4f54'), box(.08, 2.5, .08, 1.9, 1.25, .7, '#4a4f54'), box(2.6, .07, .42, -.2, .48, -.5, '#8a6a45'), box(.07, .46, .36, -1.3, .23, -.5, '#4a4f54'), box(.07, .46, .36, .9, .23, -.5, '#4a4f54')]), M.body), gl = new T.Mesh(new T.PlaneGeometry(3.8, 1.9).translate(0, 1.4, -.76), M.glassy)
  m.castShadow = true; g.add(m, gl); const t = new T.Mesh(new T.PlaneGeometry(3.4, .44), new T.MeshBasicMaterial({ map: label(name, { bg: '#1d5c46', w: 768, h: 100, size: 56 }) })); t.position.set(0, 2.86, .3); const t2 = t.clone(); t2.rotation.y = Math.PI; t2.position.z = .28; g.add(t, t2)
  const b = new T.Mesh(new T.PlaneGeometry(.9, .45), new T.MeshBasicMaterial({ map: label(`№ ${lines}`, { bg: '#f3c93a', fg: '#1a1608', w: 256, h: 128, size: 60 }) })); b.position.set(2.5, 2.4, .55); const b2 = b.clone(); b2.rotation.y = Math.PI; b2.position.z = .42; g.add(b, b2, new T.Mesh(pipe(.04, .04, 2.6, 2.5, 1.3, .48, '#4a4f54'), M.body)); return g
}
export function metroGate(name, M) {
  const g = new T.Group(), m = new T.Mesh(merge([box(4.6, .18, 5.6, 0, 2.95, 0, '#d8d4ca'), ...[-1, 1].flatMap(s => [box(.22, 2.9, 5.4, s * 2.1, 1.45, 0, '#c9c0ae'), box(.05, .05, 5, s * 1.2, 1, 0, '#b8bcc0')]), box(4.2, 2.9, .2, 0, 1.45, -2.6, '#b8ae9b'), ...[0, 1, 2, 3, 4, 5, 6].map(i => box(3.9, .05, .5, 0, .06 - i * .002, 2.3 - i * .6, i % 2 ? '#4d4a45' : '#6b675f')), box(3.9, 2.6, .1, 0, 1.3, -1.9, '#15161a')]), M.body); m.castShadow = true
  const t = new T.Mesh(new T.PlaneGeometry(4.2, .62), new T.MeshBasicMaterial({ map: label(name, { bg: '#12408a', w: 768, h: 112, size: 62 }) })); t.position.set(0, 2.55, 2.74)
  const p = new T.Mesh(new T.BoxGeometry(1.3, 1.3, .16), [0, 1, 2, 3, 4, 5].map(i => new T.MeshBasicMaterial(i > 3 ? { map: label('M', { bg: '#d8202f', w: 128, h: 128, size: 110 }) } : { color: '#a11722' }))); p.position.set(2.8, 4.3, 2.6)
  g.add(m, t, p, new T.Mesh(pipe(.07, .07, 3.7, 2.8, 1.85, 2.6, '#8a8e92'), M.body)); return g
}
export function kiosk(M) {
  const g = new T.Group(), m = new T.Mesh(merge([box(3, 2.5, 2, 0, 1.25, 0, '#e9ddc4'), box(3.3, .14, 2.6, 0, 2.6, .2, '#a5382c'), box(2.3, 1.1, .08, 0, 1.65, 1, '#ffdf9c'), box(2.6, .1, .5, 0, 1.05, 1.15, '#8a6a45'), ...[-.8, -.4, 0, .4, .8].map(x => ball(.13, x, 1.19, 1.15, '#c98338', undefined, 1.2, .6, .9))]), M.body); m.castShadow = true
  const t = new T.Mesh(new T.PlaneGeometry(2.8, .5), new T.MeshBasicMaterial({ map: label('САМСА · ЧАЙ', { bg: '#a5382c', w: 512, h: 92, size: 58 }) })); t.position.set(0, 2.42, 1.52); g.add(m, t); return g
}
export function newYearTree(M) {
  const g = new T.Group(), p = [pipe(.5, .6, 2, 0, 1, 0, '#4a3524')], b = [], cols = ['#ff3b30', '#ffd23d', '#34c8ff', '#ff5fb0', '#7dff7a']
  for (let i = 0; i < 11; i++) { const y = 2 + i * 1.75, r = 5.6 * (1 - i / 11.6); p.push(paint(new T.ConeGeometry(r, 3.4, 22, 1).translate(0, y + 1.2, 0), i % 2 ? '#1c4a2e' : '#235a37')); for (let k = 0; k < 16 - i; k++) { const a = k / (16 - i) * 6.283 + i * .5; b.push([Math.cos(a) * r * .93, y - .35, Math.sin(a) * r * .93]) } }
  const m = new T.Mesh(merge(p), M.body); m.castShadow = true; g.add(m); g.userData.bulbs = cols.map((c, j) => { const q = new T.Mesh(merge(b.filter((_, i) => i % 5 === j).map(v => ball(.17, ...v, '#fff', undefined, 1, 1, 1, 8))), new T.MeshBasicMaterial({ color: c })); g.add(q); return q })
  const st = new T.Mesh(new T.OctahedronGeometry(1.1).scale(1, 1.3, .5), new T.MeshBasicMaterial({ color: '#ffe27a' })); st.position.y = 23.4; g.add(st); return g
}
export function dome(M) {
  const g = new T.Group(), R = 44, p = [paint(new T.CylinderGeometry(R, R + 1, 7, 48).translate(0, 3.5, 0), '#e5dcc8')]
  for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283; p.push(paint(new T.BoxGeometry(2.6, 4.6, .4).translate(0, 3, R + .6).rotateY(a), '#5d7f8c'), paint(new T.BoxGeometry(.7, 7, 1).translate(0, 3.5, R + .8).rotateY(a + .065), '#f1ead9')) }
  p.push(paint(new T.SphereGeometry(R, 48, 14, 0, 6.2832, 0, 1.45).scale(1, .52, 1).translate(0, 4.4, 0), '#2a9fb4')); for (let i = 0; i < 32; i++) p.push(paint(new T.TorusGeometry(R + .1, .3, 5, 20, 1.42).scale(1, .52, 1).translate(0, 4.4, 0).rotateY(i / 32 * 6.283), i % 2 ? '#e9f3f2' : '#1c7f96'))
  p.push(paint(new T.CylinderGeometry(6, 7.4, 3.4, 24).translate(0, 27.6, 0), '#f1ead9'), paint(new T.SphereGeometry(6.2, 24, 10, 0, 6.2832, 0, 1.5).scale(1, .8, 1).translate(0, 29, 0), '#2a9fb4'))
  const m = new T.Mesh(merge(p), M.body); m.castShadow = true; g.add(m); return g
}
export function tower(M) {
  const p = [paint(new T.CylinderGeometry(3, 6, 96, 16).translate(0, 48, 0), '#d9dcde'), paint(new T.CylinderGeometry(9, 5, 10, 20).translate(0, 100, 0), '#6f93a8'), paint(new T.CylinderGeometry(8, 9, 5, 20).translate(0, 107.5, 0), '#e9ecee'), paint(new T.CylinderGeometry(2.4, 3, 90, 12).translate(0, 155, 0), '#d9dcde'), paint(new T.CylinderGeometry(6, 4, 8, 18).translate(0, 190, 0), '#6f93a8')]
  for (let i = 0; i < 9; i++) p.push(paint(new T.CylinderGeometry(1.6 - i * .15, 1.75 - i * .15, 20, 8).translate(0, 204 + i * 19, 0), i % 2 ? '#d8d8d6' : '#c23b30'))
  for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283, A = new T.Vector3(Math.cos(a) * 46, 0, Math.sin(a) * 46), B = new T.Vector3(Math.cos(a) * 4, 94, Math.sin(a) * 4), d = B.clone().sub(A), q = new T.CylinderGeometry(1.8, 3, d.length(), 10); q.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize())); q.translate((A.x + B.x) / 2, 47, (A.z + B.z) / 2); p.push(paint(q, '#c9cdd0')) }
  const m = new T.Mesh(merge(p), new T.MeshLambertMaterial({ vertexColors: true, fog: false })); m.frustumCulled = false; const g = new T.Group(), l = new T.Mesh(new T.SphereGeometry(1.6, 10, 8).translate(0, 374, 0), new T.MeshBasicMaterial({ color: '#ff2a20', fog: false })); g.add(m, l); g.userData.lamp = l; return g
}
export function prop(id, M) {
  const g = {
    duck: [ball(.3, 0, .26, 0, '#ffd21f', undefined, 1, .8, 1.3), ball(.19, 0, .62, .26, '#ffd21f'), box(.14, .05, .16, 0, .6, .47, '#ff7a1a'), ball(.03, .08, .68, .42, '#111'), ball(.03, -.08, .68, .42, '#111')],
    snowman: [ball(.55, 0, .5, 0, '#f4f7fb'), ball(.4, 0, 1.3, 0, '#f4f7fb'), ball(.27, 0, 1.88, 0, '#f4f7fb'), paint(new T.ConeGeometry(.05, .32, 8).rotateX(1.57).translate(0, 1.88, .38), '#ff7a1a'), pipe(.2, .22, .3, 0, 2.2, 0, '#22262e'), ball(.03, .09, 1.96, .24, '#111'), ball(.03, -.09, 1.96, .24, '#111')],
    cat: [ball(.16, 0, .24, 0, '#c9792e', undefined, .8, .9, 1.6), ball(.12, 0, .42, .25, '#c9792e'), ...[-1, 1].flatMap(s => [paint(new T.ConeGeometry(.045, .1, 6).translate(s * .06, .54, .25), '#c9792e'), box(.05, .2, .05, s * .07, .1, .16, '#c9792e'), box(.05, .2, .05, s * .07, .1, -.16, '#c9792e'), ball(.015, s * .045, .45, .36, '#1c2a12')]), paint(new T.CylinderGeometry(.03, .03, .4, 6).rotateX(-.6).translate(0, .42, -.36), '#a8611f')],
    core: [box(1, .7, .7, 0, .35, 0, '#5d666e'), pipe(.04, .04, 2.6, 0, 1.9, 0, '#c8ccd0'), ball(.12, 0, 3.2, 0, '#ff3b30'), box(.6, .3, .04, 0, .42, .36, '#7dffb0')],
    plov: [pipe(1, .7, .6, 0, .65, 0, '#26282b', undefined, 20), pipe(.93, .93, .06, 0, .94, 0, '#e8a93e', undefined, 20), box(1.2, .35, 1.2, 0, .18, 0, '#8a4a34'), ...Array.from({ length: 12 }, (_, i) => ball(.08, Math.cos(i * 2.4) * .06 * i, .99, Math.sin(i * 2.4) * .06 * i, i % 3 ? '#e2701f' : '#6d3a1f'))],
    plane: [paint(new T.CylinderGeometry(.35, .35, 4, 14).rotateX(1.57).translate(0, 1.4, 0), '#f3f5f7'), ball(.35, 0, 1.4, 2, '#f3f5f7', undefined, 1, 1, 1.8), box(5, .06, .8, 0, 1.35, 0, '#c9d2da'), box(1.8, .05, .5, 0, 1.6, -1.8, '#c9d2da'), box(.06, .9, .6, 0, 1.95, -1.8, '#1f6fd0'), pipe(.06, .3, 1.1, 0, .5, 0, '#5d6267')],
    stash: [box(1, .7, .7, 0, .35, 0, '#a57a48'), box(1.02, .08, .72, 0, .5, 0, '#d8c08a')],
    gift: [box(.5, .4, .5, 0, .2, 0, '#c9303c'), box(.52, .41, .1, 0, .21, 0, '#ffd75e'), box(.1, .41, .52, 0, .21, 0, '#ffd75e'), ball(.09, .08, .47, 0, '#ffd75e'), ball(.09, -.08, .47, 0, '#ffd75e')],
    card: [box(.5, .36, .02, 0, 0, 0, '#ffffff'), box(.44, .3, .03, 0, 0, 0, '#2a9fb4')],
  }[id]
  const m = new T.Mesh(merge(g), M.body); m.castShadow = true; return m
}
