// Текстуры и свет. Всё рисуется кодом при запуске, ни одной чужой картинки.
import * as T from 'three'
const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })] }
let seed = 7
const R = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const v = seed / 2147483647; return b === undefined ? v * a : a + v * (b - a) }
const speck = (g, S, n, c, s = 1.5) => { g.fillStyle = c; for (let i = 0; i < n; i++) g.fillRect(R(S), R(S), R(s), R(s)) }
const grime = (g, S, n = 26) => { for (let i = 0; i < n; i++) { const x = R(S), y = R(S), h = R(30, 120), q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, `rgba(60,50,40,${R(.03, .1)})`); q.addColorStop(1, 'rgba(60,50,40,0)'); g.fillStyle = q; g.fillRect(x, y, R(3, 16), h) } }

// Текстура 4×4: четыре окна в ширину, четыре этажа в высоту. Канал A — где стекло и какое окно горит ночью.
const S = 512, C = 128
function facade(kind) {
  const [c, g] = cv(S), [m, k] = cv(S)
  g.fillStyle = '#fff'; g.fillRect(0, 0, S, S); k.fillStyle = '#000'; k.fillRect(0, 0, S, S)
  const glass = (x, y, w, h, frame = '#f3f1ec') => {
    g.fillStyle = '#00000038'; g.fillRect(x - 3, y - 2, w + 8, h + 7); g.fillStyle = frame; g.fillRect(x - 4, y - 4, w + 8, h + 8)
    const q = g.createLinearGradient(x, y, x + w * .6, y + h); q.addColorStop(0, '#6f8799'); q.addColorStop(.45, '#33424f'); q.addColorStop(1, '#1d262e'); g.fillStyle = q; g.fillRect(x, y, w, h)
    if (R() > .45) { g.fillStyle = `rgba(235,225,205,${R(.25, .6)})`; g.fillRect(x, y, w * R(.15, .4), h); if (R() > .5) g.fillRect(x + w * R(.65, .85), y, w * .2, h) }
    k.fillStyle = `rgb(${40 + Math.floor(R(215))},0,0)`; k.fillRect(x, y, w, h)
    g.fillStyle = frame; if (w > 34) g.fillRect(x + w * .5 - 2, y, 4, h)
    g.fillStyle = '#ffffff55'; g.fillRect(x - 6, y + h + 4, w + 12, 4)
  }
  if (kind === 'house') {
    // Нижний ряд — улица махалли: ворота, глухая стена, небольшие окна
    g.fillStyle = '#d6cbb8'; g.fillRect(0, S - 22, S, 22); grime(g, S); speck(g, S, 2600, '#00000012')
    for (let r = 0; r < 4; r++) for (let b = 0; b < 4; b++) {
      const x = b * C, y = r * C
      if (r === 3 && b === 1) { g.fillStyle = '#1f6d78'; g.fillRect(x + 12, y + 18, 104, 110); g.fillStyle = '#195a63'; for (let i = 0; i < 4; i++) g.fillRect(x + 18 + i * 26, y + 28, 18, 90); g.fillStyle = '#c9b46a'; g.fillRect(x + 62, y + 66, 4, 16); g.fillStyle = '#0000004d'; g.fillRect(x + 63, y + 18, 2, 110) }
      else if (b !== 2) glass(x + 38, y + 34, 52, 50, r % 2 ? '#f3f1ec' : '#a88860')
    }
  }
  if (kind === 'panel' || kind === 'brick') {
    if (kind === 'brick') { for (let y = 0; y < S; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < S; x += 16) { const v = R(150, 215) | 0; g.fillStyle = `rgb(${v + 15},${v - 12},${v - 34})`; g.fillRect(x, y, 15, 7) } }
    else { speck(g, S, 5000, '#0000000e'); g.fillStyle = '#0000002e'; for (let i = 0; i <= 4; i++) { g.fillRect(0, i * C - 1, S, 3); g.fillRect(i * C - 1, 0, 3, S) } }
    grime(g, S)
    for (let r = 0; r < 4; r++) for (let b = 0; b < 4; b++) {
      const x = b * C, y = r * C
      if (b === 1) { // балкон, часто застеклён
        glass(x + 14, y + 22, 100, 46, R() > .5 ? '#f3f1ec' : '#b8a88c'); g.fillStyle = ['#cfc6b4', '#8fa5ad', '#d8d2c6', '#b7a58a'][r]; g.fillRect(x + 8, y + 72, 112, 40); g.fillStyle = '#00000026'; for (let i = 0; i < 8; i++) g.fillRect(x + 12 + i * 14, y + 74, 2, 36); g.fillStyle = '#00000045'; g.fillRect(x + 8, y + 112, 112, 6)
      } else {
        glass(x + (b === 3 ? 42 : 26), y + 28, b === 3 ? 44 : 74, 62)
        if (R() > .4) { const ax = x + (b === 3 ? 92 : 104), ay = y + 72; g.fillStyle = '#00000040'; g.fillRect(ax - 1, ay + 1, 24, 19); g.fillStyle = '#eceae4'; g.fillRect(ax - 2, ay - 2, 23, 18); g.strokeStyle = '#8d8d88'; g.lineWidth = 2; g.beginPath(); g.arc(ax + 9, ay + 7, 6, 0, 7); g.stroke() }
      }
    }
  }
  if (kind === 'glass') for (let r = 0; r < 8; r++) for (let b = 0; b < 8; b++) {
    const x = b * 64, y = r * 64, q = g.createLinearGradient(x, y, x + 50, y + 64), t = R(-14, 14); q.addColorStop(0, `rgb(${112 + t},${146 + t},${170 + t})`); q.addColorStop(1, `rgb(${52 + t},${78 + t},${98 + t})`); g.fillStyle = q; g.fillRect(x, y, 64, 64); g.fillStyle = '#c9d2d8'; g.fillRect(x, y, 3, 64); g.fillRect(x, y, 64, r % 2 ? 3 : 12)
    k.fillStyle = `rgb(${40 + Math.floor(R(215))},0,0)`; k.fillRect(x + 3, y + 12, 61, 52)
  }
  if (kind === 'public') { speck(g, S, 3000, '#0000000e'); grime(g, S, 16); for (let r = 0; r < 4; r++) { for (let b = 0; b < 4; b++) { glass(b * C + 18, r * C + 22, 92, 74, '#e9ecee'); g.fillStyle = '#ffffff66'; g.fillRect(b * C, r * C, 9, C) } g.fillStyle = '#00000022'; g.fillRect(0, r * C + 112, S, 5) } }
  if (kind === 'shop') for (let r = 0; r < 4; r++) for (let b = 0; b < 4; b++) {
    const x = b * C, y = r * C, col = ['#a33b2f', '#1f6f4e', '#23538c', '#c58a24'][(b + r) % 4]; g.fillStyle = '#c4bcae'; g.fillRect(x, y, C, C)
    glass(x + 8, y + 36, 70, 80, '#4a4d52'); g.fillStyle = '#3a3d42'; g.fillRect(x + 84, y + 34, 36, 94); g.fillStyle = '#6d8798'; g.fillRect(x + 88, y + 40, 28, 80); k.fillStyle = '#ff0000'; k.fillRect(x + 8, y + 36, 70, 80); k.fillRect(x + 88, y + 40, 28, 80)
    g.fillStyle = col; g.fillRect(x + 2, y + 6, C - 4, 24); g.fillStyle = '#ffffffd0'; for (let i = 0; i < 7; i++) g.fillRect(x + 16 + i * 14, y + 13, R(6, 11), 10)
  }
  if (kind === 'roof') { speck(g, S, 9000, '#00000026', 3); speck(g, S, 5000, '#ffffff30', 3); g.fillStyle = '#00000022'; for (let i = 0; i < 6; i++) g.fillRect(0, i * 86, S, 3) }
  if (kind === 'metal') { for (let x = 0; x < S; x += 16) { const q = g.createLinearGradient(x, 0, x + 16, 0); q.addColorStop(0, '#fff'); q.addColorStop(.5, '#b9b9b9'); q.addColorStop(1, '#f4f4f4'); g.fillStyle = q; g.fillRect(x, 0, 16, S) } g.fillStyle = '#00000030'; for (let y = 0; y < S; y += 128) g.fillRect(0, y, S, 3); grime(g, S, 40) }
  return layer(c, m)
}
function layer(c, m) {
  const S = c.width, a = c.getContext('2d').getImageData(0, 0, S, S).data, b = m?.getContext('2d').getImageData(0, 0, S, S).data, out = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = ((S - 1 - y) * S + x) * 4, j = (y * S + x) * 4; out[i] = a[j]; out[i + 1] = a[j + 1]; out[i + 2] = a[j + 2]; out[i + 3] = b ? b[j] : 0 }
  return out
}
function soil(kind) {
  const S = 256, [c, g] = cv(S); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S)
  // Пятна рисуем с переносом через край, чтобы не было швов
  const blob = (n, col, r0, r1) => { for (let i = 0; i < n; i++) { const x = R(S), y = R(S), r = R(r0, r1); for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2) } } }
  if (kind === 'asphalt') { blob(14, 'rgba(0,0,0,.08)', 20, 70); speck(g, S, 9000, '#0000002e', 2.2); speck(g, S, 6000, '#ffffff55', 2); g.strokeStyle = '#00000030'; for (let i = 0; i < 4; i++) { g.beginPath(); let x = R(S), y = R(S); g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += R(-14, 14), y += R(-14, 14)); g.stroke() } }
  if (kind === 'pave') { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const v = R(215, 255) | 0; g.fillStyle = `rgb(${v},${v},${v - 4})`; g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30) } speck(g, S, 3000, '#0000001c'); blob(6, 'rgba(0,0,0,.06)', 20, 60) }
  if (kind === 'grass') { blob(26, 'rgba(60,70,20,.16)', 14, 60); for (let i = 0; i < 9000; i++) { g.strokeStyle = ['#5a642c55', '#ffffff50', '#8a7a3c55', '#3c481c44'][i % 4]; const x = R(S), y = R(S); g.beginPath(); g.moveTo(x, y); g.lineTo(x + R(-2, 2), y - R(1, 5)); g.stroke() } }
  if (kind === 'dirt') { blob(26, 'rgba(70,50,20,.11)', 14, 70); speck(g, S, 8000, '#00000020', 2.5); speck(g, S, 6000, '#ffffff44', 2.5) }
  if (kind === 'concrete') { blob(10, 'rgba(0,0,0,.07)', 20, 70); speck(g, S, 5000, '#0000001a', 2) }
  if (kind === 'water') { for (let i = 0; i < 70; i++) { g.strokeStyle = i % 2 ? '#ffffff60' : '#1f3f4a30'; g.lineWidth = R(1, 4); g.beginPath(); const x = R(S), y = R(S); g.ellipse(x, y, R(10, 50), R(2, 6), 0, 0, 7); g.stroke() } }
  if (kind === 'ballast') { speck(g, S, 9000, '#00000055', 5); speck(g, S, 7000, '#ffffff66', 5) }
  return layer(c)
}
function stack(list, size) {
  const d = new Uint8Array(size * size * 4 * list.length); list.forEach((l, i) => d.set(l, i * size * size * 4))
  const t = new T.DataArrayTexture(d, size, size, list.length); t.format = T.RGBAFormat; t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  return t
}
export const uni = { night: { value: 0 }, sky: { value: new T.Color('#9fc3e6') }, time: { value: 0 } }
function layered(mat, tex, wall) {
  mat.customProgramCacheKey = () => (wall ? 'wall' : 'ground') // иначе three.js склеит два разных шейдера в один
  mat.onBeforeCompile = s => {
    s.uniforms.uTex = { value: tex }; s.uniforms.uNight = uni.night; s.uniforms.uSky = uni.sky; s.uniforms.uTime = uni.time
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aUv; varying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = aUv;')
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray; uniform sampler2DArray uTex; uniform float uNight, uTime; uniform vec3 uSky; varying vec3 vL;')
      .replace('#include <map_fragment>', wall ? 'vec4 tx = texture(uTex, vec3(vL.xy, floor(vL.z + .02))); diffuseColor.rgb *= tx.rgb;' : `float ly = floor(vL.z + .5); vec2 uv2 = vL.xy; if (ly == 5.) uv2 += vec2(uTime * .012, sin(uTime * .3 + vL.x * 3.) * .02); vec4 tx = texture(uTex, vec3(uv2, ly)); diffuseColor.rgb *= tx.rgb;`)
      .replace('#include <emissivemap_fragment>', wall ? `
        vec3 lp = vec3(vL.xy, floor(vL.z + .02)); float e = 4. / float(textureSize(uTex, 0).x), far = smoothstep(2., 6., length(fwidth(vL.xy)) / e * 4.);
        // Номер окна берём с запасом внутрь рамки, иначе по краям мерцают точки
        float al = max(max(textureLod(uTex, lp + vec3(e, e, 0.), 0.).a, textureLod(uTex, lp + vec3(-e, e, 0.), 0.).a), max(textureLod(uTex, lp + vec3(e, -e, 0.), 0.).a, textureLod(uTex, lp + vec3(-e, -e, 0.), 0.).a));
        float win = smoothstep(.45, .55, tx.a / max(al, .08)) * step(.08, al), id = fract(al * 13.7 + fract(vL.z) * 5.3 + floor(vL.y * 4.) * .37 + floor(vL.x * 4.) * .61);
        float fres = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.);
        diffuseColor.rgb = mix(diffuseColor.rgb, uSky * .8, win * (.22 + .55 * fres) * (1. - uNight));
        float lit = floor(vL.z + .02) == 5. ? 1. : mix(step(1. - .46 * uNight, id), .4, far);
        totalEmissiveRadiance += win * lit * uNight * mix(vec3(1., .62, .27), vec3(.8, .9, 1.), step(.8, fract(id * 9.))) * (.45 + .5 * fract(id * 31.));` : `
        if (ly == 5.) { float fr = pow(1. - abs(dot(normalize(vViewPosition), normalize(vNormal))), 3.); diffuseColor.rgb = mix(diffuseColor.rgb, uSky, .25 + .6 * fr); }`)
  }
  return mat
}

