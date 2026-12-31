import { shuffle } from './durak.js'
// Монополия по Ташкенту. Все суммы в тысячах сумов.
export const GROUPS = ['#a0673c', '#7fd4ff', '#ff5fb0', '#ff9330', '#f0353f', '#ffd92e', '#26b562', '#3f6bff']
const st = (n, g, price, rent) => ({ t: 'street', n, g, price, rent, house: 50 * (1 + (g >> 1)) })
const metro = n => ({ t: 'metro', n, price: 200 }), util = n => ({ t: 'util', n, price: 150 }), chance = { t: 'chance', n: 'Шанс' }, fund = { t: 'fund', n: 'Казна' }
export const BOARD = [
  { t: 'start', n: 'Старт' }, st('Сергели', 0, 60, 3), fund, st('Бектемир', 0, 60, 4), { t: 'tax', n: 'Налог', sum: 200 }, metro('Метро Чиланзар'), st('Куйлюк', 1, 100, 6), chance, st('Янгихаёт', 1, 100, 6), st('Карасу', 1, 120, 8),
  { t: 'jam', n: 'Пробка' }, st('Чиланзар', 2, 140, 10), util('Электросети'), st('Новза', 2, 140, 10), st('Magic City', 2, 160, 12), metro('Метро Космонавтов'), st('Цирк', 3, 180, 14), fund, st('Чорсу', 3, 180, 14), st('Хаст-Имам', 3, 200, 16),
  { t: 'rest', n: 'Чайхана' }, st('Юнусабад', 4, 220, 18), chance, st('Телебашня', 4, 220, 18), st('Минор', 4, 240, 20), metro('Метро Минор'), st('Анхор', 5, 260, 22), st('Национальный парк', 5, 260, 22), util('Водоканал'), st('Humo Arena', 5, 280, 24),
  { t: 'tojam', n: 'Все в пробку' }, st('Алайский базар', 6, 300, 26), st('Бродвей', 6, 300, 26), fund, st('Сквер Амира Темура', 6, 320, 28), metro('Метро Навои'), chance, st('Tashkent City', 7, 350, 35), { t: 'tax', n: 'Налог на роскошь', sum: 100 }, st('Nest One', 7, 400, 50),
]
const JAM = 10, UP = [1, 5, 14, 34, 44, 52]
export const group = c => BOARD.flatMap((b, i) => (b.t === 'street' ? b.g === BOARD[c].g : b.t === BOARD[c].t) ? [i] : [])
export const rentAt = (c, h) => Math.round(BOARD[c].rent * UP[h] / 5) * 5 || BOARD[c].rent
const CARDS = [
  ['Свадьба у соседей. Подарили за танец', { sum: 50 }], ['Выигрыш в розыгрыше на Чорсу', { sum: 100 }], ['Кешбэк за год', { sum: 45 }], ['Продаёшь старый «Дамас»', { sum: 150 }], ['Премия к Новому году', { sum: 200 }], ['День рождения: каждый дарит по 25', { gift: 25 }],
  ['Угощаешь всю махаллю пловом', { sum: -100 }], ['Штраф с камеры на проспекте', { sum: -50 }], ['Сломался кондиционер', { sum: -75 }], ['Замена трамблёра', { sum: -40 }], ['Ремонт: 25 за каждый дом', { fix: 25 }],
  ['Гулять на Бродвей', { to: 32 }], ['Срочно на Чорсу за специями', { to: 18 }], ['Возвращайся на Старт', { to: 0 }], ['Билет на концерт в Humo Arena', { to: 29 }], ['Не туда свернул навигатор: три клетки назад', { back: 3 }],
  ['Перекрыли проспект. Стоишь в пробке', { jam: 1 }], ['Знаешь объезд: пропуск из пробки', { free: 1 }],
]
export function deal(n, limit = 0, rnd = Math.random) {
  return { players: Array.from({ length: n }, () => ({ money: 1500, pos: 0, jam: 0, free: 0, out: false })), own: {}, turn: 0, phase: 'roll', dice: null, doubles: 0, again: false, asked: false, round: 1, limit, cards: shuffle(CARDS.map((_, i) => i), rnd), card: null, to: null, winner: null, log: [] }
}
export const mine = (s, i) => Object.keys(s.own).map(Number).filter(c => s.own[c].o === i)
export const full = (s, c) => { const o = s.own[c]?.o; return o !== undefined && group(c).every(k => s.own[k]?.o === o) }
export function rent(s, c) {
  const x = s.own[c], b = BOARD[c]; if (!x || x.m) return 0
  const n = group(c).filter(k => s.own[k]?.o === x.o).length
  if (b.t === 'metro') return 25 * 2 ** (n - 1)
  if (b.t === 'util') return (s.dice ? s.dice[0] + s.dice[1] : 7) * (n === 2 ? 10 : 4)
  return x.h ? rentAt(c, x.h) : b.rent * (full(s, c) ? 2 : 1)
}
export const worth = (s, i) => s.players[i].money + mine(s, i).reduce((a, c) => a + BOARD[c].price * (s.own[c].m ? .5 : 1) + s.own[c].h * (BOARD[c].house || 0), 0)
export const raise = (s, i) => mine(s, i).reduce((a, c) => a + (s.own[c].m ? 0 : BOARD[c].price / 2) + s.own[c].h * (BOARD[c].house || 0) / 2, 0)
const hs = (s, c) => group(c).map(k => s.own[k]?.h || 0), clean = (s, c) => BOARD[c].t !== 'street' || hs(s, c).every(h => !h)
export const unmort = c => Math.round(BOARD[c].price * .55)
export const can = {
  build: (s, i, c) => BOARD[c].t === 'street' && s.own[c]?.o === i && full(s, c) && group(c).every(k => !s.own[k].m) && s.own[c].h < 5 && s.own[c].h === Math.min(...hs(s, c)) && s.players[i].money >= BOARD[c].house,
  sell: (s, i, c) => s.own[c]?.o === i && s.own[c].h > 0 && s.own[c].h === Math.max(...hs(s, c)),
  mort: (s, i, c) => s.own[c]?.o === i && !s.own[c].m && clean(s, c),
  unmort: (s, i, c) => s.own[c]?.o === i && s.own[c].m && s.players[i].money >= unmort(c),
}
export const tradable = (s, i) => mine(s, i).filter(c => clean(s, c))
export const fair = (s, t) => {
  const me = s.players[t.from], he = s.players[t.with]
  return t.with !== t.from && !he.out && t.give.length + t.get.length > 0 && t.give.every(c => tradable(s, t.from).includes(c)) && t.get.every(c => tradable(s, t.with).includes(c)) && (t.cash >= 0 ? me.money >= t.cash : he.money >= -t.cash)
}

