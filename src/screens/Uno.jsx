import { useEffect, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { act, bot, COLORS, deal, legal } from '../games/uno.js'
import { CardSetup, Curtain, Hand, Over, played, Seats } from '../games/common.jsx'
import { sfx } from '../audio.js'

const NAME = { skip: 'Пропуск', rev: 'Разворот', wild: 'Любой цвет' }
const ICON = { skip: 'M12 3a9 9 0 1 0 .01 0M6 18L18 6', rev: 'M8 20V7M4 11l4-4 4 4M16 4v13M12 13l4 4 4-4' }
const Face = ({ v }) => (ICON[v] ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[v]} /></svg> : v === 'wild' ? null : v)
const Card = ({ x, color }) => <span className={`ucard c${x.c === 4 && color !== undefined ? `4 as${color}` : x.c}`}><i><Face v={x.v} /></i><em><Face v={x.v} /></em></span>
const label = x => `${x.c < 4 ? `${COLORS[x.c]} ` : ''}${NAME[x.v] || x.v}`
const sort = h => [...h].sort((a, b) => a.c - b.c || a.v.localeCompare(b.v) || a.id - b.id)

export default function Uno({ go }) {
  const [players, setPlayers] = useState(null)
  if (!players) return <CardSetup game="uno" title="Уно" sub="108 карт, четыре цвета" max={6} go={go} start={setPlayers} rules="Клади карту того же цвета или с тем же знаком. Нечем ходить — бери из колоды. Осталась одна карта — успей нажать «Уно!», иначе получишь ещё две. «+4» можно класть, только если нет карты нужного цвета." />
  return <Play players={players} go={go} exit={() => setPlayers(null)} />
}

export function Play({ players, go, exit, net }) {
  const [local, setS] = useState(() => (net ? null : deal(players.length))), s = net ? net.s : local, solo = !!net || players.some(p => p.bot), first = net ? net.seat : solo ? 0 : -1, [me, setMe] = useState(first), [wild, setWild] = useState(null)
  const over = s.winner !== null, wait = s.uno !== null, mine = !over && !wait && !players[s.turn].bot, pass = !net && mine && s.turn !== me, my = mine && s.turn === me, unoMe = wait && (net ? s.uno === me : !players[s.uno].bot)
  const step = a => { setWild(null); if (net) return net.act(a); sfx({ play: 'move', draw: 'step', uno: 'king', miss: 'bump', pass: 'back' }[a.t]); setS(act(s, a)) }
  useEffect(() => {
    if (over || net) return
    const k = unoMe ? setTimeout(() => step({ t: 'miss' }), 3200) : wait || players[s.turn].bot ? setTimeout(() => step(bot(s)), wait ? 700 : 1050) : 0
    return () => clearTimeout(k)
  }, [s])
  useEffect(() => { if (over) { sfx(solo && s.winner !== first ? 'lose' : 'win'); played('uno', solo && s.winner === first) } }, [over])
  const name = i => players[i].name, you = i => solo && i === first, ok = my ? legal(s).map(x => x.id) : [], top = s.pile.at(-1)
  const tap = x => (x.c === 4 ? (sfx('click'), setWild(x)) : step({ t: 'play', id: x.id }))
  const l = s.log, last = !l ? '' : l.what === 'uno' ? `${name(l.who)}: «Уно!»` : l.what === 'miss' ? `${name(l.who)}: забыто «Уно!», ещё две карты` : l.what === 'draw' ? `${name(l.who)}: карта из колоды` : { skip: 'Следующий пропускает ход', '+2': 'Следующий берёт две карты и пропускает ход', '+4': 'Следующий берёт четыре карты и пропускает ход', rev: 'Ход идёт в другую сторону' }[l.v] || ''
  const status = over ? '' : unoMe ? 'Осталась одна карта!' : my ? (s.drawn !== null ? 'Эту карту можно сразу положить' : ok.length ? 'Твой ход' : 'Ходить нечем, бери карту') : last || `Ходит: ${name(s.turn)}`
  return (
    <main className="page cardgame">
      <Top title="Уно" sub={`Цвет: ${COLORS[s.color].toLowerCase()}`} go={go} />
      <Seats players={players} me={me} turn={over ? -1 : s.turn} counts={s.hands.map(h => h.length)} />
      <div className={`felt uno c${s.color}`}>
        <button type="button" className="take" disabled={!my || s.drawn !== null} aria-label={`Взять карту, в колоде ${s.deck.length}`} onClick={() => step({ t: 'draw' })}><span className="ucard back"><em>УНО</em></span></button>
        <div key={top.id} className="topcard"><Card x={top} color={s.color} /></div>
        <span className={`dir ${s.dir < 0 ? 'rev' : ''}`} role="img" aria-label={s.dir > 0 ? 'Ход по кругу вперёд' : 'Ход по кругу назад'}>➜</span>
      </div>
      <div className="mybar"><p className="status" role="status">{status}{my && last && <small>{last}</small>}</p>
        {my && s.drawn !== null && <Btn kind="small" onClick={() => step({ t: 'pass' })}>Оставить себе</Btn>}
        {unoMe && <Btn kind="big unobtn" onClick={() => step({ t: 'uno' })}>Уно!</Btn>}</div>
      {!pass && me >= 0 && !over && <Hand>{sort(s.hands[me]).map(x => <button type="button" key={x.id} disabled={!ok.includes(x.id)} aria-label={label(x)} onClick={() => tap(x)}><Card x={x} /></button>)}</Hand>}
      {wild && <div className="veil" onClick={e => e.target === e.currentTarget && setWild(null)}><div className="panel pick"><h2>Какой цвет?</h2><div>{COLORS.map((c, i) => <button type="button" key={c} className={`c${i}`} onClick={() => step({ t: 'play', id: wild.id, color: i })}>{c}</button>)}</div><Btn kind="ghost small" sound="back" onClick={() => setWild(null)}>Другая карта</Btn></div></div>}
      {pass && <Curtain name={name(s.turn)} note={last} ready={() => setMe(s.turn)} />}
      {over && <Over title={you(s.winner) ? 'Победа за тобой!' : `Победа: ${name(s.winner)}`} text={solo && !you(s.winner) ? `У тебя осталось карт: ${s.hands[first].length}` : ''} again={() => { setS(deal(players.length)); setMe(first) }} exit={exit} net={net} />}
    </main>
  )
}