export function makeMaterials() {
  const walls = stack(['house', 'panel', 'brick', 'glass', 'public', 'shop', 'roof', 'metal'].map(facade), S), soils = stack(['asphalt', 'pave', 'grass', 'dirt', 'concrete', 'water', 'blank', 'ballast'].map(soil), 256)
  const [g, x] = cv(64); const q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(.25, 'rgba(255,255,255,.45)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64)
  const glow = new T.CanvasTexture(g)
  return {
    wall: layered(new T.MeshLambertMaterial({ vertexColors: true }), walls, true),
    ground: layered(new T.MeshLambertMaterial({ vertexColors: true, depthTest: false, depthWrite: false }), soils, false),
    trees: [0, 1].map(k => new T.MeshLambertMaterial({ map: treeTexture(k), alphaTest: .35, side: T.DoubleSide })),
    body: new T.MeshLambertMaterial({ vertexColors: true }), skin: new T.MeshLambertMaterial({ vertexColors: true }),
    lampHead: new T.MeshBasicMaterial({ color: '#ffd9a0' }), glow,
    pool: new T.MeshBasicMaterial({ map: glow, color: '#ffb867', transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, depthTest: true, polygonOffset: true, polygonOffsetFactor: -2 }),
    chrome: new T.MeshStandardMaterial({ color: '#1b242b', roughness: .04, metalness: .1, envMapIntensity: 1.8 }), glassy: new T.MeshStandardMaterial({ color: '#a9c4d4', roughness: .05, metalness: .3, transparent: true, opacity: .28, side: T.DoubleSide, depthWrite: false }),
  }
}
// Дерево: ветвление рисуется рекурсивно. 0 — зимнее лиственное, 1 — хвойное.
function treeTexture(kind) {
  const [c, g] = cv(512); g.lineCap = 'round'
  if (kind) {
    g.fillStyle = '#4a3a2a'; g.fillRect(248, 440, 16, 72)
    for (let i = 0; i < 2600; i++) { const t = Math.pow(R(), .8), y = 20 + t * 440, w = (18 + t * 165) * (1 - .22 * ((y / 34) % 1)), x = 256 + R(-w, w), l = R(8, 22), v = R(.5, 1.05); g.strokeStyle = `rgb(${40 * v + 12},${74 * v + 14},${48 * v + 8})`; g.lineWidth = R(2, 5); g.beginPath(); g.moveTo(x, y); g.lineTo(x + (x > 256 ? l : -l) * .7, y + l * .6); g.stroke() }
  } else {
    const br = (x, y, a, l, w) => {
      const x1 = x + Math.cos(a) * l, y1 = y + Math.sin(a) * l; g.strokeStyle = w > 9 ? '#8c8069' : w > 3 ? '#6e6050' : '#5d5043'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x1) / 2 + R(-6, 6), (y + y1) / 2, x1, y1); g.stroke()
      if (w < 1.7) { if (R() > .25) for (let i = 0; i < 3; i++) { g.fillStyle = ['#a8793cdd', '#8c6a38dd', '#b98d48dd', '#7e7a44dd'][Math.floor(R(4))]; g.beginPath(); g.ellipse(x1 + R(-9, 9), y1 + R(-9, 9), R(2.5, 6), R(2, 4), R(3), 0, 7); g.fill() } return }
      const n = w > 12 ? 4 : 3; for (let i = 0; i < n; i++) br(x1, y1, a + (i - (n - 1) / 2) * R(.36, .6) + R(-.15, .15), l * R(.66, .84), w * R(.55, .7))
    }
    br(256, 512, -Math.PI / 2, 118, 18)
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t
}

