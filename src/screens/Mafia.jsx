import { useEffect, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { choose, dawn, expel, living, mafiaCount, MAX, MIN, ROLES, start, targets } from '../games/mafia.js'
import { played, useNames } from '../games/common.jsx'
import { sfx } from '../audio.js'
import { NetPanel } from '../net/client.jsx'

const ASK = { mafia: 'Кого убираем этой ночью?', doctor: 'Кого спасаешь?', cop: 'Кого проверяешь?', town: 'Кого подозреваешь?' }
export default function Mafia({ go }) {
  const f = useNames(MIN, MAX), [names, setNames] = useState(null), n = f.names.length, m = mafiaCount(n)
  if (names) return <Play key={names.k} names={names.list} go={go} again={() => setNames({ list: names.list, k: names.k + 1 })} exit={() => setNames(null)} />
  return (
    <main className="page">
      <Top title="Мафия" sub="От 5 до 12 человек, ведущий не нужен" go={go} />
      <div className="modes">
        <section className="panel"><h2>Кто играет</h2>{f.ui}<Btn sound="king" onClick={() => { f.save(); const c = {}; setNames({ list: f.names.map(x => { c[x] = (c[x] || 0) + 1; return c[x] > 1 ? `${x} ${c[x]}` : x }), k: 0 }) }}>Раздать роли</Btn></section>
        <section className="panel"><h2>Как играть</h2>
          <ol className="steps"><li>Передавайте телефон по кругу: каждый тайно смотрит свою роль.</li><li>Ночью телефон снова идёт по кругу. Нажимают все, поэтому никто не поймёт, кто мафия.</li><li>Утром узнаёте, что случилось, спорите и голосуете.</li></ol>
          <p>На {n} человек: мафия — {m}, доктор, комиссар и мирные — {n - m - 2}. Мирные побеждают, когда мафии не осталось. Мафия — когда её не меньше, чем остальных.</p></section>
        <NetPanel game="mafia" go={go} text="У каждого свой телефон со своей ролью. Созвонитесь и играйте хоть из разных городов." />
      </div>
    </main>
  )
}

function Play({ names, go, again, exit }) {
  const [s, setS] = useState(() => start(names)), [step, setStep] = useState('roles'), [at, setAt] = useState(0), [open, setOpen] = useState(false), [pick, setPick] = useState(null), [seen, setSeen] = useState(null), [ask, setAsk] = useState(false)
  const P = s.players, alive = living(s), line = step === 'roles' ? P.map((_, i) => i) : alive, i = line[at], p = P[i]
  useEffect(() => { if (s.winner) { played('mafia'); sfx('win') } }, [s.winner])
  const next = state => {
    setOpen(false); setPick(null); setSeen(null)
    if (at + 1 < line.length) return setAt(at + 1)
    setAt(0); if (step === 'roles') return setStep('sleep')
    const d = dawn(state); setS(d); setStep('morning'); sfx(d.news.victim === null ? 'king' : 'boom')
  }
  const act = () => { const n = choose(s, i, pick); setS(n); if (p.role === 'cop') { sfx('secret'); return setSeen(pick) } next(n) }
  const vote = j => { const n = expel(s, j); setS(n); setAsk(false); setPick(null); setStep('out'); setSeen(j); sfx(j === null ? 'back' : 'bump') }
  const role = r => <b className={`role ${r}`}>{ROLES[r][0]}</b>
  const List = ({ of }) => <div className="people" role="radiogroup">{of.map(j => <button type="button" role="radio" aria-checked={pick === j} key={j} onClick={() => { sfx('click'); setPick(j) }}>{P[j].name}</button>)}</div>
  let body
  if (s.winner && step !== 'morning' && step !== 'out') body = <div className="scene end"><h2>{s.winner === 'town' ? 'Город победил!' : 'Победила мафия'}</h2><p>{s.winner === 'town' ? 'Вся мафия раскрыта.' : 'Мирных больше не хватает, чтобы её остановить.'}</p><ul className="reveal">{P.map(x => <li key={x.name} className={x.alive ? '' : 'dead'}><span>{x.name}</span>{role(x.role)}</li>)}</ul><div className="row"><Btn onClick={again}>Ещё раз тем же составом</Btn><Btn kind="ghost" sound="back" onClick={exit}>Изменить состав</Btn></div></div>
  else if (step === 'roles' || step === 'night') {
    const mates = P.map((_, j) => j).filter(j => j !== i && P[j].role === 'mafia')
    body = !open ? <div className="scene"><p>{step === 'roles' ? 'Узнаём роли' : `Ночь ${s.night}`} · {at + 1} из {line.length}</p><span>Передай телефон</span><h2>{p.name}</h2><Btn kind="big" onClick={() => setOpen(true)}>Никто не смотрит, открыть</Btn></div>
      : step === 'roles' ? <div className={`scene card-${p.role}`}><p>{p.name}, твоя роль</p><h2>{ROLES[p.role][0]}</h2><p>{ROLES[p.role][1]}</p>{p.role === 'mafia' && mates.length > 0 && <p>Напарники: {mates.map(j => P[j].name).join(', ')}</p>}<Btn kind="big" onClick={() => next(s)}>Запомнить и спрятать</Btn></div>
      : seen !== null ? <div className="scene"><p>{P[seen].name}</p><h2>{P[seen].role === 'mafia' ? 'Это мафия' : 'Не мафия'}</h2><Btn kind="big" onClick={() => next(s)}>Спрятать</Btn></div>
      : <div className="scene"><p>{p.name} · {ROLES[p.role][0]}</p><h2>{ASK[p.role]}</h2>{p.role === 'mafia' && mates.some(j => s.choice[j] !== undefined) && <p>{mates.filter(j => s.choice[j] !== undefined).map(j => `${P[j].name}: ${P[s.choice[j]].name}`).join(', ')}</p>}{p.role === 'doctor' && s.healed !== null && P[s.healed].alive && <p>Прошлой ночью: {P[s.healed].name}. Сегодня нужен кто-то другой</p>}{p.role === 'town' && <p>Ответ видишь только ты, на игру он не влияет</p>}<List of={targets(s, i)} /><Btn kind="big" disabled={pick === null} onClick={act}>Готово</Btn></div>
  } else if (step === 'sleep') body = <div className="scene moon"><h2>Город засыпает</h2><p>Говорить нельзя. Телефон пойдёт по кругу, каждый делает выбор и сразу прячет экран.</p><Btn kind="big" onClick={() => setStep('night')}>Начать ночь {s.night}</Btn></div>
  else if (step === 'morning') { const v = s.news.victim; body = <div className="scene sun"><p>Утро. Прочитай вслух</p><h2>{v !== null ? `Ночью не стало: ${P[v].name}` : s.news.saved ? 'Доктор успел: все живы' : 'Ночь прошла спокойно'}</h2>{v !== null && <p>Роль: {role(P[v].role)}</p>}<Btn kind="big" onClick={() => setStep('day')}>{s.winner ? 'Чем всё кончилось' : 'Обсуждать'}</Btn></div> }
  else if (step === 'out') body = <div className="scene sun"><p>Решение города</p><h2>{seen === null ? 'Никого не выгнали' : `Город прощается: ${P[seen].name}`}</h2>{seen !== null && <p>Роль: {role(P[seen].role)}</p>}<Btn kind="big" onClick={() => { setSeen(null); setStep('sleep') }}>{s.winner ? 'Чем всё кончилось' : 'Дальше, ночь'}</Btn></div>
  else body = <div className="scene sun"><h2>День {s.night}</h2>{!ask ? <><Timer /><p>В игре: {alive.map(j => P[j].name).join(', ')}</p><Btn kind="big" onClick={() => setAsk(true)}>Голосовать</Btn></> : <><p>На счёт три покажите пальцем. Отметьте, за кого больше голосов</p><List of={alive} /><div className="row"><Btn disabled={pick === null} onClick={() => vote(pick)}>Выгнать</Btn><Btn kind="ghost" onClick={() => vote(null)}>Никого</Btn></div></>}</div>
  return <main className="page mafiagame"><Top title="Мафия" sub={`В игре ${alive.length} из ${P.length}`} go={go} />{body}</main>
}
function Timer() {
  const [end, setEnd] = useState(() => Date.now() + 120000), [now, setNow] = useState(Date.now), left = Math.max(0, Math.ceil((end - now) / 1000))
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(t) }, [])
  useEffect(() => { if (!left) sfx('horn') }, [left === 0])
  return <><div className="timer" role="timer">{left ? `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : 'Время вышло'}</div><Btn kind="small ghost" onClick={() => { setNow(Date.now()); setEnd(Math.max(end, Date.now()) + 60000) }}>Ещё минуту</Btn></>
}
