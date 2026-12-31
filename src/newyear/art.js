// Рисунки праздника: всё в SVG. Вызываются только с готовыми значениями из data.js, пользовательский текст сюда не попадает.
const ball = [['r', '#ff8a80', '#d3202f', '#7f0d1b'], ['g', '#fff0b0', '#f2b632', '#a86a0c'], ['b', '#b8d8ff', '#3f7fe0', '#173b86'], ['w', '#fff', '#dfe9f8', '#9db3d6']]
export const DEFS = `<defs><radialGradient id="ny-snow" cx=".36" cy=".3" r=".85"><stop offset="0" stop-color="#fff"/><stop offset=".65" stop-color="#e3edfb"/><stop offset="1" stop-color="#a9c0e4"/></radialGradient><linearGradient id="ny-fir"><stop offset="0" stop-color="#2d8a5c"/><stop offset="1" stop-color="#135239"/></linearGradient>${ball.map(([i, a, c, d]) => `<radialGradient id="ny-${i}" cx=".33" cy=".28" r=".9"><stop offset="0" stop-color="${a}"/><stop offset=".45" stop-color="${c}"/><stop offset="1" stop-color="${d}"/></radialGradient>`).join('')}<radialGradient id="ny-glow"><stop offset="0" stop-color="#ffe9a8" stop-opacity=".95"/><stop offset="1" stop-color="#ffd76a" stop-opacity="0"/></radialGradient><radialGradient id="ny-orb" cx=".35" cy=".28" r=".9"><stop offset="0" stop-color="#bcd6ff"/><stop offset=".4" stop-color="#3b5fc0"/><stop offset="1" stop-color="#0d1a4a"/></radialGradient></defs>`

const pine = (x, y, s, c = '#1c4a63') => `<g transform="translate(${x} ${y}) scale(${s})" fill="${c}"><path d="M0-100 28-55H14L40-18H20L50 22H-50L-20-18H-40L-14-55H-28Z"/><path d="M0-100 14-78Q4-72-2-78T-14-78ZM-26-20Q-8-10 6-20T34-24L40-18H20L22-15Q0-4-16-15Z" fill="#fff" opacity=".85"/></g>`
// Земля шире экрана: на компьютере снег тянется до краёв
export const ground = y => `<ellipse cx="-260" cy="${y + 662}" rx="2300" ry="700" fill="#8fb0e0"/>${[[-160, 1], [158, 1.1], [-105, .6], [-330, 1.2], [310, .8], [430, 1.2], [-480, .9], [-640, 1.2], [600, 1], [780, 1.25], [-800, 1]].map(([x, s]) => pine(x, y - 18, s, s < .9 ? '#285f7c' : '#1c4a63')).join('')}<ellipse cx="120" cy="${y + 690}" rx="2600" ry="700" fill="#e9f1fd"/>`
export const star = (x, y, r, f = 'url(#ny-g)') => `<path d="${Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; return `${i ? 'L' : 'M'}${(x + Math.cos(a) * q).toFixed(1)} ${(y + Math.sin(a) * q).toFixed(1)}` }).join('')}Z" fill="${f}" stroke="#fff3c4" stroke-linejoin="round"/>`
const flake = (x, y, r) => `<g transform="translate(${x} ${y})" stroke="#fff" stroke-width="${r / 6}" stroke-linecap="round">${[0, 60, 120, 180, 240, 300].map(a => `<path transform="rotate(${a})" d="M0 0V${-r}M0 ${-r * .6}L${r * .25} ${-r * .85}M0 ${-r * .6}L${-r * .25} ${-r * .85}"/>`).join('')}</g>`
const bow = (x, y, s, c = '#e02a3a') => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0 0-8 20 0 16 8 20Z" fill="#9c1422"/><path d="M0 0C-8-16-26-14-24 0S-8 14 0 0C8-16 26-14 24 0S8 14 0 0Z" fill="${c}" stroke="#ff9aa2" stroke-width="1"/><circle r="5" fill="#9c1422"/></g>`
const orb = (x, y, r, c) => `<rect x="${x - r * .22}" y="${y - r * 1.28}" width="${r * .44}" height="${r * .4}" rx="1.5" fill="#d9a63a"/><circle cx="${x}" cy="${y}" r="${r}" fill="url(#ny-${c})"/>`
export const gift = (x, y, s, c, r) => `<g transform="translate(${x} ${y}) scale(${s})"><rect x="-26" y="-34" width="52" height="38" rx="3" fill="${c}"/><rect x="-30" y="-44" width="60" height="13" rx="3" fill="${c}"/><rect x="-30" y="-33" width="60" height="4" fill="#0003"/><rect x="-5" y="-44" width="10" height="48" fill="${r}"/><path d="M0-44C-6-60-24-58-20-48S-6-44 0-44 14-40 20-48 6-60 0-44" fill="none" stroke="${r}" stroke-width="5"/></g>`
export const wire = () => [0, 1, 2, 3, 4, 5, 6].map(k => { const x = k * 195; return `<path d="M${x} 6Q${x + 97} 62 ${x + 195} 6" fill="none" stroke="#0a1230" stroke-width="3"/>${[.1, .26, .42, .58, .74, .9].map((t, i) => { const X = x + t * 195, Y = 6 + 112 * t * (1 - t) + 9, c = 'rgbw'[(i + k * 6) % 4]; return `<g class="ny-lamp l${(i + k) % 3}"><circle cx="${X}" cy="${Y}" r="17" fill="url(#ny-glow)" opacity=".55"/><ellipse cx="${X}" cy="${Y}" rx="5.5" ry="8" fill="url(#ny-${c})"/></g>` }).join('')}` }).join('')

