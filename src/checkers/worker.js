import { bestMove } from './ai.js'

self.onmessage = ({ data: { id, board, side, level, history } }) =>
  self.postMessage({ id, move: bestMove(board, side, level, history) })
