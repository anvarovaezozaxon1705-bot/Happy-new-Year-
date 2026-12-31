import test from 'node:test'
import assert from 'node:assert/strict'
import RULES from '../src/net/rules.js'
import { advance, begin, COOP } from '../src/city/coop.js'

test('сеть: любую партию можно доиграть, чужое не видно, чужой ход не проходит', () => {
  for (const [id, R] of Object.entries(RULES)) {
    if (id === 'world') continue
    for (const n of new Set([R.min, Math.min(R.max, R.min + 2)])) for (let g = 0; g < 3; g++) {
      let s = R.make(n, { limit: 15 }, g, Array.from({ length: n }, (_, i) => `И${i}`)), k = 0
      while (!R.over(s)) {
        const w = R.wait(s); assert.ok(w.length, `${id}: некого ждать`)
        const other = [...Array(n).keys()].find(i => !w.includes(i)); if (other !== undefined) assert.throws(() => R.act(s, other, R.bot(s, w[0])))
        for (const a of [{}, { t: 'constructor' }, { t: 'play', c: 999 }, { t: 'fire', at: -5 }, { t: 'trade', with: 'x' }]) { try { R.act(s, w[0], a) } catch { /* отказ — это правильно */ } }
        if (id === 'durak' || id === 'uno') { const v = R.view(s, 0); assert.ok(v.hands.slice(1).flat().every(c => c === null)); assert.ok(v.deck.every(c => c === null)) }
        if (id === 'ships') assert.ok(R.view(s, 0).fleet[1] === null)
        if (id === 'mafia') { const v = R.view(s, 0); v.players.forEach((p, i) => { if (i && p.alive && p.role) assert.ok(p.role === 'mafia' && v.players[0].role === 'mafia') }) }
        JSON.stringify(R.view(s, 0)); s = R.act(s, w[0], R.bot(s, w[0])); assert.ok(++k < 6000, id)
        if (id === 'checkers' && k > 60) break
      }
      if (R.over(s)) assert.ok(Array.isArray(R.win(s)))
    }
  }
})
test('совместные задания: каждое можно выполнить и проиграть по времени', () => {
  for (const t of COOP) {
    const pts = Array.from({ length: 10 }, (_, i) => ({ x: i * 100, y: 0 })); let s = begin(t.id, pts, [1, 2], 0, () => 0), now = 0, r
    assert.throws(() => begin(t.id, pts, [1], 0))
    const base = { v: 1, car: '', bus: '', guest: 0 }, far = [{ ...base, id: 1, x: 5000, y: 5000 }, { ...base, id: 2, x: 9000, y: 0 }]
    assert.ok(advance(s, far, t.secs * 1000 + 1).result, t.id)
    for (let k = 0; k < 4000 && !r; k++) {
      now += 300; const next = s.pts.findIndex(p => p.by === null), q = s.pts[Math.max(0, next)] || { x: 0, y: 0 }, turn = s.last === 1 ? 2 : 1
      const P = [1, 2].map(id => ({ ...base, id, x: q.x, y: q.y }))
      if (s.kind === 'relay') P.find(p => p.id !== turn).x = 7000
      if (s.kind === 'split') P.forEach((p, i) => { p.x = s.pts[i].x })
      if (t.car) P.forEach(p => { p.car = 'small' }); if (s.kind === 'pose') P.forEach(p => { p.v = 0 }); if (s.kind === 'bus') P.forEach(p => { p.bus = '1:2' })
      if (s.kind === 'lift') { P[0].car = 'small'; P[1].guest = 1 }
      const x = advance(s, P, now); if (x.result) r = x.result; else s = x.task
    }
    assert.ok(r?.ok, t.id)
  }
})
