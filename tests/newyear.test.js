import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { PLAY, playOf } from '../src/cards/play.js'
import { ALL, DECOR_NAMES, MAN, PARTS, RESULTS, SHOTS, deal, hit, swing } from '../src/newyear/data.js'
import { DECOR, READY, half, man, tree } from '../src/newyear/art.js'

test('праздник: предсказаний не меньше 30, без повторов в колоде', () => {
  assert.ok(ALL.length >= 30); assert.equal(new Set(ALL.map(f => f.t)).size, ALL.length); assert.equal(new Set(ALL.map(f => f.c)).size, 7)
  for (let i = 0; i < 200; i++) { const last = ALL[i % ALL.length].t, d = deal(last); assert.equal(new Set(d.map(f => f.t)).size, ALL.length); assert.notEqual(d.at(-1).t, last) }
})
test('праздник: каждая деталь снеговика и ёлки нарисована', () => {
  for (const [k, [, o]] of Object.entries(PARTS)) for (const v of Object.keys(o)) for (const shape of Object.keys(PARTS.shape[1])) assert.doesNotMatch(man({ ...MAN, shape, [k]: v }), /undefined|NaN/, `${k}: ${v}`)
  assert.deepEqual(Object.keys(DECOR), Object.keys(DECOR_NAMES)); assert.doesNotMatch(tree(READY), /undefined|NaN/); assert.ok(half(-30) > half(-200))
})
test('праздник: снежок попадает только в снеговика', () => {
  assert.equal(RESULTS.length, SHOTS + 1); for (let t = 0; t < 7; t += .1) { const x = swing(t); assert.ok(x > 60 && x < 330); assert.ok(hit(x, 380, x, 470)); assert.ok(!hit(x + 60, 380, x, 470)); assert.ok(!hit(x, 240, x, 470)) }
})
test('открытка: к Новому году игра прилагается сама, выбор сильнее, чужое не проходит', () => {
  assert.equal(playOf({ theme: 'newyear' }), 'newyear'); assert.equal(playOf({ theme: 'love' }), ''); assert.equal(playOf({ theme: 'newyear', play: '' }), ''); assert.equal(playOf({ theme: 'love', play: 'uno' }), 'uno'); assert.equal(playOf({ play: 'constructor' }), '')
  const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8'); for (const [, r] of Object.values(PLAY)) assert.ok(r.startsWith('newyear-') || app.includes(`${r}: `), r)
})
