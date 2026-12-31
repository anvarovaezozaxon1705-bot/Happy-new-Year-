// Морской бой 10×10. Корабли не касаются друг друга даже углами.
export const FLEET = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1]
export const cells = ({ at, len, v }) => Array.from({ length: len }, (_, k) => at + k * (v ? 10 : 1))
export const fits = ({ at, len, v }) => at >= 0 && at < 100 && (v ? Math.floor(at / 10) : at % 10) + len <= 10
export function around(list) {
  const out = new Set()
  for (const c of list) for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const X = c % 10 + x, Y = Math.floor(c / 10) + y; if (X >= 0 && X < 10 && Y >= 0 && Y < 10) out.add(Y * 10 + X) }
  return out
}
export function canPlace(ships, ship, skip = -1) {
  if (!fits(ship)) return false
  const near = around(cells(ship)); return !ships.some((s, i) => i !== skip && cells(s).some(c => near.has(c)))
}
export function randomFleet(rnd = Math.random) {
  for (;;) {
    const ships = []
    for (const len of FLEET) for (let k = 0; k < 300; k++) { const s = { at: Math.floor(rnd() * 100), len, v: rnd() < .5 }; if (canPlace(ships, s)) { ships.push(s); break } }
    if (ships.length === FLEET.length) return ships
  }
}
// Поле соперника: shots — массив 100: null, 'miss', 'hit', 'sunk'
export const empty = () => Array(100).fill(null)
export function shoot(ships, shots, at) {
  if (shots[at]) return null
  const next = [...shots], ship = ships.find(s => cells(s).includes(at))
  if (!ship) { next[at] = 'miss'; return { shots: next, res: 'miss', won: false } }
  next[at] = 'hit'; const c = cells(ship), dead = c.every(i => next[i])
  if (dead) { for (const i of around(c)) next[i] ||= 'miss'; for (const i of c) next[i] = 'sunk' }
  return { shots: next, res: dead ? 'sunk' : 'hit', won: ships.every(s => cells(s).every(i => next[i] === 'sunk')) }
}
export const remaining = (ships, shots) => ships.filter(s => cells(s).some(i => shots[i] !== 'sunk')).map(s => s.len)
// Стрельба компьютера: видит только результаты выстрелов и какие корабли ещё на плаву
export function aim(shots, left, level, rnd = Math.random) {
  const open = shots.flatMap((s, i) => (s ? [] : [i])), hits = shots.flatMap((s, i) => (s === 'hit' ? [i] : [])), pick = l => l[Math.floor(rnd() * l.length)]
  if (level === 'easy' && !hits.length) return pick(open)
  const w = Array(100).fill(0)
  for (const len of left) for (const v of [false, true]) for (let at = 0; at < 100; at++) {
    const s = { at, len, v }; if (!fits(s)) continue
    const c = cells(s); if (c.some(i => shots[i] === 'miss' || shots[i] === 'sunk')) continue
    const on = c.filter(i => shots[i] === 'hit').length; if (hits.length && on < hits.length) continue
    for (const i of c) if (!shots[i]) w[i]++
  }
  const good = open.filter(i => w[i] > 0); if (!good.length) return pick(open)
  if (level !== 'hard') return pick(good)
  const top = Math.max(...good.map(i => w[i])); return pick(good.filter(i => w[i] === top))
}
