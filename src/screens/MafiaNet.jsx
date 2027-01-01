import { useEffect, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { ROLES } from '../games/mafia.js'
import { NetAgain, played } from '../games/common.jsx'
import { sfx } from '../audio.js'

const ASK = { mafia: 'Кого убираем этой ночью?', doctor: 'Кого спасаешь?', cop: 'Кого проверяешь?', town: 'Кого подозреваешь?' }
// У каждого свой телефон, поэтому роль видна только хозяину экрана. Говорить удобнее в звонке.
export default function MafiaNet({ net, go, exit }) {
  const { s, seat, wait, act } = net, P = s.players, me = P[seat], [show, setShow] = useState(true), [pick, setPick] = useState(null), my = wait.includes(seat), alive = P.map((_, i) => i).filter(i => P[i].alive)
  useEffect(() => { setPick(null); setShow(s.phase === 'roles'); sfx(s.phase === 'day' ? (s.news?.victim === null ? 'king' : 'boom') : 'back') }, [s.phase, s.night])
  useEffect(() => { if (s.phase === 'over') { played('mafia', (me.role === 'mafia') === (s.winner === 'mafia')); sfx((me.role === 'mafia') === (s.winner === 'mafia') ? 'win' : 'lose') } }, [s.phase])
  const role = r => <b className={`role ${r}`}>{ROLES[r][0]}</b>, name = i => (i === seat ? 'Ты' : P[i].name)
  const List = ({ of }) => <div className="people" role="radiogroup">{of.map(j => <button type="button" role="radio" aria-checked={pick === j} key={j} onClick={() => { sfx('click'); setPick(j) }}>{P[j].name}</button>)}</div>
  const mates = P.map((_, j) => j).filter(j => j !== seat && P[j].role === 'mafia'), left = <p>Ждём остальных: {s.wait}</p>, v = s.news?.victim
  let body
  if (s.phase === 'over') body = <div className="scene end"><h2>{s.winner === 'town' ? 'Город победил!' : 'Победила мафия'}</h2><ul className="reveal">{P.map((x, i) => <li key={i} className={x.alive ? '' : 'dead'}><span>{x.name}</span>{role(x.role)}</li>)}</ul><NetAgain net={net} exit={exit} /></div>
  else if (s.phase === 'roles') body = <div className={`scene card-${me.role}`}><p>Твоя роль</p><h2>{ROLES[me.role][0]}</h2><p>{ROLES[me.role][1]}</p>{me.role === 'mafia' && mates.length > 0 && <p>Напарники: {mates.map(j => P[j].name).join(', ')}</p>}{my ? <Btn kind="big" onClick={() => act({ t: 'ok' })}>Понятно</Btn> : left}</div>
  else if (s.phase === 'night') body = <div className="scene moon"><p>Ночь {s.night}{s.out !== undefined && ` · ${s.out === null ? 'днём никого не выгнали' : `город прощается: ${name(s.out)}`}`}</p>
    {!me.alive ? <><h2>Тебя уже нет в игре</h2><p>Смотри молча: теперь всё видно, но подсказывать нельзя.</p></> : my ? <><h2>{ASK[me.role]}</h2>{Object.keys(s.mates).length > 0 && <p>{Object.entries(s.mates).map(([a, b]) => `${P[a].name}: ${P[b].name}`).join(', ')}</p>}{me.role === 'town' && <p>На игру этот ответ не влияет</p>}{me.role === 'doctor' && s.healed !== null && P[s.healed].alive && <p>Прошлой ночью: {name(s.healed)}. Сегодня нужен кто-то другой</p>}<List of={s.targets} /><Btn kind="big" disabled={pick === null} onClick={() => act({ j: pick })}>Готово</Btn></> : <><h2>Город спит</h2>{left}</>}</div>
  else body = <div className="scene sun"><p>День {s.night}</p><h2>{v !== null && v !== undefined ? `Ночью не стало: ${name(v)}` : s.news?.saved ? 'Доктор успел: все живы' : 'Ночь прошла спокойно'}</h2>{v !== null && v !== undefined && <p>Роль: {role(P[v].role)}</p>}
    {my ? <><p>Обсудите и голосуйте. Передумать нельзя</p><List of={alive.filter(j => j !== seat)} /><div className="row"><Btn disabled={pick === null} onClick={() => act({ j: pick })}>Выгнать</Btn><Btn kind="ghost" onClick={() => act({ j: null })}>Никого</Btn></div></> : left}
    {Object.keys(s.votes).length > 0 && <ul className="votes">{Object.entries(s.votes).map(([a, b]) => <li key={a}>{name(+a)} → {b === null ? 'никого' : name(b)}</li>)}</ul>}</div>
  return <main className="page mafiagame"><Top title="Мафия" sub={`В игре ${alive.length} из ${P.length}`} go={go} />{body}
    {s.phase !== 'over' && s.phase !== 'roles' && <div className="secretbox"><Btn kind="small ghost" onClick={() => setShow(!show)}>{show ? 'Спрятать роль' : 'Показать мою роль'}</Btn>{show && <p>{role(me.role)} {mates.length > 0 && me.role === 'mafia' && `Напарники: ${mates.map(j => P[j].name).join(', ')}. `}{Object.entries(s.checks).map(([j, m]) => `${P[j].name}: ${m ? 'мафия' : 'не мафия'}`).join(', ')}</p>}</div>}</main>
}
