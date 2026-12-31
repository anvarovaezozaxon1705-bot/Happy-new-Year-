// Подкидной дурак, 36 карт. Карта — число: достоинство c % 9 (0 — шестёрка … 8 — туз), масть c / 9.
export const RANKS = ['6', '7', '8', '9', '10', 'В', 'Д', 'К', 'Т']
export const SUITS = ['пики', 'червы', 'бубны', 'трефы']
export const rank = c => c % 9
export const suit = c => Math.floor(c / 9)
export function shuffle(a, rnd = Math.random) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]] } return a }

export const beats = (b, a, trump) => (suit(a) === suit(b) ? rank(b) > rank(a) : suit(b) === trump)
const order = (s, c) => rank(c) + (suit(c) === s.trump ? 20 : 0)
export const sorted = (s, hand) => [...hand].sort((a, b) => order(s, a) - order(s, b) || a - b)
const alive = (s, i) => s.hands[i].length > 0
const after = (s, i) => { for (let k = 1; k <= s.hands.length; k++) { const j = (i + k) % s.hands.length; if (alive(s, j)) return j } return i }

export function deal(n, rnd = Math.random) {
  const deck = shuffle(Array.from({ length: 36 }, (_, i) => i), rnd), hands = Array.from({ length: n }, () => deck.splice(-6))
  // Козырь лежит под колодой. Если колоду разобрали целиком (6 игроков), козырем станет масть последней карты.
  const trumpCard = deck.length ? deck[0] : hands[n - 1][5], s = { hands, deck, trumpCard, trump: suit(trumpCard), table: [], pile: 0, passed: [], taking: false, over: false, loser: null, log: null }
  let best = null
  hands.forEach((h, i) => h.forEach(c => { if (suit(c) === s.trump && (!best || c < best.c)) best = { c, i } }))
  return round(s, best ? best.i : 0)
}
function round(s, attacker) {
  s.table = []; s.passed = []; s.taking = false; s.attacker = attacker; s.defender = after(s, attacker); s.limit = Math.min(6, s.hands[s.defender].length); s.phase = 'attack'; s.turn = attacker
  return s
}
const throwable = (s, i) => (s.table.length >= s.limit ? [] : s.hands[i].filter(c => s.table.some(p => rank(p.a) === rank(c) || (p.b !== null && rank(p.b) === rank(c)))))
export function legal(s, i = s.turn) {
  if (s.over || i !== s.turn) return []
  if (s.phase === 'attack') return s.hands[i]
  if (s.phase === 'throw') return throwable(s, i)
  const open = s.table.find(p => p.b === null)
  return s.hands[i].filter(c => beats(c, open.a, s.trump))
}
// Кто ещё может подкинуть. Тех, кому нечего, пропускаем сразу.
function throwers(s) {
  const n = s.hands.length
  for (let k = 0; k < n; k++) { const i = (s.attacker + k) % n; if (i !== s.defender && !s.passed.includes(i) && throwable(s, i).length) { s.phase = 'throw'; s.turn = i; return s } }
  return finish(s)
}
function finish(s) {
  const cards = s.table.flatMap(p => (p.b === null ? [p.a] : [p.a, p.b])), d = s.defender, n = s.hands.length, took = s.taking
  if (took) s.hands[d].push(...cards); else s.pile += cards.length
  const line = [s.attacker, ...Array.from({ length: n }, (_, k) => (s.attacker + k) % n).filter(i => i !== s.attacker && i !== d), d]
  for (const i of line) while (s.hands[i].length < 6 && s.deck.length) s.hands[i].push(s.deck.pop())
  const left = s.hands.map((_, i) => i).filter(i => alive(s, i))
  s.log = { who: d, what: took ? 'took' : 'beat' }; s.gone = s.table; s.k = (s.k || 0) + 1
  if (left.length <= 1) return Object.assign(s, { over: true, loser: left[0] ?? null, table: [], taking: false })
  return round(s, took || !alive(s, d) ? after(s, d) : d)
}
export function act(state, a) {
  const s = structuredClone(state), i = s.turn
  if (a.t === 'play') {
    if (!legal(s).includes(a.c)) throw new Error('Так ходить нельзя')
    s.hands[i] = s.hands[i].filter(c => c !== a.c)
    if (s.phase === 'defend') { s.table.find(p => p.b === null).b = a.c; s.passed = []; s.log = { who: i, what: 'defend' }; return throwers(s) }
    s.table.push({ a: a.c, b: null }); s.log = { who: i, what: 'attack' }
    if (s.taking) return throwers(s)
    s.phase = 'defend'; s.turn = s.defender; return s
  }
  if (a.t === 'take' && s.phase === 'defend') { s.taking = true; s.passed = []; return throwers(s) }
  if (a.t === 'pass' && s.phase === 'throw') { s.passed.push(i); return throwers(s) }
  throw new Error('Так ходить нельзя')
}
// Компьютер смотрит только в свои карты
export function bot(s) {
  const l = sorted(s, legal(s)), late = s.deck.length < 4
  if (s.phase === 'attack') {
    const pair = l.find(c => suit(c) !== s.trump && rank(c) < 5 && l.some(o => o !== c && rank(o) === rank(c)))
    return { t: 'play', c: pair ?? l[0] }
  }
  if (s.phase === 'throw') { const c = l.find(c => late ? !s.taking || order(s, c) < 7 : order(s, c) < (s.taking ? 4 : 6)); return c === undefined ? { t: 'pass' } : { t: 'play', c } }
  if (!l.length) return { t: 'take' }
  const c = l[0]
  return !late && order(s, c) >= 25 && s.table.length < 3 ? { t: 'take' } : { t: 'play', c }
}
