// Minimax (в форме negamax) с альфа-бета-отсечением и итеративным углублением.
import { legalMoves, applyMove, positionKey } from './engine.js'

const WIN = 100000
export const LEVELS = {
  easy: { depth: 2, ms: 300, noise: 45 },
  medium: { depth: 5, ms: 700, noise: 6 },
  hard: { depth: 14, ms: 1500, noise: 0 },
}

export function evaluate(b, side) {
  let score = 0
  for (let i = 0; i < 64; i++) {
    const p = b[i]
    if (!p) continue
    const s = Math.sign(p), r = i >> 3, c = i & 7
    let v
    if (p === 2 || p === -2) v = 330 + (r + c === 7 ? 25 : 0)
    else {
      const advance = s === 1 ? 7 - r : r
      v = 100 + advance * 4 + (advance === 6 ? 14 : 0)
      if (advance === 0) v += 9 // охрана последнего ряда
      if (c > 1 && c < 6 && r > 1 && r < 6) v += 6
    }
    score += s * v
  }
  return score * side
}

function ordered(moves) {
  return moves.sort((a, b) => b.caps.length - a.caps.length)
}

function search(b, side, depth, alpha, beta, ply, ctx) {
  if ((++ctx.nodes & 511) === 0 && Date.now() > ctx.stop) throw ctx
  const moves = legalMoves(b, side)
  if (!moves.length) return -WIN + ply
  // На горизонте досматриваем размены до спокойной позиции.
  if (depth <= 0 && (!moves[0].caps.length || ply > 40)) return evaluate(b, side)
  for (const m of ordered(moves)) {
    const v = -search(applyMove(b, m), -side, depth - 1, -beta, -alpha, ply + 1, ctx)
    if (v >= beta) return v
    if (v > alpha) alpha = v
  }
  return alpha
}

export function bestMove(board, side, level = 'medium', history = [], random = Math.random) {
  const { depth, ms, noise } = LEVELS[level]
  let list = ordered(legalMoves(board, side)).map(m => ({ m, v: 0 }))
  if (list.length < 2) return list[0]?.m ?? null
  const ctx = { nodes: 0, stop: Date.now() + ms }
  for (let d = 1; d <= depth; d++) {
    const scored = []
    try {
      let alpha = -Infinity
      for (const { m } of list) {
        const next = applyMove(board, m)
        // С шумом нужны точные оценки каждого хода, без него — обычное окно.
        let v = -search(next, -side, d - 1, -Infinity, noise ? Infinity : -alpha, 1, ctx)
        if (history.includes(positionKey(next, -side))) v -= Math.sign(v) * Math.min(Math.abs(v), 40)
        scored.push({ m, v })
        if (v > alpha) alpha = v
      }
    } catch (e) {
      if (e !== ctx) throw e
      break
    }
    list = scored.sort((a, b) => b.v - a.v)
    if (Math.abs(list[0].v) > WIN - 100) break
  }
  if (noise) list = list.map(x => ({ ...x, v: x.v + (random() - 0.5) * 2 * noise })).sort((a, b) => b.v - a.v)
  return list[0].m
}