// ---------- снеговик ----------
// [ширина, высота, центр] для низа, середины и головы
const SHAPES = {
  classic: [[64, 64, -58], [50, 50, -140], [39, 39, -208]],
  plump: [[78, 78, -72], [58, 58, -176], [42, 42, -255]],
  slim: [[50, 62, -56], [40, 50, -138], [35, 35, -203]],
  two: [[80, 80, -74], null, [50, 50, -180]],
}
const SIZES = { s: .8, m: 1, l: 1.18 }
const EYES = {
  coal: '<g fill="#1c2440"><circle cx="-14" cy="-216" r="5.5"/><circle cx="14" cy="-216" r="5.5"/></g><g fill="#fff"><circle cx="-12.500" cy="-218" r="1.700"/><circle cx="15.500" cy="-218" r="1.700"/></g>',
  happy: '<path d="M-21-213Q-14-224-7-213M7-213Q14-224 21-213" fill="none" stroke="#1c2440" stroke-width="4" stroke-linecap="round"/>',
  wink: '<circle cx="-14" cy="-216" r="5.5" fill="#1c2440"/><circle cx="-12.500" cy="-218" r="1.700" fill="#fff"/><path d="M7-216H21" stroke="#1c2440" stroke-width="4" stroke-linecap="round"/>',
  glasses: '<g fill="#14204a" stroke="#f2b632" stroke-width="2.500"><rect x="-27" y="-225" width="23" height="17" rx="7"/><rect x="4" y="-225" width="23" height="17" rx="7"/><path d="M-4-218H4"/></g><path d="M-22-220-16-212M9-220 15-212" stroke="#fff" stroke-width="2" opacity=".6"/>',
}
const NOSES = {
  carrot: '<path d="M0-210 34-200 0-198Z" fill="#f28a2e"/><path d="M9-207 10-201M18-204 19-200" stroke="#c9661a" stroke-width="1.500"/>',
  button: '<circle cy="-203" r="6" fill="url(#ny-r)"/>',
  berry: '<path d="M-7-207Q0-211 7-207 7-196 0-192-7-196-7-207Z" fill="#e02a3a"/><path d="M-7-208 0-212 7-208 0-205Z" fill="#2d8a5c"/><path d="M-3-202V-201M3-202V-201M0-198V-197" stroke="#ffe39a" stroke-width="1.500"/>',
  star: star(0, -203, 8),
}
const SMILES = {
  smile: '<path d="M-16-192Q0-178 16-192" fill="none" stroke="#1c2440" stroke-width="4" stroke-linecap="round"/>',
  coal: '<g fill="#1c2440"><circle cx="-17" cy="-193" r="2.800"/><circle cx="-9" cy="-187.500" r="2.800"/><circle cy="-185.500" r="2.800"/><circle cx="9" cy="-187.500" r="2.800"/><circle cx="17" cy="-193" r="2.800"/></g>',
  laugh: '<path d="M-15-192H15Q13-176 0-176T-15-192Z" fill="#7f0d1b"/><path d="M-13-191.500H13V-188H-13Z" fill="#fff"/>',
  sly: '<path d="M-10-187Q6-182 17-194" fill="none" stroke="#1c2440" stroke-width="4" stroke-linecap="round"/>',
}
const HATS = {
  top: '<rect x="-46" y="-246" width="92" height="10" rx="5" fill="#141d42"/><path d="M-30-244-33-296H33L30-244Z" fill="#2a3a78"/><path d="M-31-256H31L30-244H-30Z" fill="#f2b632"/>',
  santa: '<path d="M-38-236Q-20-290 44-280 26-262 38-236Z" fill="#d3202f"/><rect x="-44" y="-246" width="88" height="17" rx="8.500" fill="#fff"/><circle cx="46" cy="-279" r="11" fill="#fff"/>',
  knit: '<path d="M-36-236Q-36-286 0-286T36-236Z" fill="#3f7fe0"/><path d="M-20-274V-246M0-284V-246M20-274V-246" stroke="#2a5fb8" stroke-width="3"/><rect x="-42" y="-248" width="84" height="18" rx="9" fill="#cfe0fa"/><circle cy="-290" r="11" fill="#cfe0fa"/>',
  crown: '<path d="M-34-238-31-280-15-260 0-290 15-260 31-280 34-238Z" fill="url(#ny-g)"/><g fill="#d3202f"><circle cy="-250" r="5"/><circle cx="-19" cy="-248" r="3.500"/><circle cx="19" cy="-248" r="3.500"/></g>',
  doppi: '<path d="M-37-234-31-268Q0-280 31-268L37-234Q0-244-37-234Z" fill="#12795a" stroke="#5fc9a5" stroke-width="1.500"/><path d="M-37-234-35-244Q0-254 35-244L37-234Q0-244-37-234Z" fill="#fff"/><g fill="none" stroke="#fff" stroke-width="2.500" stroke-linecap="round"><path d="M-20-250Q-24-264-14-264-8-262-13-257M8-253Q4-267 14-267 20-265 15-260"/></g>',
  none: '',
}
const scarf = (a, b, s) => `<path d="M-37-181Q0-158 37-181L42-166Q0-140-42-166Z" fill="${a}"/><path d="M16-160 34-108 16-104 4-154Z" fill="${b}"/><path d="M9-141 25-146M14-127 29-131M18-114 33-118" stroke="${s}" stroke-width="4"/>`
const SCARVES = {
  red: scarf('#d3202f', '#b81826', '#fff'), blue: scarf('#3f7fe0', '#2a5fb8', '#ffe39a'), green: scarf('#2d9a62', '#1b7347', '#fff'),
  bow: '<g transform="translate(0 -163)"><path d="M0 0-28-14V14ZM0 0 28-14V14Z" fill="#d3202f"/><path d="M-20-7V7M20-7V7" stroke="#f2b632" stroke-width="3"/><circle r="6" fill="#f2b632"/></g>', none: '',
}
const twig = 'stroke="#6b4529" stroke-width="7" stroke-linecap="round" fill="none"', L = 'M-46-134-106-168M-90-159-110-150M-92-160-98-182', Rr = 'M46-134 106-172M90-162 112-160M92-163 92-186'
const mitt = (x, y, a, c) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-12 0V-18Q-12-32 0-32T12-18V0Z" fill="${c}"/><path d="M10-10Q24-20 20-8L10 0Z" fill="${c}"/><rect x="-14" y="-3" width="28" height="9" rx="4" fill="#fff"/></g>`
const ARMS = {
  twigs: `<path d="${L}${Rr}" ${twig}/>`,
  mittens: `<path d="M-46-134-98-164M46-134 98-164" ${twig}/>${mitt(-98, -164, -40, '#d3202f')}${mitt(98, -164, 40, '#d3202f')}`,
  wave: `<path d="M-46-134-92-106M-80-114-88-94M46-134 90-196M80-182 100-184M84-187 82-208" ${twig}/>`,
  gift: `<path d="${L}M46-134 90-126" ${twig}/>${gift(92, -122, .85, '#2450a8', '#ffd76a')}`,
}
export const top = m => SHAPES[m.shape][2][2] // центр головы: по нему кадрируем кнопки
export function man(m, x = 0, y = 0, s = 1) {
  const [b, c, h] = SHAPES[m.shape], k = h[0] / 39, el = o => (o ? `<ellipse cy="${o[2]}" rx="${o[0]}" ry="${o[1]}" fill="url(#ny-snow)"/>` : ''), a = c || [60, 60, -96]
  const dot = (q, d) => `<circle cy="${q}" r="${d}"/>`
  return `<g transform="translate(${x} ${y}) scale(${s * SIZES[m.size]})"><ellipse cy="4" rx="${b[0] * 1.45}" ry="13" fill="#7d9cd0" opacity=".55"/>${el(b)}${el(c)}<g transform="translate(0 ${a[2]}) scale(${a[0] / 50}) translate(0 140)">${ARMS[m.arms]}</g>${el(h)}<g fill="#1c2440">${c ? dot(c[2] - 4, 5) + dot(c[2] + 18, 5) : ''}${dot(b[2] - 8, 5.5)}${c ? '' : dot(b[2] + 18, 5.5)}</g><g transform="translate(0 ${h[2]}) scale(${k}) translate(0 208)"><circle cx="-25" cy="-199" r="6" fill="#ff9aa2" opacity=".55"/><circle cx="25" cy="-199" r="6" fill="#ff9aa2" opacity=".55"/>${EYES[m.eyes]}${SMILES[m.smile]}${NOSES[m.nose]}${SCARVES[m.scarf]}${HATS[m.hat]}</g></g>`
}

