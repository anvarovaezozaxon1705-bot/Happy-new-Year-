import test from 'node:test'
import assert from 'node:assert/strict'
import * as D from '../src/games/durak.js'
import * as U from '../src/games/uno.js'
import * as S from '../src/games/ships.js'
import * as T from '../src/games/tictac.js'
import * as M from '../src/games/mafia.js'

const seeded = s => () => { s = (s * 48271) % 2147483647; return s / 2147483647 }

test('дурак: карты не теряются, ходы законны, партия заканчивается', () => {
  for (let g = 0; g < 600; g++) {
    const r = seeded(g + 1), n = 2 + g % 5; let s = D.deal(n, r), k = 0
    while (!s.over) {
      const all = [...s.hands.flat(), ...s.deck, ...s.table.flatMap(p => (p.b === null ? [p.a] : [p.a, p.b]))]
      assert.equal(new Set(all).size, all.length); assert.equal(all.length + s.pile, 36)
      assert.ok(s.table.length <= s.limit); assert.notEqual(s.attacker, s.defender)
      // Половина партий — случайные ходы, чтобы проверить редкие положения
      const l = D.legal(s), x = l[Math.floor(r() * l.length)]
      s = D.act(s, g % 2 ? D.bot(s) : s.phase === 'attack' || (x !== undefined && r() < .7) ? { t: 'play', c: x } : { t: s.phase === 'defend' ? 'take' : 'pass' })
      assert.ok(++k < 3000, 'партия не закончилась')
    }
    assert.ok(s.hands.filter(h => h.length).length <= 1)
  }
})
test('дурак: что чем бьётся', () => {
  assert.ok(D.beats(3, 2, 1)); assert.ok(!D.beats(2, 3, 1)); assert.ok(D.beats(9, 8, 1)); assert.ok(!D.beats(18, 8, 1)); assert.ok(!D.beats(8, 9, 1))
  assert.throws(() => D.act(D.deal(2, seeded(3)), { t: 'pass' }))
})
test('уно: 108 карт на месте, партия заканчивается', () => {
  for (let g = 0; g < 400; g++) {
    const r = seeded(g + 7), n = 2 + g % 5; let s = U.deal(n, r), k = 0
    while (s.winner === null) {
      const all = [...s.hands.flat(), ...s.deck, ...s.pile].map(x => x.id); assert.equal(all.length, 108); assert.equal(new Set(all).size, 108)
      s = U.act(s, U.bot(s, r), r); assert.ok(++k < 5000)
    }
    assert.equal(s.hands[s.winner].length, 0)
  }
})
test('уно: действие карт', () => {
  const base = v => ({ hands: [[{ id: 1, c: 0, v }, { id: 2, c: 1, v: '5' }, { id: 3, c: 1, v: '6' }], [{ id: 4, c: 2, v: '1' }], [{ id: 5, c: 2, v: '2' }]], deck: [6, 7, 8, 9, 10].map(id => ({ id, c: 3, v: '1' })), pile: [{ id: 0, c: 0, v: '3' }], color: 0, dir: 1, turn: 0, drawn: null, uno: null, winner: null })
  let s = U.act(base('+2'), { t: 'play', id: 1 }); assert.equal(s.hands[1].length, 3); assert.equal(s.turn, 2)
  s = U.act(base('skip'), { t: 'play', id: 1 }); assert.equal(s.turn, 2)
  s = U.act(base('rev'), { t: 'play', id: 1 }); assert.equal(s.turn, 2); assert.equal(s.dir, -1)
  const b = base('1'); b.hands[0] = [{ id: 1, c: 4, v: '+4' }, { id: 2, c: 0, v: '5' }]
  assert.deepEqual(U.legal(b).map(x => x.id), [2]) // есть красная — «+4» нельзя
  s = U.act(b, { t: 'play', id: 2 }); assert.equal(s.uno, 0); assert.equal(U.act(s, { t: 'miss' }).hands[0].length, 3); assert.equal(U.act(s, { t: 'uno' }).hands[0].length, 1)
})
test('морской бой: флот по правилам, компьютер всегда добивает', () => {
  let hard = 0, easy = 0
  for (let g = 0; g < 60; g++) for (const level of ['easy', 'hard']) {
    const r = seeded(g + 11), f = S.randomFleet(r); assert.equal(f.length, 10)
    f.forEach((s, i) => assert.ok(S.canPlace(f, s, i)))
    let shots = S.empty(), n = 0, won = false
    while (!won) { const at = S.aim(shots, S.remaining(f, shots), level, r), q = S.shoot(f, shots, at); assert.ok(q, 'выстрел в ту же клетку'); shots = q.shots; won = q.won; n++ }
    assert.ok(n <= 100); if (level === 'hard') hard += n; else easy += n
  }
  assert.ok(hard < easy); assert.ok(!S.fits({ at: 8, len: 3, v: false }))
})
test('крестики-нолики: сложный компьютер не проигрывает', () => {
  const r = seeded(5)
  for (let g = 0; g < 200; g++) {
    const me = g % 2 ? 'X' : 'O', b = Array(9).fill(null)
    while (!T.line(b) && T.free(b).length) { const side = b.filter(Boolean).length % 2 ? 'O' : 'X', f = T.free(b); b[side === me ? T.bestMove(b, 'hard', r) : f[Math.floor(r() * f.length)]] = side }
    const l = T.line(b); assert.ok(!l || b[l[0]] === me)
  }
})
test('мафия: роли, ночь, победа', () => {
  for (let n = M.MIN; n <= M.MAX; n++) for (let g = 0; g < 60; g++) {
    const r = seeded(g * 13 + n); let s = M.start(Array.from({ length: n }, (_, i) => `И${i}`), r), k = 0
    assert.equal(s.players.filter(p => p.role === 'mafia').length, M.mafiaCount(n))
    while (!s.winner) {
      for (const i of M.living(s)) { const t = M.targets(s, i); s = M.choose(s, i, t[Math.floor(r() * t.length)]) }
      const before = M.living(s).length; s = M.dawn(s); assert.equal(M.living(s).length, before - (s.news.victim === null ? 0 : 1))
      if (!s.winner) { const l = M.living(s); s = M.expel(s, r() < .2 ? null : l[Math.floor(r() * l.length)]) }
      assert.ok(++k < 200)
    }
  }
  const s = M.start(['а', 'б', 'в', 'г', 'д'], seeded(2)), who = r => s.players.findIndex(p => p.role === r)
  let t = M.choose(M.choose(s, who('mafia'), who('town')), who('doctor'), who('town')); t = M.dawn(t)
  assert.ok(t.news.saved); assert.equal(M.living(t).length, 5); assert.ok(!M.targets(t, who('doctor')).includes(who('town')))
})
test('монополия: деньги и дома сходятся, есть победитель', async () => {
  const P = await import('../src/games/monopoly.js')
  assert.equal(P.BOARD.length, 40); let bust = 0
  for (let g = 0; g < 60; g++) {
    const r = seeded(g * 7 + 1), n = 2 + g % 5, limit = g % 6 ? 20 : 0; let s = P.deal(n, limit, r), k = 0
    while (s.winner === null && k++ < 3000) {
      let a = P.bot(s); if (a.t === 'trade') a.ok = P.agrees(s, a)
      s = P.act(s, a, r)
      s.players.forEach((p, i) => { assert.ok(Number.isFinite(p.money)); if (!(s.phase === 'debt' && i === s.turn)) assert.ok(p.money >= 0, `минус вне долга: ${p.money}`); if (p.out) assert.equal(P.mine(s, i).length, 0) })
      for (const c in s.own) if (s.own[c].h) { assert.ok(P.full(s, +c)); const h = P.group(+c).map(k => s.own[k].h); assert.ok(Math.max(...h) - Math.min(...h) < 2) }
      assert.ok(s.winner !== null || !s.players[s.turn].out)
    }
    if (limit) assert.notEqual(s.winner, null); if (s.players.some(p => p.out)) bust++
  }
  assert.ok(bust > 10)
  let s = P.deal(2, 0, seeded(4)); s.own = { 1: { o: 1, h: 0, m: false }, 3: { o: 1, h: 0, m: false } }
  assert.equal(P.rent(s, 1), 6); s.own[1].h = 5; assert.ok(P.rent(s, 1) > 100); s.own[1].m = true; assert.equal(P.rent(s, 1), 0)
  assert.throws(() => P.act(s, { t: 'end' })); assert.throws(() => P.act(s, { t: 'build', c: 1 }))
})
