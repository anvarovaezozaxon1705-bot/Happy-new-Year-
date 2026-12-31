import { useEffect, useMemo, useRef, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { applyMove, BLACK, gameResult, initialBoard, legalMoves, positionKey, WHITE } from '../checkers/engine.js'
import { bestMove } from '../checkers/ai.js'
import { useGift } from '../gift.js'
import { setState } from '../store.js'
import { sfx } from '../audio.js'

const LEVEL = { easy: 'Лёгкий', medium: 'Средний', hard: 'Сложный' }
const REASON = { captured: 'Все шашки соперника сняты.', blocked: 'У соперника не осталось ходов.', repetition: 'Позиция повторилась трижды.', kings: '15 ходов подряд только дамками, без взятий.' }
const start = () => ({ board: initialBoard(), ids: initialBoard().map((p, i) => (p ? i + 1 : 0)), side: WHITE, history: [], quiet: 0, last: null })

export default function Checkers({ go }) {
  const [mode, setMode] = useState(null), [level, setLevel] = useState('medium')
  if (!mode) return (
    <main className="page">
      <Top title="Checkers" sub="Русские шашки" go={go} />
      <div className="modes">
        <section className="panel">
          <h2>Player vs Computer</h2>
          <p>Соперник просчитывает ходы вперёд. Поддаваться не обучен.</p>
          <div className="seg" role="radiogroup" aria-label="Сложность">
            {Object.entries(LEVEL).map(([k, t]) => <button type="button" role="radio" aria-checked={level === k} key={k} onClick={() => { sfx('click'); setLevel(k) }}>{t}</button>)}
          </div>
          <Btn onClick={() => setMode('ai')}>Играть с ИИ</Btn>
        </section>
        <section className="panel">
          <h2>Player vs Player</h2>
          <p>Два игрока, один экран. Дружба проверяется здесь.</p>
          <Btn onClick={() => setMode('pvp')}>Играть вдвоём</Btn>
        </section>
      </div>
      <p className="rules">Бить обязательно, в том числе назад. Дамка ходит на любое расстояние. Взял одну и можешь бить дальше — бей.</p>
    </main>
  )
  return <Play mode={mode} level={level} go={go} exit={() => setMode(null)} />
}

function Play({ mode, level, go, exit }) {
  const gift = useGift(), [g, setG] = useState(start), [path, setPath] = useState([]), [anim, setAnim] = useState(null), [think, setThink] = useState(false)
  const worker = useRef(), job = useRef(0), counted = useRef(false), timers = useRef([])
  const moves = useMemo(() => legalMoves(g.board, g.side), [g])
  const result = useMemo(() => gameResult(g.board, g.side, g.history, g.quiet), [g])
  const human = !result && !anim && !(mode === 'ai' && g.side === BLACK)

  useEffect(() => {
    try { worker.current = new Worker(new URL('../checkers/worker.js', import.meta.url), { type: 'module' }) } catch { /* посчитаем в основном потоке */ }
    return () => { worker.current?.terminate(); timers.current.forEach(clearTimeout); job.current = -1 }
  }, [])

  // Шашка идёт по клеткам хода, затем позиция фиксируется.
  const play = move => {
    setPath([])
    let i = 1
    const hop = () => {
      setAnim({ from: move.path[0], at: move.path[i], gone: move.caps.slice(0, i) })
      sfx(move.caps.length ? 'capture' : 'move')
      timers.current.push(setTimeout(() => (++i < move.path.length ? hop() : commit(move)), 280))
    }
    hop()
  }
  const commit = move => {
    setAnim(null)
    setG(s => {
      const from = move.path[0], to = move.path.at(-1), board = applyMove(s.board, move), ids = s.ids.slice(), king = Math.abs(s.board[from]) === 2
      const id = ids[from]; ids[from] = 0; move.caps.forEach(c => { ids[c] = 0 }); ids[to] = id
      if (!king && Math.abs(board[to]) === 2) sfx('king')
      return { board, ids, side: -s.side, history: [...s.history, positionKey(board, -s.side)], quiet: king && !move.caps.length ? s.quiet + 1 : 0, last: [from, to] }
    })
  }
  useEffect(() => {
    if (mode !== 'ai' || g.side !== BLACK || result) return
    setThink(true)
    const id = ++job.current, t0 = Date.now(), args = { id, board: g.board, side: BLACK, level, history: g.history }
    const got = move => timers.current.push(setTimeout(() => { if (id === job.current) { setThink(false); play(move) } }, Math.max(0, 550 - (Date.now() - t0))))
    const local = () => timers.current.push(setTimeout(() => id === job.current && got(bestMove(g.board, BLACK, level, g.history)), 30))
    const w = worker.current
    if (!w) return local()
    w.onmessage = e => e.data.id === id && got(e.data.move)
    w.onerror = () => { worker.current = null; local() }
    w.postMessage(args)
  }, [g])
  useEffect(() => {
    if (!result || counted.current) return
    counted.current = true
    const won = mode === 'ai' ? result.winner === WHITE : result.winner !== 0
    sfx(won ? 'win' : 'lose')
    setState(s => ({ checkers: { played: s.checkers.played + 1, won: s.checkers.won + (mode === 'ai' && won ? 1 : 0) } }))
  }, [result])
  const restart = () => { job.current++; timers.current.forEach(clearTimeout); timers.current = []; counted.current = false; setThink(false); setAnim(null); setPath([]); setG(start()) }

  const fits = path.length ? moves.filter(m => path.every((p, i) => m.path[i] === p)) : []
  const targets = new Set(human ? fits.map(m => m.path[path.length]).filter(x => x !== undefined) : [])
  const movable = new Set(human ? moves.map(m => m.path[0]) : [])
  const tap = i => {
    if (!human) return
    if (targets.has(i)) {
      const next = [...path, i], full = fits.filter(m => m.path[path.length] === i), exact = full.find(m => m.path.length === next.length)
      if (exact) return play(exact)
      sfx('move'); return setPath(next)
    }
    if (path.length < 2 && movable.has(i)) { sfx('click'); setPath(path[0] === i ? [] : [i]) } else if (path.length) { sfx('back'); setPath([]) }
  }
  const pieces = g.ids.map((id, i) => ({ id, i, p: g.board[i] })).filter(x => x.id).sort((a, b) => a.id - b.id)
  const count = s => g.board.filter(p => p * s > 0).length
  const name = s => (mode === 'ai' ? (s === WHITE ? 'Тимур' : `ИИ · ${LEVEL[level].toLowerCase()}`) : s === WHITE ? 'Синие' : 'Фиолетовые')
  const status = result ? '' : think ? 'Компьютер думает…' : moves[0]?.caps.length && human ? `Ходят: ${name(g.side)}. Нужно бить` : `Ходят: ${name(g.side)}`
  const cell = i => 'abcdefgh'[i & 7] + (8 - (i >> 3))
  return (
    <main className="page">
      <Top title="Checkers" sub={mode === 'ai' ? 'Против компьютера' : 'Вдвоём на одном экране'} go={go} />
      <div className="table">
        <div className="side">
          {[BLACK, WHITE].map(s => <div key={s} className={`player ${s === WHITE ? 'w' : 'b'} ${g.side === s && !result ? 'on' : ''}`}><i />{name(s)}<b>{count(s)}</b></div>)}
          <p className="status" role="status">{status}</p>
          <div className="row"><Btn kind="small" onClick={restart}>Начать заново</Btn><Btn kind="small ghost" sound="back" onClick={exit}>Сменить режим</Btn></div>
        </div>
        <div className="board">
          {g.board.map((p, i) => {
            const dark = ((i >> 3) + (i & 7)) % 2
            if (!dark) return <span key={i} />
            return <button type="button" key={i} onClick={() => tap(i)} aria-label={`${cell(i)}${p ? `, ${p > 0 ? 'синяя' : 'фиолетовая'} ${Math.abs(p) === 2 ? 'дамка' : 'шашка'}` : ''}${targets.has(i) ? ', можно пойти' : ''}`}
              className={`dark ${targets.has(i) ? 'target' : ''} ${path.includes(i) ? 'sel' : ''} ${movable.has(i) && !path.length ? 'can' : ''} ${g.last?.includes(i) ? 'last' : ''}`} />
          })}
          {pieces.map(({ id, i, p }) => {
            const at = anim?.from === i ? anim.at : path.length > 1 && path[0] === i ? path.at(-1) : i, king = Math.abs(p) === 2, face = king && p > 0 && gift.timur
            return <i key={id} className={`piece ${p > 0 ? 'w' : 'b'} ${king ? 'king' : ''} ${anim?.gone.includes(i) ? 'gone' : ''} ${path[0] === i ? 'up' : ''}`} style={{ transform: `translate(${(at & 7) * 100}%, ${(at >> 3) * 100}%)` }}>
              <u style={face ? { backgroundImage: `url(${face})` } : undefined}>{king && <svg viewBox="0 0 24 24"><path d="M4 18h16l1-11-5 4-4-6-4 6-5-4z" /></svg>}</u></i>
          })}
          {result && (
            <div className="result">
              <h2>{result.winner === 0 ? 'Ничья' : mode === 'ai' ? (result.winner === WHITE ? 'Тимур победил!' : 'Победил компьютер') : `Победили ${name(result.winner).toLowerCase()}`}</h2>
              <p>{REASON[result.reason]}</p><Btn onClick={restart}>Сыграть ещё</Btn>
            </div>
          )}
        </div>
      </div>
    </main>
  )
}