// ---------- ёлка ----------
export const fir = `<ellipse cy="4" rx="104" ry="11" fill="#7d9cd0" opacity=".5"/><rect x="-13" y="-32" width="26" height="36" fill="#6b4529"/>${[[-28, 118, 110], [-92, 98, 100], [-150, 78, 92], [-200, 56, 84]].map(([b, w, h]) => `<path d="M0 ${b - h}Q${w * .35} ${b - h * .35} ${w} ${b}Q${w * .75} ${b + 13} ${w * .5} ${b + 3}Q${w * .25} ${b + 16} 0 ${b + 5}Q${-w * .25} ${b + 16} ${-w * .5} ${b + 3}Q${-w * .75} ${b + 13} ${-w} ${b}Q${-w * .35} ${b - h * .35} 0 ${b - h}Z" fill="url(#ny-fir)" stroke="#0e4430" stroke-width="1.5"/>`).join('')}`
// Половина ширины ёлки на этой высоте (от макушки -284 до низа -20)
export const half = y => (y < -284 || y > -14 ? 0 : 14 + (y + 284) / 264 * 92)
const chain = y => {
  const w = Math.max(24, half(y)), a = [-w, y - 4], c = [w, y + 8], m = [0, y + 12 + w * .22]
  const at = t => [(1 - t) ** 2 * a[0] + 2 * t * (1 - t) * m[0] + t * t * c[0], (1 - t) ** 2 * a[1] + 2 * t * (1 - t) * m[1] + t * t * c[1]], n = Math.max(3, Math.round(w / 13))
  return `<path d="M${a}Q${m} ${c}" stroke="#ffdf87" stroke-width="2" fill="none"/>${Array.from({ length: n + 1 }, (_, i) => { const [x, q] = at(i / n); return `<g class="ny-lamp l${i % 3}"><circle cx="${x}" cy="${q}" r="10" fill="url(#ny-glow)"/><circle cx="${x}" cy="${q}" r="3.2" fill="#fff6cf"/></g>` }).join('')}`
}
export const DECOR = {
  red: (x, y) => orb(x, y, 12, 'r'), gold: (x, y) => orb(x, y, 12, 'g'), blue: (x, y) => orb(x, y, 12, 'b'), white: (x, y) => orb(x, y, 12, 'w'),
  garland: (x, y) => chain(y), star: (x, y) => star(x, y, y < -270 ? 22 : 14), bow: (x, y) => bow(x, y - 3, .8), flake: (x, y) => flake(x, y, 13),
  cane: (x, y) => `<g transform="translate(${x} ${y}) rotate(12)" fill="none" stroke-linecap="round"><path d="M4 16V-6Q4-15-3-15T-10-6" stroke="#fff" stroke-width="7"/><path d="M4 16V-6Q4-15-3-15T-10-6" stroke="#d3202f" stroke-width="7" stroke-dasharray="5 7" stroke-linecap="butt"/></g>`,
  bell: (x, y) => `<g transform="translate(${x} ${y})"><circle cy="13" r="4" fill="#a86a0c"/><path d="M-14 11Q-9 5-9-3-9-13 0-13T9-3Q9 5 14 11Z" fill="url(#ny-g)"/><path d="M-8-14Q0-20 8-14" stroke="#d3202f" stroke-width="4" fill="none" stroke-linecap="round"/></g>`,
}
export const decor = d => (d.k === 'garland' ? DECOR.garland(0, d.y) : DECOR[d.k](d.x, d.y))
export const READY = [['garland', 0, -224], ['garland', 0, -166], ['garland', 0, -106], ['garland', 0, -50], ['red', -20, -190], ['gold', 26, -184], ['blue', -42, -128], ['bow', 2, -142], ['red', 36, -120], ['gold', -62, -66], ['cane', -12, -88], ['white', 60, -60], ['bell', 22, -74], ['red', -12, -24], ['flake', 44, -26], ['flake', -48, -26], ['star', 0, -288]].map(([k, x, y]) => ({ k, x, y }))
export const tree = (items, x = 0, y = 0, s = 1) => `<g transform="translate(${x} ${y}) scale(${s})">${fir}${[...items].sort((a, b) => (b.k === 'garland') - (a.k === 'garland')).map(decor).join('')}</g>`
export const target = `<circle r="46" fill="#d3202f"/><circle r="33" fill="#fff"/><circle r="20" fill="#d3202f"/><circle r="8" fill="#fff"/><circle cx="37" cy="32" r="19" fill="url(#ny-snow)"/><path d="M53 46 67 58M47 52 56 64" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".7"/>`
export const crystal = `<path d="M-33 46H33L23 28H-23Z" fill="#c98f22"/><circle cy="-8" r="44" fill="url(#ny-orb)"/>${star(0, -8, 17)}${flake(-25, -28, 7)}${flake(26, 6, 6)}`
export const snowball = '<circle r="26" fill="url(#ny-snow)" stroke="#8ba8d8" stroke-width="1.5"/>'
export const splat = '<path d="M0-30 9-12 28-18 20 0 32 14 12 14 6 32-6 17-24 25-18 6-34-4-14-10-16-28-3-14Z" fill="#fff"/>'
