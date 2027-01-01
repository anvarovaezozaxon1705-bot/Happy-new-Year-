import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { act, bot, deal, legal, rank, RANKS, sorted, suit, SUITS } from '../games/durak.js'
import { CardSetup, Curtain, Hand, Over, played, Seats } from '../games/common.jsx'
import { sfx } from '../audio.js'

const SHAPE = ['M12 2C9 7 3 10 3 15a4.500 4.500 0 0 0 8 2.800L9.500 22h5L13 17.800A4.500 4.500 0 0 0 21 15c0-5-6-8-9-13z', 'M12 21C5 15 2 12 2 8a5 5 0 0 1 10-2 5 5 0 0 1 10 2c0 4-3 7-10 13z', 'M12 2l7.500 10L12 22 4.500 12z', 'M12 2a4.500 4.500 0 0 0-3.800 7A4.500 4.500 0 1 0 11 16.500L9.500 22h5L13 16.500A4.500 4.500 0 1 0 15.800 9 4.500 4.500 0 0 0 12 2z']
const Suit = ({ s }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={SHAPE[s]} /></svg>
const cardName = c => `${RANKS[rank(c)]} ${SUITS[suit(c)]}`
const Card = ({ c, trump, ...p }) => <span {...p} className={`pcard ${suit(c) === 1 || suit(c) === 2 ? 'red' : ''} ${suit(c) === trump ? 'trump' : ''} ${p.className || ''}`}><b>{RANKS[rank(c)]}<Suit s={suit(c)} /></b><Suit s={suit(c)} /></span>

export default function Durak({ go }) {
  const [players, setPlayers] = useState(null)
  if (!players) return <CardSetup game="durak" title="Дурак" sub="Подкидной, 36 карт" max={6} go={go} start={setPlayers} rules="Отбивайся картой старше той же масти или козырем. Подкидывать можно карты тех достоинств, что уже лежат на столе, всего до шести. Кто последним остался с картами, тот и дурак." />
  return <Play players={players} go={go} exit={() => setPlayers(null)} />
}

export function Play({ players, go, exit, net }) {
  const [local, setS] = useState(() => (net ? null : deal(players.length))), s = net ? net.s : local, [ghost, setGhost] = useState(null), solo = !!net || players.some(p => p.bot), first = net ? net.seat : solo ? 0 : -1, [me, setMe] = useState(first), t = useRef(), seen = useRef(s.k)
  const mine = !s.over && !ghost && !players[s.turn].bot, pass = !net && mine && s.turn !== me, my = mine && s.turn === me
  useLayoutEffect(() => { if (!net || s.k === seen.current) return; seen.current = s.k; setGhost(s.gone); clearTimeout(t.current); t.current = setTimeout(() => setGhost(null), 1300) }, [s.k])
  const step = a => {
    if (net) return net.act(a)
    const n = act(s, a), card = a.t === 'play'
    sfx(card ? (s.phase === 'defend' ? 'capture' : 'move') : 'back')
    if (n.table.length) return setS(n)
    // Кон закончился: даём рассмотреть стол, потом убираем карты
    setGhost(card ? s.table.map(p => (p.b === null ? { ...p, b: a.c } : p)).concat(s.phase === 'defend' ? [] : [{ a: a.c, b: null }]) : s.table)
    setS(n); t.current = setTimeout(() => setGhost(null), 1300)
  }
  useEffect(() => () => clearTimeout(t.current), [])
  useEffect(() => { if (s.over || ghost || !players[s.turn].bot) return; const k = setTimeout(() => step(bot(s)), s.hands[0].length || s.deck.length ? 950 : 350); return () => clearTimeout(k) }, [s, ghost])
  useEffect(() => { if (s.over && !ghost) { sfx(solo && s.loser === first ? 'lose' : 'win'); played('durak', solo && s.loser !== null && s.loser !== first) } }, [s.over, ghost])
  const again = () => { setS(deal(players.length)); setMe(first) }

  const name = i => players[i].name, ok = my ? legal(s) : [], table = ghost || s.table, you = i => solo && i === first
  const last = s.log && (s.log.what === 'took' ? (you(s.log.who) ? 'Ты забираешь карты' : `${name(s.log.who)} забирает карты`) : s.log.what === 'beat' ? 'Бито' : '')
  const status = ghost ? last : s.over ? '' : my ? { attack: `Ходи под: ${name(s.defender)}`, defend: ok.length ? 'Отбивайся или забирай' : 'Отбиться нечем', throw: s.taking ? 'Можно подкинуть вдогонку' : 'Подкинешь?' }[s.phase] : pass ? '' : s.phase === 'defend' ? `${name(s.turn)} отбивается` : s.phase === 'throw' ? `${name(s.turn)} думает, подкинуть ли` : `Ходит: ${name(s.turn)}`
  return (
    <main className="page cardgame">
      <Top title="Дурак" sub={`Козырь: ${SUITS[s.trump]}`} go={go} />
      <Seats players={players} me={me} turn={s.over || ghost ? -1 : s.turn} counts={s.hands.map(h => h.length)} mark={i => (s.over || ghost ? '' : i === s.defender ? 'отбивается' : i === s.attacker ? 'ходит' : '')} />
      <div className="felt">
        <div className="deck" aria-label={`Козырь ${SUITS[s.trump]}, в колоде ${s.deck.length}`}>
          {s.deck.length > 0 ? <><Card c={s.trumpCard} trump={s.trump} className="under" />{s.deck.length > 1 && <span className="pcard back" />}<b>{s.deck.length}</b></> : <span className={`suitonly ${s.trump === 1 || s.trump === 2 ? 'red' : ''}`}><Suit s={s.trump} />козырь</span>}
        </div>
        <div className={`pairs ${ghost ? 'leave' : ''}`}>{table.map(p => <div key={p.a}><Card c={p.a} trump={s.trump} />{p.b !== null && <Card c={p.b} trump={s.trump} className="top" />}</div>)}</div>
      </div>
      <div className="mybar"><p className="status" role="status">{status}</p>
        {my && s.phase === 'defend' && <Btn kind="small" onClick={() => step({ t: 'take' })}>Забрать</Btn>}
        {my && s.phase === 'throw' && <Btn kind="small" onClick={() => step({ t: 'pass' })}>{s.taking ? 'Хватит' : 'Бито'}</Btn>}</div>
      {!pass && me >= 0 && !s.over && <Hand>{sorted(s, s.hands[me]).map(c => <button type="button" key={c} disabled={!ok.includes(c)} aria-label={cardName(c)} onClick={() => step({ t: 'play', c })}><Card c={c} trump={s.trump} /></button>)}</Hand>}
      {pass && <Curtain name={name(s.turn)} note={last || (s.phase === 'defend' ? `${name(s.attacker)} и компания ждут, как отобьёшься` : '')} ready={() => setMe(s.turn)} />}
      {s.over && !ghost && <Over title={s.loser === null ? 'Ничья' : you(s.loser) ? 'Дурак сегодня ты' : `Дурак: ${name(s.loser)}`} text={s.loser === null ? 'Карты кончились одновременно.' : you(s.loser) ? 'Бывает. Реванш?' : solo ? 'А ты нет, поздравляю.' : 'Остальные молодцы.'} again={again} exit={exit} net={net} />}
    </main>
  )
}
