import { useEffect, useRef, useState } from 'react'
import { Btn, Icon, Top } from '../ui.jsx'
import { Seg } from '../games/common.jsx'
import { api, link, myName, NET, OffSite, SAY, setMyName, share, Tell, useRoom } from '../net/client.jsx'
import RULES from '../net/rules.js'
import { sfx } from '../audio.js'
import World from './World.jsx'
import { Play as Durak } from './Durak.jsx'
import { Play as Uno } from './Uno.jsx'
import { Play as Monopoly } from './Monopoly.jsx'
import { Play as Tictac } from './Tictac.jsx'
import { Play as Ships } from './Ships.jsx'
import { Play as Checkers } from './Checkers.jsx'
import MafiaNet from './MafiaNet.jsx'

const TABLES = { durak: Durak, uno: Uno, monopoly: Monopoly, tictac: Tictac, ships: Ships, checkers: Checkers, mafia: MafiaNet }
const people = R => (R.min === R.max ? `${R.max} игрока` : R.min === 1 ? `до ${R.max} человек` : `от ${R.min} до ${R.max}`)
const upper = s => s.toUpperCase().replace(/[^A-Z2-9]/g, '').slice(0, 5)

export default function Online({ go }) {
  const [code, setCode] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState('')
  const make = async game => { sfx('click'); setBusy(game); setErr(''); try { go(`room-${(await api('room', { method: 'POST', body: JSON.stringify({ game }) })).code}`) } catch (e) { setErr(e.message); setBusy('') } }
  return (
    <main className="page">
      <Top title="Играть по сети" sub="Каждый со своего телефона" go={go} />
      {!NET ? <section className="panel netpanel"><OffSite /></section> : <>
        <form className="panel join" onSubmit={e => { e.preventDefault(); if (code.length === 5) { sfx('click'); go(`room-${code}`) } }}>
          <label htmlFor="code">Есть код от друга?</label>
          <div className="row"><input id="code" value={code} onChange={e => setCode(upper(e.target.value))} placeholder="КОД" autoComplete="off" autoCapitalize="characters" spellCheck="false" /><Btn disabled={code.length < 5} onClick={() => go(`room-${code}`)}>Войти</Btn></div>
        </form>
        <h2 className="pickhead">Или создай комнату</h2>
        {err && <p role="alert">{err}</p>}
        <div className="gamepick">{Object.entries(RULES).sort((a, b) => (b[0] === 'world') - (a[0] === 'world')).map(([id, R]) => <button type="button" key={id} className={`card ${id}`} disabled={!!busy} onClick={() => make(id)}><Icon n={id} size={36} /><span><b>{busy === id ? 'Создаю…' : id === 'world' ? 'Ташкент вместе' : R.title}</b><em>{id === 'world' ? 'Гуляйте в одном городе: 20 совместных заданий, до 8 человек' : people(R)}</em></span></button>)}</div>
      </>}
    </main>
  )
}

function Name({ done, go, title }) {
  const [n, setN] = useState(myName())
  return <main className="page"><Top title={title} go={go} /><form className="panel join" onSubmit={e => { e.preventDefault(); if (n.trim()) { setMyName(n.trim()); done(n.trim()) } }}><label htmlFor="nick">Как тебя зовут?</label><div className="row"><input id="nick" value={n} maxLength={14} onChange={e => setN(e.target.value)} placeholder="Имя" autoFocus /><button type="submit" className="btn" disabled={!n.trim()}>Войти</button></div><p>Имя увидят друзья в комнате.</p></form></main>
}