// {} — кто ходит, {2} — игрок номер 2. Имена подставляет экран
const say = (s, text) => { s.log = [text.replaceAll('{}', `{${s.turn}}`), ...s.log].slice(0, 5) }
const settle = s => { const p = s.players[s.turn]; if (p.money < 0) s.phase = 'debt'; else s.phase = s.again && !p.jam ? 'roll' : 'end'; return s }
function charge(s, n, to = null) { s.players[s.turn].money -= n; if (to !== null) s.players[to].money += n; s.to = to }
function goto(s, c, bonus = true) { const p = s.players[s.turn]; if (bonus && c < p.pos) { p.money += 200; say(s, '{} проходит Старт: +200') } p.pos = c }
function jam(s) { const p = s.players[s.turn]; p.pos = JAM; p.jam = 1; s.again = false; say(s, '{} стоит в пробке') }
function land(s) {
  const p = s.players[s.turn], c = p.pos, b = BOARD[c], x = s.own[c]
  if (b.price) {
    if (!x) { s.phase = 'buy'; return s }
    if (x.o !== s.turn && !x.m) { const r = rent(s, c); charge(s, r, x.o); say(s, `{} платит ${r} за «${b.n}». Владелец: {${x.o}}`) }
  }
  if (b.t === 'tax') { charge(s, b.sum); say(s, `{} платит налог ${b.sum}`) }
  if (b.t === 'tojam') jam(s)
  if (b.t === 'chance' || b.t === 'fund') {
    const k = s.cards.shift(); s.cards.push(k); const [text, e] = CARDS[k]; s.card = text; say(s, `{}: ${text}`)
    if (e.sum > 0) p.money += e.sum
    if (e.sum < 0) charge(s, -e.sum)
    if (e.gift) s.players.forEach((q, i) => { if (i !== s.turn && !q.out) { const g = Math.min(e.gift, q.money); q.money -= g; p.money += g } })
    if (e.fix) charge(s, e.fix * mine(s, s.turn).reduce((a, c) => a + s.own[c].h, 0))
    if (e.free) p.free++
    if (e.jam) jam(s)
    if (e.back) { goto(s, (c + 40 - e.back) % 40, false); return land(s) }
    if (e.to !== undefined) { goto(s, e.to); return land(s) }
  }
  return settle(s)
}
function finish(s) {
  const l = s.players.flatMap((p, i) => (p.out ? [] : [i])); if (l.length === 1) { s.winner = l[0]; return true }
  if (s.limit && s.round > s.limit) { s.winner = l.reduce((a, b) => (worth(s, b) > worth(s, a) ? b : a)); return true }
  return false
}
function next(s) {
  const n = s.players.length; let i = s.turn
  do { i = (i + 1) % n; if (i === 0) s.round++ } while (s.players[i].out)
  if (finish(s)) return s
  return Object.assign(s, { turn: i, phase: 'roll', dice: null, doubles: 0, again: false, asked: false, card: null, to: null })
}
export function act(state, a, rnd = Math.random) {
  const s = structuredClone(state), i = s.turn, p = s.players[i], no = () => { throw new Error('Так нельзя') }
  if (s.winner !== null) no()
  if (Object.hasOwn(can, a.t)) {
    if (!Object.hasOwn(s.own, a.c) || !can[a.t](s, i, a.c)) no()
    const x = s.own[a.c], b = BOARD[a.c]
    if (a.t === 'build') { x.h++; p.money -= b.house; say(s, `{} строит: «${b.n}»`) }
    if (a.t === 'sell') { x.h--; p.money += b.house / 2 }
    if (a.t === 'mort') { x.m = true; p.money += b.price / 2; say(s, `{} закладывает «${b.n}»`) }
    if (a.t === 'unmort') { x.m = false; p.money -= unmort(a.c) }
    return s.phase === 'debt' && p.money >= 0 ? settle(s) : s
  }
  if (a.t === 'trade') {
    if (!fair(s, a) || a.from !== i || s.phase === 'debt') no()
    s.asked = true; if (!a.ok) { say(s, `{${a.with}} отказывается от обмена`); return s }
    for (const c of a.give) s.own[c].o = a.with
    for (const c of a.get) s.own[c].o = i
    p.money -= a.cash; s.players[a.with].money += a.cash; say(s, `{} и {${a.with}} договорились об обмене`); return s
  }
  if (s.phase === 'roll') {
    if (p.jam && a.t === 'pay' && p.money >= 50) { p.money -= 50; p.jam = 0; say(s, '{} платит 50 и выезжает'); return s }
    if (p.jam && a.t === 'free' && p.free) { p.free--; p.jam = 0; say(s, '{} уходит в объезд'); return s }
    if (a.t !== 'roll') no()
    const d = [1 + Math.floor(rnd() * 6), 1 + Math.floor(rnd() * 6)], dbl = d[0] === d[1]; s.dice = d; s.card = null; s.again = false
    if (p.jam) {
      if (!dbl && p.jam < 3) { p.jam++; say(s, '{} всё ещё в пробке'); s.phase = 'end'; return s }
      p.jam = 0; if (!dbl) { charge(s, 50); say(s, '{} платит 50 и выезжает') }
    } else if (dbl) { s.doubles++; if (s.doubles === 3) { say(s, 'Третий дубль подряд'); jam(s); return settle(s) } s.again = true }
    goto(s, (p.pos + d[0] + d[1]) % 40); return land(s)
  }
  if (s.phase === 'buy') {
    const c = p.pos, b = BOARD[c]
    if (a.t === 'buy' && p.money >= b.price) { p.money -= b.price; s.own[c] = { o: i, h: 0, m: false }; say(s, `{} покупает «${b.n}»`); return settle(s) }
    if (a.t === 'skip') { say(s, `{} не покупает «${b.n}»`); return settle(s) }
    no()
  }
  if (s.phase === 'debt' && a.t === 'bankrupt' && p.money + raise(s, i) < 0) {
    for (const c of mine(s, i)) { p.money += s.own[c].h * (BOARD[c].house || 0) / 2; if (s.to === null) delete s.own[c]; else Object.assign(s.own[c], { o: s.to, h: 0 }) }
    if (s.to !== null) s.players[s.to].money += p.money
    p.money = 0; p.out = true; say(s, '{} выбывает: деньги кончились'); return finish(s) ? s : next(s)
  }
  if (s.phase === 'end' && a.t === 'end') return next(s)
  return no()
}

