import { shuffle } from './durak.js'
// Уно, 108 карт. c: 0–3 цвет, 4 — чёрная карта. v: 0–9, skip, rev, +2, wild, +4.
export const COLORS = ['Красный', 'Жёлтый', 'Зелёный', 'Синий']
const pack = () => {
  const d = []
  for (let c = 0; c < 4; c++) { d.push([c, '0']); for (let k = 0; k < 2; k++) for (const v of ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'rev', '+2']) d.push([c, v]) }
  for (let k = 0; k < 4; k++) d.push([4, 'wild'], [4, '+4'])
  return d.map(([c, v], id) => ({ id, c, v }))
}
export function deal(n, rnd = Math.random) {
  const deck = shuffle(pack(), rnd), hands = Array.from({ length: n }, () => deck.splice(-7))
  const i = deck.findIndex(x => x.c < 4 && x.v.length === 1), [first] = deck.splice(i, 1)
  return { hands, deck, pile: [first], color: first.c, dir: 1, turn: 0, drawn: null, uno: null, winner: null, log: null }
}
export function legal(s) {
  if (s.winner !== null || s.uno !== null) return []
  const top = s.pile.at(-1), h = s.hands[s.turn]
  // «+4» можно класть, только если нет карты нужного цвета
  return h.filter(x => (s.drawn === null || x.id === s.drawn) && (x.c === s.color || (x.c < 4 && x.v === top.v) || x.v === 'wild' || (x.v === '+4' && !h.some(y => y.c === s.color))))
}
function take(s, i, n, rnd) {
  let got = 0
  for (; got < n; got++) {
    if (!s.deck.length) { if (s.pile.length < 2) break; const top = s.pile.pop(); s.deck = shuffle(s.pile, rnd); s.pile = [top] }
    s.hands[i].push(s.deck.pop())
  }
  return got
}
const next = (s, k = 1) => { const n = s.hands.length; return (((s.turn + s.dir * k) % n) + n) % n }
export function act(state, a, rnd = Math.random) {
  const s = structuredClone(state), i = s.turn
  if (a.t === 'uno' || a.t === 'miss') {
    if (s.uno === null) throw new Error('Сейчас не нужно')
    const who = s.uno; s.uno = null; s.log = { who, what: a.t }; if (a.t === 'miss') take(s, who, 2, rnd)
    return s
  }
  if (s.uno !== null || s.winner !== null) throw new Error('Так ходить нельзя')
  if (a.t === 'draw' && s.drawn === null) {
    const got = take(s, i, 1, rnd); s.log = { who: i, what: 'draw' }; s.drawn = got ? s.hands[i].at(-1).id : -1
    if (!legal(s).length) { s.drawn = null; s.turn = next(s) }
    return s
  }
  if (a.t === 'pass' && s.drawn !== null) { s.drawn = null; s.turn = next(s); return s }
  const x = a.t === 'play' && legal(s).find(x => x.id === a.id)
  if (!x || (x.c === 4 && !(a.color >= 0 && a.color < 4))) throw new Error('Так ходить нельзя')
  s.hands[i] = s.hands[i].filter(y => y.id !== x.id); s.pile.push(x); s.color = x.c === 4 ? a.color : x.c; s.drawn = null
  const left = s.hands[i].length; s.log = { who: i, what: 'play', v: x.v }
  if (!left) { s.winner = i; return s }
  if (left === 1) s.uno = i
  if (x.v === 'rev') s.dir *= -1
  const hit = next(s)
  if (x.v === '+2') take(s, hit, 2, rnd)
  if (x.v === '+4') take(s, hit, 4, rnd)
  s.turn = ['skip', '+2', '+4'].includes(x.v) || (x.v === 'rev' && s.hands.length === 2) ? next(s, 2) : hit
  return s
}
export function bot(s, rnd = Math.random) {
  if (s.uno !== null) return { t: rnd() < .92 ? 'uno' : 'miss' }
  const l = legal(s); if (!l.length) return { t: s.drawn === null ? 'draw' : 'pass' }
  const h = s.hands[s.turn], count = c => h.filter(x => x.c === c).length, danger = s.hands[next(s)].length < 3
  const score = x => (x.c === 4 ? (danger ? 6 : -10) : count(x.c)) + (['+2', 'skip', 'rev'].includes(x.v) ? (danger ? 8 : 1) : 0) + rnd()
  const x = l.reduce((a, b) => (score(b) > score(a) ? b : a)), color = [0, 1, 2, 3].reduce((a, b) => (count(b) > count(a) ? b : a))
  return { t: 'play', id: x.id, color }
}
