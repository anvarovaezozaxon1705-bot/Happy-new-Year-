// Русские шашки. Доска — массив из 64 чисел:
// 0 пусто, 1 белая, 2 белая дамка, -1 чёрная, -2 чёрная дамка.
// Белые внизу (ряды 5–7) и ходят вверх. Ход: { path: [откуда, ...куда], caps: [сбитые] }.
export const WHITE = 1
export const BLACK = -1
const DIRS = [[-1, -1], [-1, 1], [1, -1], [1, 1]]
const inside = (r, c) => r >= 0 && r < 8 && c >= 0 && c < 8

export function initialBoard() {
  const b = Array(64).fill(0)
  for (let r = 0; r < 8; r++)
    for (let c = 0; c < 8; c++)
      if ((r + c) % 2) b[r * 8 + c] = r < 3 ? BLACK : r > 4 ? WHITE : 0
  return b
}

const lastRow = side => (side === WHITE ? 0 : 7)
const isKing = p => p === 2 || p === -2

// Прыжки из клетки. Уже сбитые шашки стоят на доске до конца хода,
// и второй раз перепрыгнуть их нельзя («турецкий удар»).
function jumps(b, from, king, side, caps) {
  const out = []
  const r0 = from >> 3, c0 = from & 7
  for (const [dr, dc] of DIRS) {
    let r = r0 + dr, c = c0 + dc
    if (king) while (inside(r, c) && b[r * 8 + c] === 0) { r += dr; c += dc }
    if (!inside(r, c)) continue
    const victim = r * 8 + c
    if (b[victim] * side >= 0 || caps.includes(victim)) continue
    r += dr; c += dc
    const group = []
    while (inside(r, c) && b[r * 8 + c] === 0) {
      group.push({ victim, to: r * 8 + c })
      if (!king) break
      r += dr; c += dc
    }
    if (group.length) out.push(group)
  }
  return out
}

function captures(b, from, king, side, path, caps, out) {
  const groups = jumps(b, from, king, side, caps)
  if (!groups.length) {
    if (caps.length) out.push({ path, caps })
    return
  }
  for (const group of groups) {
    const next = group.map(j => {
      const k = king || (j.to >> 3) === lastRow(side)
      return { ...j, k, caps: [...caps, j.victim] }
    })
    // Дамка обязана встать туда, откуда бой продолжается, если такое поле есть.
    const going = next.filter(j => jumps(b, j.to, j.k, side, j.caps).length)
    for (const j of going.length ? going : next)
      captures(b, j.to, j.k, side, [...path, j.to], j.caps, out)
  }
}

export function legalMoves(b, side) {
  const takes = []
  for (let i = 0; i < 64; i++) {
    const p = b[i]
    if (p * side <= 0) continue
    b[i] = 0
    captures(b, i, isKing(p), side, [i], [], takes)
    b[i] = p
  }
  if (takes.length) return takes
  const quiet = []
  for (let i = 0; i < 64; i++) {
    const p = b[i]
    if (p * side <= 0) continue
    for (const [dr, dc] of DIRS) {
      if (!isKing(p) && dr !== -side) continue
      let r = (i >> 3) + dr, c = (i & 7) + dc
      while (inside(r, c) && b[r * 8 + c] === 0) {
        quiet.push({ path: [i, r * 8 + c], caps: [] })
        if (!isKing(p)) break
        r += dr; c += dc
      }
    }
  }
  return quiet
}

export function applyMove(b, move) {
  const n = b.slice()
  const from = move.path[0], to = move.path[move.path.length - 1]
  let p = n[from]
  const side = Math.sign(p)
  n[from] = 0
  for (const v of move.caps) n[v] = 0
  if (move.path.some((s, i) => i && (s >> 3) === lastRow(side))) p = 2 * side
  n[to] = p
  return n
}

export const positionKey = (b, side) => b.join('') + side

// history — ключи всех позиций партии, quietKings — полуходы подряд только дамками без взятий.
export function gameResult(b, side, history = [], quietKings = 0) {
  if (!legalMoves(b, side).length) return { winner: -side, reason: b.some(p => p * side > 0) ? 'blocked' : 'captured' }
  const key = positionKey(b, side)
  if (history.filter(k => k === key).length >= 3) return { winner: 0, reason: 'repetition' }
  if (quietKings >= 30) return { winner: 0, reason: 'kings' }
  return null
}