// ---------- компьютер ----------
const near = (s, i, c) => group(c).filter(k => k !== c && s.own[k]?.o === i).length
const value = (s, i, c) => { const n = group(c).length - 1, k = near(s, i, c); return BOARD[c].price * (BOARD[c].t !== 'street' ? 1 + k * .25 : k === n ? 2.4 : 1 + k * .35) * (s.own[c]?.m ? .7 : 1) }
export function agrees(s, t) {
  const gain = t.give.reduce((a, c) => a + value(s, t.with, c), 0) + t.cash, loss = t.get.reduce((a, c) => a + value(s, t.with, c), 0)
  const helps = t.get.some(c => BOARD[c].t === 'street' && near(s, t.from, c) + t.get.filter(k => k !== c && group(c).includes(k)).length === group(c).length - 1)
  return gain >= loss * (helps ? 1.5 : 1.1)
}
export function bot(s) {
  const i = s.turn, p = s.players[i], all = mine(s, i), low = l => l.reduce((a, b) => (value(s, i, b) < value(s, i, a) ? b : a))
  if (s.phase === 'debt') {
    if (p.money + raise(s, i) < 0) return { t: 'bankrupt' }
    const m = all.filter(c => can.mort(s, i, c)), h = all.filter(c => can.sell(s, i, c)); return m.length ? { t: 'mort', c: low(m) } : { t: 'sell', c: low(h) }
  }
  if (s.phase === 'buy') { const c = p.pos, b = BOARD[c].price, k = group(c), need = near(s, i, c) || k.some(x => s.own[x] && s.own[x].o !== i); return { t: p.money >= b + (need ? 20 : 120) ? 'buy' : 'skip' } }
  if (s.phase === 'roll') { if (p.jam) { if (p.free) return { t: 'free' }; if (p.money > 400 && Object.keys(s.own).length < 24) return { t: 'pay' } } return { t: 'roll' } }
  const b = all.filter(c => can.build(s, i, c) && p.money - BOARD[c].house > 180); if (b.length) return { t: 'build', c: b.at(-1) }
  const u = all.filter(c => can.unmort(s, i, c) && p.money - unmort(c) > 450); if (u.length) return { t: 'unmort', c: u.at(-1) }
  if (!s.asked && s.round % 2 === 0) for (const c of all) {
    if (BOARD[c].t !== 'street' || full(s, c)) continue
    const miss = group(c).filter(k => s.own[k]?.o !== i); if (miss.length !== 1 || !s.own[miss[0]]) continue
    const cash = Math.round(BOARD[miss[0]].price * 1.6 / 10) * 10, t = { t: 'trade', from: i, with: s.own[miss[0]].o, give: [], get: miss, cash }
    if (p.money - cash > 150 && fair(s, t)) return t
  }
  return { t: 'end' }
}
