import { useEffect, useRef, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { getState, setState } from '../store.js'
import { sfx } from '../audio.js'
import { NetPanel } from '../net/client.jsx'

const BOTS = ['Лола', 'Рустам', 'Камила']
// Победа в зачёт только против компьютера или по сети: на одном телефоне непонятно, чья она
export const played = (id, won) => setState(s => ({ stats: { ...s.stats, wins: s.stats.wins + (won ? 1 : 0) }, games: { ...s.games, [id]: (s.games[id] || 0) + 1 } }))
export const Seg = ({ label, value, set, items }) => (
  <div className="seg" role="radiogroup" aria-label={label}>{items.map(([k, t]) => <button type="button" role="radio" aria-checked={value === k} key={k} onClick={() => { sfx('click'); set(k) }}>{t}</button>)}</div>
)
export const LEVELS = [['easy', 'Лёгкий'], ['medium', 'Средний'], ['hard', 'Сложный']]

// Имена друзей общие для всех игр и сохраняются на этом телефоне
export function useNames(min, max) {
  const [list, setList] = useState(() => { const f = getState().friends.slice(0, max); while (f.length < min) f.push(''); return f })
  const names = list.map((n, i) => n.trim() || `Игрок ${i + 1}`)
  const save = () => { const rest = getState().friends.slice(list.length); setState({ friends: [...list.map(n => n.trim()), ...rest].slice(0, 12) }) }
  const ui = (
    <div className="names">
      {list.map((n, i) => <div className="name" key={i}>
        <input value={n} maxLength={14} placeholder={`Игрок ${i + 1}`} aria-label={`Имя игрока ${i + 1}`} onChange={e => setList(l => l.map((x, k) => (k === i ? e.target.value : x)))} />
        {list.length > min && <button type="button" aria-label={`Убрать: ${names[i]}`} onClick={() => { sfx('back'); setList(l => l.filter((_, k) => k !== i)) }}>×</button>}
      </div>)}
      {list.length < max && <Btn kind="small ghost" onClick={() => setList(l => [...l, getState().friends[l.length] || ''])}>Добавить игрока</Btn>}
    </div>
  )
  return { names, ui, save }
}

export function CardSetup({ game, title, sub, rules, max, go, start, top, button = 'Раздать карты', solo = 'Соперники в твои карты не подглядывают.', group = 'Один телефон на всех: сходи и передай дальше. Чужие карты спрятаны.' }) {
  const [bots, setBots] = useState(2), f = useNames(2, max)
  return (
    <main className="page">
      <Top title={title} sub={sub} go={go} />
      <div className="modes">
        {top}
        <section className="panel">
          <h2>С компьютером</h2><p>{solo}</p>
          <Seg label="Сколько соперников" value={bots} set={setBots} items={[[1, '1 соперник'], [2, '2'], [3, '3']]} />
          <Btn onClick={() => start([{ name: 'Ты' }, ...BOTS.slice(0, bots).map(name => ({ name, bot: true }))])}>Играть</Btn>
        </section>
        <section className="panel">
          <h2>С друзьями</h2><p>{group}</p>
          {f.ui}
          <Btn onClick={() => { f.save(); start(f.names.map(name => ({ name }))) }}>{button}</Btn>
        </section>
        <NetPanel game={game} go={go} />
      </div>
      <p className="rules">{rules}</p>
    </main>
  )
}

export function Curtain({ name, note, ready, button = 'Телефон у меня' }) {
  return <div className="curtain"><div>{note && <p>{note}</p>}<span>Передай телефон</span><h2>{name}</h2><Btn kind="big" onClick={ready}>{button}</Btn></div></div>
}
// Карты в руке: в ряду до девяти, дальше второй ряд
export function Hand({ children }) {
  const n = children.length, rows = Math.ceil(n / 9), per = Math.ceil(n / rows) || 1
  return <div className="hand">{Array.from({ length: rows }, (_, r) => <div key={r}>{children.slice(r * per, r * per + per)}</div>)}</div>
}
export const Seats = ({ players, turn, counts, me, mark }) => (
  <div className="seats">{players.map((p, i) => i === me ? null : <div key={i} className={turn === i ? 'on' : ''}><b>{p.name}</b><span className="backs" aria-hidden="true">{Array.from({ length: Math.min(6, counts[i]) }, (_, k) => <i key={k} />)}</span><small>{counts[i] || '0'} карт{end(counts[i])}{mark?.(i) ? ` · ${mark(i)}` : ''}</small></div>)}</div>
)
const end = n => (n % 10 === 1 && n % 100 !== 11 ? 'а' : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? 'ы' : '')
export function NetAgain({ net, exit }) { return <div className="row">{net.host ? <Btn onClick={net.again}>Ещё партию</Btn> : <p>Ещё партию начнёт {net.hostName}</p>}<Btn kind="ghost" sound="back" onClick={exit}>Выйти</Btn></div> }
export function Over({ title, text, again, exit, net }) {
  const ref = useRef()
  useEffect(() => { ref.current.scrollIntoView({ block: 'nearest', behavior: 'smooth' }) }, [])
  return <div className="over" ref={ref}><h2>{title}</h2>{text && <p>{text}</p>}{net ? <NetAgain net={net} exit={exit} /> : <div className="row"><Btn onClick={again}>Сыграть ещё</Btn><Btn kind="ghost" sound="back" onClick={exit}>Сменить режим</Btn></div>}</div>
}
