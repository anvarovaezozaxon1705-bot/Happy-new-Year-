import test from 'node:test'
import assert from 'node:assert/strict'
import { initialBoard, legalMoves, applyMove, gameResult, positionKey, WHITE, BLACK } from '../src/checkers/engine.js'

const sq = s => (8 - +s[1]) * 8 + s.charCodeAt(0) - 97
const put = o => { const b = Array(64).fill(0); for (const k in o) b[sq(k)] = o[k]; return b }
const names = m => m.path.map(i => 'abcdefgh'[i & 7] + (8 - (i >> 3))).join(':')

test('начальная позиция и perft', () => {
  const b = initialBoard()
  assert.equal(b.filter(p => p === 1).length, 12)
  assert.equal(b.filter(p => p === -1).length, 12)
  assert.equal(b[sq('a1')], 1)
  const perft = (b, s, d) => d ? legalMoves(b, s).reduce((n, m) => n + perft(applyMove(b, m), -s, d - 1), 0) : 1
  assert.deepEqual([1, 2, 3, 4, 5, 6].map(d => perft(b, WHITE, d)), [7, 49, 302, 1469, 7482, 37986])
})
test('взятие обязательно, в том числе назад', () => {
  assert.deepEqual(legalMoves(put({ e5: 1, d4: -1, a1: 1 }), WHITE).map(names), ['e5:c3'])
})
test('множественное взятие', () => {
  const b = put({ c3: 1, d4: -1, f6: -1 })
  const [m] = legalMoves(b, WHITE)
  assert.equal(names(m), 'c3:e5:g7')
  assert.equal(applyMove(b, m).filter(p => p < 0).length, 0)
})
test('шашка, став дамкой, продолжает бой дамкой', () => {
  const b = put({ f6: 1, e7: -1, b6: -1 })
  const ms = legalMoves(b, WHITE)
  assert.deepEqual(ms.map(names), ['f6:d8:a5'])
  assert.equal(applyMove(b, ms[0])[sq('a5')], 2)
})
test('дальнобойная дамка выбирает поле приземления', () => {
  assert.deepEqual(legalMoves(put({ a1: 2, d4: -1 }), WHITE).map(names).sort(), ['a1:e5', 'a1:f6', 'a1:g7', 'a1:h8'])
  assert.deepEqual(legalMoves(put({ a1: 2, d4: -1, g5: -1 }), WHITE).map(names), ['a1:f6:h4'])
})
test('сбитую шашку нельзя перепрыгнуть дважды', () => {
  for (const m of legalMoves(put({ c1: 2, d2: -1, f4: -1, d6: -1, b4: -1 }), WHITE))
    assert.equal(new Set(m.caps).size, m.caps.length)
})
test('конец партии: нет шашек, запертость, ничья', () => {
  assert.equal(gameResult(put({ a1: 1 }), BLACK).winner, WHITE)
  assert.equal(gameResult(put({ a5: -1, b4: 1, c3: 1 }), BLACK).winner, WHITE)
  const b = put({ a1: 2, h4: -2 }), k = positionKey(b, WHITE)
  assert.equal(gameResult(b, WHITE, [k, k, k]).winner, 0)
  assert.equal(gameResult(b, WHITE, [], 30).winner, 0)
})
