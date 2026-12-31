// Совместные задания в Ташкенте. Точки подбирает игра того, кто начал задание; ход задания считает сервер.
// near — случайные тротуары рядом: [от, до, сколько]; spots — места города; secs — время; pay — награда каждому.
export const COOP = [
  { id: 'tree', kind: 'meet', name: 'Фото у главной ёлки', text: 'Соберитесь все у ёлки на сквере', spots: ['square'], secs: 600, pay: 40000 },
  { id: 'circle', kind: 'dance', name: 'Новогодний хоровод', text: 'Встаньте вокруг ёлки и ходите 15 секунд, не расходясь', spots: ['square'], secs: 600, hold: 15, pay: 45000 },
  { id: 'photo', kind: 'pose', name: 'Замри для фото', text: 'Подойдите друг к другу и не двигайтесь 6 секунд', secs: 420, hold: 6, pay: 25000 },
  { id: 'gifts', kind: 'collect', name: 'Рассыпанные подарки', text: 'Дед Мороз уронил мешок. Разделитесь и соберите всё', near: [60, 340, 8], secs: 360, pay: 45000 },
  { id: 'lights', kind: 'collect', name: 'Гирлянды для махалли', text: 'Соберите гирлянды по соседним улицам', near: [90, 420, 10], secs: 480, pay: 55000 },
  { id: 'market', kind: 'collect', name: 'Стол на всю компанию', text: 'Алайский, Бродвей и цирк: продукты, кофе и торт', spots: ['alay', 'broadway', 'circus'], secs: 900, pay: 70000 },
  { id: 'tour', kind: 'collect', name: 'Экскурсия за вечер', text: 'Побывайте у театра, библиотеки, Humo Arena и в Magic City', spots: ['theatre', 'library', 'humo', 'magic'], secs: 1200, pay: 80000 },
  { id: 'fireworks', kind: 'split', name: 'Салют с разных точек', text: 'Встаньте каждый на свою точку одновременно', near: [70, 260, 0], secs: 360, hold: 3, pay: 50000 },
  { id: 'power', kind: 'split', name: 'Включить город', text: 'Три рубильника: Бродвей, сквер и Алайский. Нажать нужно вместе', near: [160, 420, 0], secs: 480, hold: 5, pay: 60000 },
  { id: 'samsa', kind: 'relay', name: 'Эстафета с горячей самсой', text: 'Точки берите по очереди: одному подряд нельзя', near: [60, 260, 6], secs: 360, pay: 50000 },
  { id: 'letter', kind: 'relay', name: 'Письмо по цепочке', text: 'Длинная эстафета. Передавайте друг другу по очереди', near: [120, 420, 8], secs: 600, pay: 70000 },
  { id: 'run', kind: 'race', name: 'Забег', text: 'Кто первый добежит. Машины и автобусы не считаются', near: [260, 420, 1], foot: true, secs: 300, pay: 20000, win: 40000 },
  { id: 'magicrace', kind: 'race', name: 'Гонка до Magic City', text: 'На машинах, кто первый', spots: ['magic'], car: true, secs: 900, pay: 25000, win: 60000 },
  { id: 'towerrace', kind: 'race', name: 'Кто первый у телебашни', text: 'Любым транспортом, кроме такси и метро', spots: ['tv'], secs: 1200, pay: 30000, win: 70000 },
  { id: 'wedding', kind: 'meet', name: 'Свадебный кортеж', text: 'Приезжайте к Humo Arena все на машинах', spots: ['humo'], car: true, secs: 900, pay: 60000 },
  { id: 'lift', kind: 'lift', name: 'Все в одну машину', text: 'Один за рулём, остальные садятся к нему. До Национального парка', spots: ['park'], secs: 1200, pay: 65000 },
  { id: 'bus', kind: 'bus', name: 'Вместе на автобусе', text: 'Сядьте все в один автобус и проедьте 40 секунд', secs: 900, hold: 40, pay: 50000 },
  { id: 'tag', kind: 'tag', name: 'Догонялки', text: 'Водит один. Коснулся другого — водит он. Пешком', secs: 180, pay: 30000 },
  { id: 'hide', kind: 'hide', name: 'Прятки', text: '40 секунд, чтобы спрятаться, потом ведущий ищет', secs: 280, pay: 45000 },
  { id: 'tea', kind: 'meet', name: 'Чай на Чорсу', text: 'Встретьтесь все на Чорсу. Можно на метро', spots: ['chorsu'], secs: 900, pay: 45000 },
]
const D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
export const spec = id => COOP.find(t => t.id === id)
export function begin(id, pts, ids, now, rnd = Math.random) {
  const t = spec(id), need = t?.kind === 'split' ? Math.min(4, ids.length) : t?.near ? t.near[2] : t?.spots?.length || 0
  if (!t || ids.length < 2) throw new Error('Для этого нужны хотя бы двое')
  if (!Array.isArray(pts) || pts.length < need || !pts.every(p => Number.isFinite(p?.x) && Number.isFinite(p?.y))) throw new Error('Здесь не нашлось места, попробуйте на другой улице')
  const it = t.kind === 'tag' || t.kind === 'hide' ? ids[Math.floor(rnd() * ids.length)] : null
  return { id, kind: t.kind, pts: pts.slice(0, need).map(p => ({ x: Math.round(p.x), y: Math.round(p.y), by: null })), end: now + t.secs * 1000, it, free: now + 8000, hide: t.kind === 'hide' ? now + 40000 : 0, found: [], last: null, since: null, held: 0 }
}
// people: [{id,x,y,v,car,bus,guest,fresh}] — все, кто на связи. Возвращает изменение и результат, если задание кончилось.
export function advance(s, people, now) {
  const t = spec(s.id), all = people.length > 1, done = (ok, winner = null) => ({ task: null, result: { id: s.id, ok, winner, it: s.it } })
  if (s.kind === 'tag') {
    if (now >= s.end) return done(true)
    let it = people.find(p => p.id === s.it); if (!it) { if (!people.length) return done(false); return { task: { ...s, it: people[0].id, free: now + 5000 } } }
    if (now < s.free || it.car || it.guest) return { task: s }
    const hit = people.find(p => p.id !== s.it && !p.car && !p.guest && !p.bus && D(p, it) < 3.2)
    return { task: hit ? { ...s, it: hit.id, last: s.it, free: now + 5000 } : s }
  }
  if (s.kind === 'hide') {
    const seeker = people.find(p => p.id === s.it), rest = people.filter(p => p.id !== s.it); if (!seeker || !rest.length) return done(false)
    if (now >= s.end) return done(true, 'hidden')
    if (now < s.hide) return { task: s }
    const found = rest.filter(p => !s.found.includes(p.id) && D(p, seeker) < 7).map(p => p.id), next = found.length ? { ...s, found: [...s.found, ...found] } : s
    return rest.every(p => next.found.includes(p.id)) ? done(true, 'seeker') : { task: next }
  }
  if (now >= s.end) return done(false)
  const at = (p, q, r) => D(p, q) < r
  if (s.kind === 'collect' || s.kind === 'relay') {
    let task = s
    s.pts.forEach((q, i) => {
      if (task.pts[i].by !== null || (s.kind === 'relay' && task.pts.findIndex(x => x.by === null) !== i)) return
      const who = people.find(p => at(p, q, t.spots ? 28 : 9) && !(s.kind === 'relay' && all && task.last === p.id))
      if (who) task = { ...task, last: who.id, pts: task.pts.map((x, k) => (k === i ? { ...x, by: who.id } : x)) }
    })
    return task.pts.every(q => q.by !== null) ? done(true) : { task }
  }
  if (s.kind === 'race') { const w = people.find(p => at(p, s.pts[0], t.spots ? 40 : 12) && (!t.foot || !(p.car || p.bus || p.guest)) && (!t.car || p.car)); return w ? done(true, w.id) : { task: s } }
  const q = s.pts[0], held = {
    meet: () => people.every(p => at(p, q, 40) && (!t.car || p.car || p.guest)),
    lift: () => { const d = people.filter(p => p.car); return d.length === 1 && people.every(p => p === d[0] || p.guest === d[0].id) && at(d[0], q, 60) },
    bus: () => people.every(p => p.bus && p.bus === people[0].bus),
    pose: () => people.every(p => Math.abs(p.v) < .3 && !p.car && !p.guest && !p.bus && at(p, people[0], 6)),
    dance: () => people.every(p => at(p, q, 24) && !p.car && !p.guest && Math.abs(p.v) > .3),
    split: () => { const free = [...people]; return s.pts.every(x => { const k = free.findIndex(p => at(p, x, 9)); if (k < 0) return false; free.splice(k, 1); return true }) },
  }[s.kind]()
  if (!all || !held) return { task: s.since === null ? s : { ...s, since: null, held: 0 } }
  const since = s.since ?? now; return now - since >= (t.hold || 0) * 1000 ? done(true) : { task: s.since === null ? { ...s, since } : s }
}