// ---------- небо ----------
const lerp = (a, b, k) => a + (b - a) * k, col = (a, b, k) => new T.Color(a).lerp(new T.Color(b), k), sm = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
export class Sky {
  constructor(renderer, scene, shadow) {
    this.scene = scene
    this.mat = new T.ShaderMaterial({
      side: T.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { top: { value: new T.Color() }, hor: { value: new T.Color() }, sun: { value: new T.Vector3() }, sc: { value: new T.Color() }, night: uni.night, t: uni.time },
      vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 d; uniform vec3 top, hor, sun, sc; uniform float night, t;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        void main(){ vec3 v = normalize(d); float y = max(v.y, 0.); vec3 c = mix(hor, top, pow(y, .45));
          float s = max(dot(v, sun), 0.); c += sc * (pow(s, 6.) * .18 + pow(s, 60.) * .35 + smoothstep(.9994, .9998, s) * 9. * (1. - night));
          if (v.y > .02) { vec2 p = v.xz / (v.y + .12) * 1.4 + t * .003; float f = n(p) * .5 + n(p*2.1) * .27 + n(p*4.3) * .15 + n(p*8.7) * .08; float k = smoothstep(.5, .78, f) * smoothstep(.02, .22, v.y); c = mix(c, mix(hor * 1.15 + sc * .25, vec3(.02,.025,.04), night), k * .75);
            vec2 q = floor(v.xz / (v.y + .3) * 160.); c += vec3(step(.9975, h(q))) * night * (1. - k) * smoothstep(.1,.4,v.y) * h(q + 3.) * .7; }
          gl_FragColor = vec4(c, 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    })
    this.dome = new T.Mesh(new T.SphereGeometry(10, 24, 16), this.mat); this.dome.frustumCulled = false; this.dome.renderOrder = -20; scene.add(this.dome)
    this.hemi = new T.HemisphereLight('#cfe2f5', '#8a7f6c', 1); this.sun = new T.DirectionalLight('#fff', 2); scene.add(this.hemi, this.sun, this.sun.target)
    if (shadow) { this.sun.castShadow = true; this.sun.shadow.mapSize.set(shadow, shadow); const c = this.sun.shadow.camera; c.left = c.bottom = -80; c.right = c.top = 80; c.near = 10; c.far = 420; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .06 }
    scene.fog = new T.Fog('#9fb8cc', 120, 620)
    this.pm = new T.PMREMGenerator(renderer); this.last = -9
  }
  // hour 0…24, центр тени — у игрока
  set(hour, at) {
    const a = (hour - 12.4) / 24 * Math.PI * 2, el = Math.cos(a) * .82 - .02, dir = new T.Vector3(-Math.sin(a), Math.max(-.3, el), .55).normalize()
    const day = sm(-.12, .22, el), dusk = sm(-.25, .02, el) * (1 - sm(.05, .42, el)), night = this.night = 1 - sm(-.1, .16, el), u = this.mat.uniforms
    uni.night.value = night
    u.top.value = col('#050a18', '#3f79b8', day).lerp(new T.Color('#3a4a7a'), dusk * .5); u.hor.value = col('#1c2742', '#b9cfdf', day).lerp(new T.Color('#e8a06a'), dusk * .62); u.sc.value = col('#ffdfae', '#ff9a4a', dusk).multiplyScalar(day * .9 + dusk * .4); u.sun.value.copy(dir)
    uni.sky.value.copy(u.hor.value).lerp(u.top.value, .4); this.scene.fog.color.copy(u.hor.value)
    this.hemi.intensity = lerp(2.7, 1.75, day); this.hemi.color = col('#4a5d8c', '#d5e4f2', day).lerp(new T.Color('#ffc9a0'), dusk * .4); this.hemi.groundColor = col('#5a4632', '#94866e', day)
    // Ночью тот же источник светит слабо, как луна
    const m = night > .97; this.sun.intensity = m ? .7 : lerp(0, 3.1, sm(-.04, .3, el)); this.sun.color = m ? new T.Color('#8fa9e0') : col('#fff1dc', '#ff9a55', dusk)
    const L = m ? new T.Vector3(.4, .8, .3).normalize() : dir.clone().setY(Math.max(.16, dir.y)).normalize(), s = 160 / 1024
    this.sun.target.position.set(Math.round(at.x / s) * s, 0, Math.round(at.z / s) * s); this.sun.position.copy(this.sun.target.position).addScaledVector(L, 200)
    if (Math.abs(hour - this.last) > .7) { this.last = hour; const sc = new T.Scene(); sc.add(this.dome.clone()); const old = this.env; this.env = this.pm.fromScene(sc, 0, .1, 100); old?.dispose(); return true }
    return false
  }
}
const texts = new Map()
// Надпись: вывеска, табличка, имя над головой
export function label(text, { bg = '#0b1230', fg = '#fff', w = 512, h = 96, size = 54, round = 0 } = {}) {
  const k = [text, bg, fg, w, h, size, round].join('|')
  if (!texts.has(k)) {
    const [c, g] = cv(w, h); if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, round); g.fill() }
    let s = size; g.textAlign = 'center'; g.textBaseline = 'middle'; do g.font = `${s}px "Russo One", sans-serif`; while (g.measureText(text).width > w - 28 && (s -= 2) > 10)
    if (!bg) { g.lineWidth = 9; g.strokeStyle = '#05060fcc'; g.lineJoin = 'round'; g.strokeText(text, w / 2, h / 2 + 3) } g.fillStyle = fg; g.fillText(text, w / 2, h / 2 + 3)
    const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; texts.set(k, t)
    if (texts.size > 160) { const [o, old] = texts.entries().next().value; old.dispose(); texts.delete(o) }
  }
  return texts.get(k)
}
export function tag(text, { scale = 1, fg = '#fff', bg = null } = {}) { const s = new T.Sprite(new T.SpriteMaterial({ map: label(text, { bg, fg, round: 26 }), depthWrite: false, fog: false })); s.scale.set(2.6 * scale, .49 * scale, 1); s.renderOrder = 30; return s }
