// Игры по сети. Сервер хранит полную партию, каждому игроку отдаёт только то, что ему можно видеть (view).
import * as Durak from '../games/durak.js'
import * as Uno from '../games/uno.js'
import * as Mono from '../games/monopoly.js'
import * as Ttt from '../games/tictac.js'
import * as Ships from '../games/ships.js'
import * as Mafia from '../games/mafia.js'
import * as Ck from '../checkers/engine.js'
import { bestMove } from '../checkers/ai.js'

const bad = () => { throw new Error('Сейчас так нельзя') }
const hideHands = (hands, me) => hands.map((h, i) => (i === me ? h : h.map(() => null)))
const turn = (E, over) => ({ wait: s => (over(s) ? [] : [s.turn]), act: (s, i, a) => (i === s.turn && !over(s) ? E.act(s, a) : bad()), over })
const RULES = {
  durak: { title: 'Дурак', min: 2, max: 6, think: 60, make: n => Durak.deal(n), ...turn(Durak, s => s.over), bot: s => Durak.bot(s), view: (s, i) => ({ ...s, hands: hideHands(s.hands, i), deck: s.deck.map(() => null) }), win: s => s.hands.flatMap((_, i) => (s.loser !== null && i !== s.loser ? [i] : [])) },
  uno: {
    title: 'Уно', min: 2, max: 6, make: n => Uno.deal(n), over: s => s.winner !== null, think: s => (s.uno !== null ? 4 : 60),
    wait: s => (s.winner !== null ? [] : [s.uno ?? s.turn]),
    act: (s, i, a) => { if (s.winner !== null || i !== (s.uno ?? s.turn) || (a.t === 'miss')) bad(); return Uno.act(s, a) },
    late: s => (s.uno !== null ? Uno.act(s, { t: 'miss' }) : Uno.act(s, Uno.bot(s))), bot: s => (s.uno !== null ? { t: 'uno' } : Uno.bot(s)),
    view: (s, i) => ({ ...s, hands: hideHands(s.hands, i), deck: s.deck.map(() => null), pile: s.pile.slice(-1), drawn: s.drawn === null || s.turn === i ? s.drawn : -1 }), win: s => [s.winner],
  },
  monopoly: {
    title: 'Монополия', min: 2, max: 6, think: 90, make: (n, o) => ({ ...Mono.deal(n, [0, 15, 30].includes(o.limit) ? o.limit : 15), offer: null }), over: s => s.winner !== null,
    wait: s => (s.winner !== null ? [] : [s.offer ? s.offer.with : s.turn]),
    act: (s, i, a) => {
      if (s.offer) { if (i !== s.offer.with || a.t !== 'answer') bad(); return { ...Mono.act({ ...s, offer: null }, { ...s.offer, ok: a.ok === true }), offer: null } }
      if (i !== s.turn) bad()
      if (a.t !== 'trade') return Mono.act(s, a)
      const ok = l => Array.isArray(l) && l.length < 29 && new Set(l).size === l.length && l.every(Number.isInteger)
      if (!Number.isInteger(a.with) || !s.players[a.with] || !Number.isInteger(a.cash) || !ok(a.give) || !ok(a.get) || !['roll', 'end'].includes(s.phase)) bad()
      const t = { t: 'trade', from: i, with: a.with, give: a.give, get: a.get, cash: a.cash }; if (!Mono.fair(s, t)) bad()
      return { ...s, offer: t }
    },
    bot: s => (s.offer ? { t: 'answer', ok: Mono.agrees(s, s.offer) } : Mono.bot({ ...s, asked: true })), view: s => ({ ...s, cards: null }), win: s => [s.winner],
  },
  tictac: {
    title: 'Крестики-нолики', min: 2, max: 2, think: 45, make: (n, o, r) => ({ b: Array(9).fill(null), first: r % 2 }), over: s => !!Ttt.line(s.b) || !Ttt.free(s.b).length,
    seat: s => (s.b.filter(Boolean).length % 2 ? 1 - s.first : s.first), wait(s) { return this.over(s) ? [] : [this.seat(s)] },
    act(s, i, a) { if (this.over(s) || i !== this.seat(s) || !Ttt.free(s.b).includes(a.at)) bad(); return { ...s, b: s.b.map((v, k) => (k === a.at ? (s.b.filter(Boolean).length % 2 ? 'O' : 'X') : v)) } },
    bot: s => ({ at: Ttt.bestMove(s.b, 'medium') }), view: s => s, win: s => { const l = Ttt.line(s.b); return l ? [s.b[l[0]] === 'X' ? s.first : 1 - s.first] : [] },
  },
  ships: {
    title: 'Морской бой', min: 2, max: 2, think: s => (s.fleet.includes(null) ? 150 : 60), make: (n, o, r) => ({ fleet: [null, null], shots: [Ships.empty(), Ships.empty()], turn: r % 2, last: null, won: null }), over: s => s.won !== null,
    wait: s => (s.won !== null ? [] : s.fleet.includes(null) ? [0, 1].filter(i => !s.fleet[i]) : [s.turn]),
    act: (s, i, a) => {
      if (s.won !== null) bad()
      if (a.t === 'fleet') {
        const f = a.ships; if (s.fleet[i] || !Array.isArray(f) || f.length !== 10) bad()
        const c = f.map(x => ({ at: x?.at, len: x?.len, v: x?.v === true }))
        if (c.map(x => x.len).sort().join() !== [...Ships.FLEET].sort().join() || !c.every((x, k) => Number.isInteger(x.at) && Ships.canPlace(c, x, k))) bad()
        return { ...s, fleet: s.fleet.map((x, k) => (k === i ? c : x)) }
      }
      if (s.fleet.includes(null) || i !== s.turn || !Number.isInteger(a.at) || a.at < 0 || a.at > 99) bad()
      const r = Ships.shoot(s.fleet[1 - i], s.shots[i], a.at) || bad()
      return { ...s, shots: s.shots.map((x, k) => (k === i ? r.shots : x)), last: { t: i, at: a.at, res: r.res }, turn: r.res === 'miss' ? 1 - i : i, won: r.won ? i : null }
    },
    bot: (s, i) => (s.fleet[i] ? { t: 'fire', at: Ships.aim(s.shots[i], Ships.remaining(s.fleet[1 - i], s.shots[i]), 'medium') } : { t: 'fleet', ships: Ships.randomFleet() }),
    view: (s, i) => ({ ...s, ready: s.fleet.map(Boolean), left: s.fleet.map((f, k) => (f ? Ships.remaining(f, s.shots[1 - k]) : [])), fleet: s.fleet.map((f, k) => (k === i || s.won !== null ? f : null)) }), win: s => [s.won],
  },
  checkers: {
    title: 'Шашки', min: 2, max: 2, think: 90, make: (n, o, r) => { const board = Ck.initialBoard(); return { board, side: Ck.WHITE, history: [], quiet: 0, white: r % 2, k: 0, move: null } },
    end: s => Ck.gameResult(s.board, s.side, s.history, s.quiet), over(s) { return !!this.end(s) }, seat: s => (s.side === Ck.WHITE ? s.white : 1 - s.white), wait(s) { return this.over(s) ? [] : [this.seat(s)] },
    act(s, i, a) {
      if (this.over(s) || i !== this.seat(s)) bad(); const p = JSON.stringify(a.path), m = Ck.legalMoves(s.board, s.side).find(m => JSON.stringify(m.path) === p) || bad()
      const board = Ck.applyMove(s.board, m), king = Math.abs(s.board[m.path[0]]) === 2
      return { ...s, board, side: -s.side, history: [...s.history, Ck.positionKey(board, -s.side)], quiet: king && !m.caps.length ? s.quiet + 1 : 0, k: s.k + 1, move: m }
    },
    bot: s => ({ path: bestMove(s.board, s.side, 'easy', s.history).path }), view: s => s, win(s) { const w = this.end(s).winner; return w ? [w === Ck.WHITE ? s.white : 1 - s.white] : [] },
  },
  mafia: {
    title: 'Мафия', min: 5, max: 12, think: s => ({ roles: 60, night: 60, day: 240 })[s.phase] || 60, make: (n, o, r, names) => ({ m: Mafia.start(names), phase: 'roles', ready: [], votes: {}, checks: {}, news: null, out: undefined }), over: s => s.phase === 'over',
    wait: s => { const l = Mafia.living(s.m); return s.phase === 'over' ? [] : s.phase === 'roles' ? s.m.players.flatMap((_, i) => (s.ready.includes(i) ? [] : [i])) : l.filter(i => (s.phase === 'night' ? s.m.choice[i] : s.votes[i]) === undefined) },
    act(s, i, a) {
      if (!this.wait(s).includes(i)) bad()
      if (s.phase === 'roles') { const ready = [...s.ready, i]; return { ...s, ready, phase: ready.length === s.m.players.length ? 'night' : 'roles' } }
      if (s.phase === 'night') {
        const m = Mafia.choose(s.m, i, a.j), n = { ...s, m, checks: m.players[i].role === 'cop' ? { ...s.checks, [a.j]: m.players[a.j].role === 'mafia' } : s.checks }
        if (this.wait(n).length) return n
        const d = Mafia.dawn(m); return { ...n, m: d, news: d.news, out: undefined, votes: {}, phase: d.winner ? 'over' : 'day' }
      }
      const l = Mafia.living(s.m); if (a.j !== null && !l.includes(a.j)) bad()
      const n = { ...s, votes: { ...s.votes, [i]: a.j } }; if (this.wait(n).length) return n
      const c = {}; for (const j of Object.values(n.votes)) c[j] = (c[j] || 0) + 1
      const top = Math.max(...Object.values(c)), best = Object.keys(c).filter(k => c[k] === top), out = best.length === 1 && best[0] !== 'null' ? +best[0] : null, m = Mafia.expel(s.m, out)
      return { ...n, m, out, news: null, phase: m.winner ? 'over' : 'night' }
    },
    bot: (s, i) => { if (s.phase === 'roles') return { t: 'ok' }; if (s.phase === 'day') return { j: null }; const t = Mafia.targets(s.m, i); return { j: t[Math.floor(Math.random() * t.length)] } },
    view(s, i) {
      const P = s.m.players, me = P[i], over = s.phase === 'over', maf = me?.role === 'mafia'
      return { phase: s.phase, night: s.m.night, winner: s.m.winner, news: s.news, out: s.out, healed: me?.role === 'doctor' ? s.m.healed : null, players: P.map((p, k) => ({ name: p.name, alive: p.alive, role: over || k === i || !p.alive || (maf && p.role === 'mafia') ? p.role : null })), mine: s.phase === 'night' ? s.m.choice[i] : s.votes[i], mates: maf && s.phase === 'night' ? Object.fromEntries(Object.entries(s.m.choice).filter(([k]) => +k !== i && P[k].role === 'mafia')) : {}, checks: me?.role === 'cop' ? s.checks : {}, votes: s.phase === 'day' ? s.votes : {}, targets: me?.alive && s.phase === 'night' ? Mafia.targets(s.m, i) : [], wait: this.wait(s).length }
    },
    win: s => s.m.players.flatMap((p, i) => ((p.role === 'mafia') === (s.m.winner === 'mafia') ? [i] : [])),
  },
  world: { title: 'Ташкент', min: 1, max: 8 },
}
export default RULES
export const think = (R, s) => (typeof R.think === 'function' ? R.think(s) : R.think) * 1000
