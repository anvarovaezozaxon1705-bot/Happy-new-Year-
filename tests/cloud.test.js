import test from 'node:test'
import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import { who } from '../server/who.js'
import { merge, plan } from '../src/merge.js'

const sign = (user, token, at) => { const q = new URLSearchParams({ auth_date: String(at), query_id: 'Q', signature: 'abc', user: JSON.stringify(user) }); const s = [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n'); q.set('hash', createHmac('sha256', createHmac('sha256', 'WebAppData').update(token).digest()).update(s).digest('hex')); return q.toString() }
test('вход: верим только подписи Telegram', async () => {
  const at = 1e9, ok = sign({ id: 7, first_name: 'Аня <b>' }, 't', at)
  assert.deepEqual(await who(ok, 't', at + 60), { id: '7', name: 'Аня b' })
  assert.equal(await who(ok, 'другой', at), null); assert.equal(await who(ok.replace('7', '8'), 't', at), null); assert.equal(await who(ok, 't', at + 4 * 86400), null)
  for (const x of ['', undefined, 'hash=', 'user=1&hash=zz']) assert.equal(await who(x, 't', at), null)
  assert.equal(await who(ok, undefined, at), null)
})
test('сохранение: что делать при входе', () => {
  const s = { started: true }, c = { rev: 3, state: {} }
  assert.equal(plan(s, {}, { rev: 0 }), 'put'); assert.equal(plan({ started: false }, {}, c), 'take'); assert.equal(plan(s, {}, c), 'merge')
  assert.equal(plan(s, { uid: '1', rev: 3 }, c), 'keep'); assert.equal(plan(s, { uid: '1', rev: 3, dirty: true }, c), 'put'); assert.equal(plan(s, { uid: '1', rev: 2 }, c), 'take'); assert.equal(plan(s, { uid: '1', rev: 2, dirty: true }, c), 'merge')
})
test('сохранение: два телефона объединяются без потерь', () => {
  const a = { started: true, world: { stage: 1, money: 9e6 }, games: { uno: 2 }, stats: { wins: 1, snow: 9 }, cards: [{ id: 'A' }], friends: [''], me: '' }, b = { world: { stage: 3, money: 5 }, games: { uno: 1, durak: 4 }, stats: { wins: 5 }, cards: [{ id: 'A' }, { id: 'B' }], friends: ['Лола'], me: 'Аня', predictions: 2 }
  for (const m of [merge(a, b), merge(b, a)]) { assert.equal(m.world.stage, 3); assert.deepEqual(m.games, { uno: 2, durak: 4 }); assert.deepEqual(m.stats, { wins: 5, snow: 9 }); assert.equal(m.cards.length, 2); assert.deepEqual(m.friends, ['Лола']); assert.equal(m.me, 'Аня'); assert.equal(m.predictions, 2); assert.equal(m.started, true) }
})
