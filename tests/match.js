import { initialBoard, legalMoves, applyMove, gameResult, positionKey, WHITE, BLACK } from '../src/checkers/engine.js'
import { bestMove, LEVELS } from '../src/checkers/ai.js'

// Сложный ИИ играет чёрными; возвращает победителя.
export function match(other) {
  LEVELS.hard.ms = 60
  let b = initialBoard(), side = WHITE, hist = [], quiet = 0, r
  while (!(r = gameResult(b, side, hist, quiet))) {
    hist.push(positionKey(b, side))
    const m = side === BLACK ? bestMove(b, side, 'hard', hist) : other(b, side)
    quiet = Math.abs(b[m.path[0]]) === 2 && !m.caps.length ? quiet + 1 : 0
    b = applyMove(b, m); side = -side
  }
  return r.winner
}
export const wins = (n, other) => Array.from({ length: n }, () => match(other)).filter(w => w === BLACK).length
export const randomPlayer = (b, s) => { const l = legalMoves(b, s); return l[(Math.random() * l.length) | 0] }
export const easyPlayer = (b, s) => bestMove(b, s, 'easy')
