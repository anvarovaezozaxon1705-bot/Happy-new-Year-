import { useEffect, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { bestMove, free, line } from '../games/tictac.js'
import { LEVELS, NetAgain, played, Seg } from '../games/common.jsx'
import { sfx } from '../audio.js'
import { NetPanel } from '../net/client.jsx'

const Mark = ({ v }) => <svg viewBox="0 0 100 100" className={v} aria-hidden="true">{v === 'X' ? <path d="M22 22L78 78M78 22L22 78" pathLength="1" /> : <circle cx="50" cy="50" r="31" pathLength="1" />}</svg>
export default function Tictac({ go }) {
  const [mode, setMode] = useState(null), [level, setLevel] = useState('medium')
  if (mode) return <Play mode={mode} level={level} go={go} exit={() => setMode(null)} />
  return (
    <main className="page">
      <Top title="Крестики-нолики" sub="Три в ряд" go={go} />
      <div className="modes">
        <section className="panel"><h2>С компьютером</h2><p>На сложном уровне его нельзя обыграть, только свести к ничьей.</p><Seg label="Сложность" value={level} set={setLevel} items={LEVELS} /><Btn onClick={() => setMode('ai')}>Играть</Btn></section>
        <section className="panel"><h2>Вдвоём</h2><p>Ходите по очереди на одном телефоне. Счёт считаем сами.</p><Btn onClick={() => setMode('pvp')}>Играть вдвоём</Btn></section>
        <NetPanel game="tictac" go={go} />
      </div>
    </main>
  )
}
export function Play({ mode, level, go, exit, net, players }) {
  const [local, setB] = useState(() => Array(9).fill(null)), b = net ? net.s.b : local, [round, setRound] = useState(0), [score, setScore] = useState([0, 0, 0])
  const l = line(b), full = !free(b).length, done = l || full, side = b.filter(Boolean).length % 2 ? 'O' : 'X'
  // Первый ход каждую партию переходит к другому
  const xs = net ? net.s.first : round % 2, me = net ? net.seat : 0, who = v => (v === 'X' ? xs : 1 - xs), names = net ? players.map(p => p.name) : mode === 'ai' ? ['Ты', 'Компьютер'] : ['Игрок 1', 'Игрок 2'], bot = (net ? who(side) !== me : mode === 'ai' && who(side) === 1) && !done
  const put = i => { if (b[i] || done) return; if (net) return net.act({ at: i }); sfx('move'); setB(b.map((v, k) => (k === i ? side : v))) }
  useEffect(() => { if (!bot || net) return; const t = setTimeout(() => put(bestMove(b, level)), 550); return () => clearTimeout(t) }, [b, round])
  useEffect(() => { if (!done) return; const w = l ? who(b[l[0]]) : 2; setScore(s => s.map((v, i) => (i === w ? v + 1 : v))); played('tictac', net ? w === me : mode === 'ai' && w === 0); sfx(w === 2 ? 'back' : (net ? w !== me : mode === 'ai' && w) ? 'lose' : 'win') }, [!!done])
  const text = l ? (who(b[l[0]]) === me && (net || mode === 'ai') ? 'Победа за тобой!' : `Победа: ${names[who(b[l[0]])]}`) : full ? 'Ничья' : bot ? (net ? `Ходит: ${names[1 - me]}` : 'Компьютер думает…') : net || mode === 'ai' ? 'Твой ход' : `Ходит: ${names[who(side)]}`
  return (
    <main className="page">
      <Top title="Крестики-нолики" sub={net ? 'По сети' : mode === 'ai' ? `Компьютер: ${LEVELS.find(x => x[0] === level)[1].toLowerCase()}` : 'Вдвоём'} go={go} />
      <div className="ttt">
        <div className="score">{[0, 1].map(i => <div key={i} className={!done && who(side) === i ? 'on' : ''}><Mark v={i === xs ? 'X' : 'O'} /><span>{names[i]}</span><b>{net ? net.wins[i] : score[i]}</b></div>)}</div>
        <p className="status" role="status">{text}</p>
        <div className="tgrid">{b.map((v, i) => <button type="button" key={i} disabled={!!v || !!done || bot} className={l?.includes(i) ? 'win' : ''} aria-label={`Клетка ${i + 1}${v ? `, ${v === 'X' ? 'крестик' : 'нолик'}` : ''}`} onClick={() => put(i)}>{v && <Mark v={v} />}</button>)}</div>
        {net ? done && <NetAgain net={net} exit={exit} /> : <div className="row">{done && <Btn onClick={() => { setB(Array(9).fill(null)); setRound(round + 1) }}>Ещё партию</Btn>}<Btn kind="ghost" sound="back" onClick={exit}>Сменить режим</Btn></div>}
        {!net && score[2] > 0 && <small>Ничьих: {score[2]}</small>}
      </div>
    </main>
  )
}
