import test from 'node:test'
import assert from 'node:assert/strict'
import { wins, easyPlayer } from './match.js'
test('сложный ИИ сильнее лёгкого', () => { const n = wins(6, easyPlayer); assert.ok(n >= 4, `побед ${n} из 6`) })
