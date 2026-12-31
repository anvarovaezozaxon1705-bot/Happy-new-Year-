import test from 'node:test'
import assert from 'node:assert/strict'
import { wins, randomPlayer } from './match.js'
test('сложный ИИ всегда обыгрывает случайные ходы', () => assert.equal(wins(6, randomPlayer), 6))