export function Room({ go, code }) {
  const [name, setName] = useState(''), net = useRoom(code, name), { room, err, live, note } = net, last = useRef()
  useEffect(() => { if (last.current !== undefined && room && room.n !== last.current && room.game !== 'world') sfx('move'); if (room) last.current = room.n }, [room?.n])
  if (!NET) return <main className="page"><Top title={`Комната ${code}`} go={go} /><section className="panel netpanel"><OffSite /></section></main>
  if (!name) return <Name title={`Комната ${code}`} go={go} done={setName} />
  if (err) return <main className="page"><Top title={`Комната ${code}`} go={go} /><section className="panel netpanel"><h2>{err}</h2><Btn onClick={() => go('online')}>Другая комната</Btn></section></main>
  if (!room) return <div className="wait">Захожу в комнату…</div>
  const leave = () => { net.link.send({ t: 'leave' }); go('') }, toast = <div className={`toast ${note || !live ? 'on' : ''}`} role="status">{!live ? 'Связь пропала, подключаюсь…' : note || ''}</div>
  if (room.game === 'world') return <><World go={r => (r ? go(r) : leave())} net={net} />{toast}</>
  const R = RULES[room.game], Table = TABLES[room.game], host = room.host === room.me, hostName = room.players.find(p => p.id === room.host)?.name, begin = limit => net.link.send({ t: 'start', limit })
  const table = room.table.map((p, i) => ({ name: i === room.seat ? 'Ты' : p.name, on: p.on }))
  const play = room.phase !== 'lobby' && room.seat >= 0 && room.state
  return (
    <div className="netroom">
      {play ? <Table key={room.round} players={table} go={() => leave()} exit={leave} net={{ s: room.state, seat: room.seat, wait: room.wait, act: a => net.link.send({ t: 'act', a }), host, hostName, again: () => begin(), wins: room.order.map(id => room.players.find(p => p.id === id)?.wins || 0), now: net.link.now }} />
        : <Lobby R={R} room={room} go={leave} host={host} hostName={hostName} begin={begin} say={net.say} code={code} />}
      <Bar room={room} link={net.link} />
      {toast}
    </div>
  )
}

export function Invite({ code, game, title, say }) {
  const url = link(`room-${code}`), text = `${title}: заходи в комнату ${code}`
  return <div className="invite"><p>Код комнаты</p><strong>{code}</strong><div className="row"><Tell kind="" start={`room-${code}-${game}`} text={text}>Позвать в Telegram</Tell><Btn kind="ghost" onClick={() => share(url, text, say)}>Ссылка</Btn></div></div>
}
function Lobby({ R, room, go, host, hostName, begin, say, code }) {
  const [limit, setLimit] = useState(15), n = room.players.filter(p => p.on).length
  return (
    <main className="page">
      <Top title={R.title} sub="Комната по сети" go={go} />
      <div className="modes">
        <section className="panel"><h2>Зови друзей</h2><Invite code={code} game={room.game} title={R.title} say={say} /></section>
        <section className="panel"><h2>{room.phase === 'play' ? 'Партия уже идёт' : `В комнате: ${n}`}</h2>
          <ul className="inroom">{room.players.map(p => <li key={p.id} className={p.on ? '' : 'off'}>{p.name}{p.id === room.me && ' (ты)'}{p.id === room.host && <small>начинает игру</small>}</li>)}</ul>
          {room.phase === 'play' ? <p>Посадим за стол со следующей партии.</p> : host ? <>{room.game === 'monopoly' && <Seg label="Длина игры" value={limit} set={setLimit} items={[[15, '15 кругов'], [30, '30 кругов'], [0, 'До конца']]} />}<Btn sound="king" disabled={n < R.min} onClick={() => begin(limit)}>{n < R.min ? `Нужно игроков: ${R.min}` : 'Начать игру'}</Btn></> : <p>Игру начнёт {hostName}.</p>}
        </section>
      </div>
    </main>
  )
}
// Полоса под столом: чей ход, сколько времени, быстрые фразы
function Bar({ room, link }) {
  const [, tick] = useState(0), [open, setOpen] = useState(false); useEffect(() => { const t = setInterval(() => tick(x => x + 1), 1000); return () => clearInterval(t) }, [])
  const left = room.due && Math.max(0, Math.ceil((room.due - link.now()) / 1000)), who = room.wait.map(i => (i === room.seat ? 'ты' : room.table[i].name))
  return <div className="netbar">{open && <Says send={k => { link.send({ t: 'say', k }); setOpen(false) }} />}<Btn kind="small ghost" onClick={() => setOpen(!open)} aria-expanded={open}>Сказать</Btn><p>{room.phase === 'play' && who.length ? <>{who.length > 3 ? `Ждём: ${who.length}` : `Ждём: ${who.join(', ')}`}{left ? ` · ${left} с` : ''}</> : `Комната ${room.code}`}</p></div>
}
export const Says = ({ send }) => <div className="says">{SAY.map((s, k) => <button type="button" key={s} onClick={() => send(k)}>{s}</button>)}</div>
