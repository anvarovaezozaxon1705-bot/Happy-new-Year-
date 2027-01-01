import { useEffect, useRef, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { act, agrees, BOARD, bot, can, deal, fair, full, group, GROUPS, mine, raise, rentAt, tradable, unmort, worth } from '../games/monopoly.js'
import { CardSetup, Over, played, Seg } from '../games/common.jsx'
import { sfx } from '../audio.js'

const COLORS = ['#35b8ff', '#ff5b5b', '#ffc928', '#4fdc8a', '#c17bff', '#ff9a4d']
const ICON = { start: 'M4 12h15M13 6l6 6-6 6', jam: 'M3 15v-3l3-5h12l3 5v3zM3 15h18M7 18v-3M17 18v-3', rest: 'M5 9h11v5a5 5 0 0 1-11 0zM16 10h3v4h-3M8 6V4M12 6V4', tojam: 'M12 4v10M12 19v.5', tax: 'M6 18L18 6M7 5a2 2 0 1 0 .01 0M17 15a2 2 0 1 0 .01 0', chance: 'M8 8a4 4 0 1 1 5 4c-1 .5-1 1-1 3M12 19v.5', fund: 'M4 9h16v11H4zM7 9V5h10v4M10 14h4', metro: 'M4 19L8 6l4 9 4-9 4 13', util: 'M13 3L6 13h5l-1 8 8-11h-6z' }
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] }
const spot = i => (i < 11 ? [11, 11 - i] : i < 21 ? [21 - i, 1] : i < 31 ? [1, i - 19] : [i - 29, 11])
const Glyph = ({ t }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={ICON[t]} /></svg>
const Die = ({ v }) => <i className="die" role="img" aria-label={`Выпало ${v}`}>{Array.from({ length: 9 }, (_, k) => <u key={k} className={PIPS[v].includes(k) ? 'on' : ''} />)}</i>

export default function Monopoly({ go }) {
  const [players, setPlayers] = useState(null), [limit, setLimit] = useState(15)
  if (players) return <Play players={players} limit={limit} go={go} exit={() => setPlayers(null)} />
  return <CardSetup game="monopoly" title="Монополия" sub="По улицам Ташкента" max={6} go={go} start={setPlayers} solo="Покупай районы, строй дома и меняйся участками." group="Один телефон на всех. Прятать ничего не нужно, все смотрят на одно поле." button="Начать игру"
    top={<section className="panel wide"><h2>Сколько играем</h2><Seg label="Длина игры" value={limit} set={setLimit} items={[[15, '15 кругов'], [30, '30 кругов'], [0, 'До последнего']]} /></section>}
    rules="Суммы в тысячах сумов. Собери все участки одного цвета, тогда можно строить дома, и плата вырастет в разы. Прошёл Старт — получи 200. Вместо тюрьмы здесь пробка. Аукционов нет: не купил участок, он ждёт следующего. Если кругов ограниченное число, побеждает самый богатый." />
}

export function Play({ players, limit: len, go, exit, net }) {
  const [local, setS] = useState(() => (net ? null : deal(players.length, len))), s = net ? net.s : local, limit = s.limit, [shown, setShown] = useState(() => players.map(() => 0)), [cell, setCell] = useState(null), [panel, setPanel] = useState(null), [ask, setOffer] = useState(null), log = useRef(), offer = net ? s.offer?.with === net.seat && s.offer : ask
  const over = s.winner !== null, i = s.turn, p = s.players[i], me = players[i], moving = shown.some((x, k) => x !== s.players[k].pos && !s.players[k].out), my = !over && !me.bot && !moving && !offer && (!net || (i === net.seat && !s.offer))
  const text = t => t.replace(/\{(\d+)\}/g, (_, k) => players[+k].name)
  const step = a => {
    if (net) return net.act(a)
    sfx({ roll: 'step', buy: 'pickup', build: 'king', trade: a.ok ? 'king' : 'back', bankrupt: 'lose', end: 'click' }[a.t] || 'move'); setS(act(s, a))
  }
  // Фишка идёт по клеткам, а при переносе прыгает
  useEffect(() => {
    if (!moving) return
    const t = setTimeout(() => { sfx('step'); setShown(v => v.map((x, k) => { const to = s.players[k].pos, d = (to - x + 40) % 40; return d === 0 ? x : d <= 12 && !s.players[k].jam ? (x + 1) % 40 : to })) }, 130)
    return () => clearTimeout(t)
  }, [s, shown])
  useEffect(() => {
    if (net || over || !me.bot || moving || offer) return
    const a = bot(s), t = setTimeout(() => { if (a.t !== 'trade') return step(a); if (players[a.with].bot) return step({ ...a, ok: agrees(s, a) }); sfx('talk'); setPanel(null); setCell(null); setOffer(a) }, a.t === 'end' ? 700 : 950)
    return () => clearTimeout(t)
  }, [s, moving, offer])
  useEffect(() => { if (over) { setPanel(null); setCell(null); played('monopoly', net ? s.winner === net.seat : players.some(x => x.bot) && s.winner === 0); sfx((net ? s.winner !== net.seat : players.some(x => x.bot) && s.winner !== 0) ? 'lose' : 'win') } }, [over])
  const b = BOARD[shown[i]], card = !moving && s.card, stuck = p.money + raise(s, i) < 0
  const send = t => { setPanel(null); if (net) net.act(t); else if (players[t.with].bot) step({ ...t, ok: agrees(s, t) }); else setOffer(t) }
  const status = over ? '' : moving ? '' : s.offer && !offer ? `${players[s.offer.with].name}: думает над обменом` : net && i !== net.seat ? '' : s.phase === 'debt' ? (stuck ? 'Долг больше всего имущества' : `Не хватает ${-p.money}. Заложи участок или продай дома`) : s.phase === 'buy' ? `«${b.n}» свободен. Цена ${b.price}` : p.jam && s.phase === 'roll' ? `Пробка. Нужен дубль, попытка ${p.jam} из 3` : s.phase === 'roll' && s.dice ? 'Дубль! Ещё один бросок' : ''
  return (
    <main className="page mono">
      <Top title="Монополия" sub={limit ? `Круг ${Math.min(s.round, limit)} из ${limit}` : `Круг ${s.round}`} go={go} />
      <div className="mtable">
        <div className="mboard">
          {BOARD.map((c, k) => { const [r, q] = spot(k), x = s.own[k]; return (
            <button type="button" key={k} style={{ gridArea: `${r}/${q}`, '--g': c.t === 'street' ? GROUPS[c.g] : undefined, '--o': x ? COLORS[x.o] : undefined }} className={`${c.t} ${x ? 'owned' : ''} ${x?.m ? 'mort' : ''} ${shown[i] === k && !over ? 'now' : ''}`} aria-label={`${c.n}${x ? `, владелец: ${players[x.o].name}` : ''}`} onClick={() => { sfx('click'); setCell(k) }}>
              {c.t === 'street' ? <><em />{x?.h > 0 && <span className={x.h === 5 ? 'hotel' : ''}>{x.h === 5 ? '★' : '▪'.repeat(x.h)}</span>}<b>{c.n}</b><small>{c.price}</small></> : <Glyph t={c.t} />}
            </button>) })}
          {players.map((q, k) => { if (s.players[k].out) return null; const [r, c] = spot(shown[k]); return <i key={k} className={`token ${k === i ? 'on' : ''}`} aria-hidden="true" style={{ gridArea: `${r}/${c}`, background: COLORS[k], translate: `${(k % 3 - 1) * 42}% ${k > 2 ? 40 : -10}%` }}>{q.name[0]}</i> })}
          <div className="mid">
            <div className="here" style={{ borderColor: b.t === 'street' ? GROUPS[b.g] : undefined }}><b>{b.n}</b>{card && <span>{card}</span>}</div>
            {s.dice && <div className="dice"><Die v={s.dice[0]} /><Die v={s.dice[1]} /></div>}
            <ul ref={log} aria-live="polite">{s.log.slice(0, 3).map((t, k) => <li key={s.log.length + t + k}>{text(t)}</li>)}</ul>
          </div>
        </div>
        <div className="side">
          <div className="purses">{players.map((q, k) => <div key={k} style={{ '--p': COLORS[k] }} className={`${k === i && !over ? 'on' : ''} ${s.players[k].out ? 'dead' : ''}`}><i /><span>{q.name}</span><b>{s.players[k].out ? 'вне игры' : s.players[k].money}</b></div>)}</div>
          {!over && <div className="turn"><p className="status" role="status">{status || (net ? (i === net.seat ? 'Твой ход' : `Ходит: ${me.name}`) : me.bot ? `Ходит: ${me.name}` : players.some(x => x.bot) ? 'Твой ход' : `Ходит: ${me.name}`)}</p>
            {my && <div className="row">
              {s.phase === 'roll' && <Btn onClick={() => step({ t: 'roll' })}>Бросить кубики</Btn>}
              {s.phase === 'roll' && p.jam > 0 && <><Btn kind="ghost" disabled={p.money < 50} onClick={() => step({ t: 'pay' })}>Выехать за 50</Btn>{p.free > 0 && <Btn kind="ghost" onClick={() => step({ t: 'free' })}>Объезд</Btn>}</>}
              {s.phase === 'buy' && <><Btn disabled={p.money < b.price} onClick={() => step({ t: 'buy' })}>Купить за {b.price}</Btn><Btn kind="ghost" sound="back" onClick={() => step({ t: 'skip' })}>Не покупать</Btn></>}
              {s.phase === 'end' && <Btn onClick={() => step({ t: 'end' })}>Закончить ход</Btn>}
              {s.phase === 'debt' && stuck && <Btn onClick={() => step({ t: 'bankrupt' })}>Выбыть из игры</Btn>}
              {mine(s, i).length > 0 && <Btn kind="ghost" onClick={() => setPanel('own')}>Моё имущество</Btn>}
              {(s.phase === 'end' || s.phase === 'roll') && Object.keys(s.own).length > 0 && <Btn kind="ghost" onClick={() => setPanel('trade')}>Обмен</Btn>}
            </div>}</div>}
          {over && <Over title={(net ? s.winner === net.seat : players.some(x => x.bot) && s.winner === 0) ? 'Ташкент твой!' : `Победа: ${players[s.winner].name}`} text={players.map((q, k) => `${q.name}: ${s.players[k].out ? 'вне игры' : worth(s, k)}`).join(' · ')} again={() => { setS(deal(players.length, limit)); setShown(players.map(() => 0)) }} exit={exit} net={net} />}
        </div>
      </div>
      {cell !== null && <Modal close={() => setCell(null)}><Deed c={cell} s={s} players={players} /></Modal>}
      {panel === 'own' && my && <Modal close={() => setPanel(null)}><h2>Моё имущество</h2><p>На руках: {p.money}</p><div className="own">{mine(s, i).map(c => <div key={c}><i style={{ background: BOARD[c].t === 'street' ? GROUPS[BOARD[c].g] : '#8fa3d8' }} /><div><b>{BOARD[c].n}</b><small>{s.own[c].m ? 'в залоге' : s.own[c].h === 5 ? 'отель' : s.own[c].h ? `домов: ${s.own[c].h}` : full(s, c) && BOARD[c].t === 'street' ? 'весь цвет твой' : ''}</small></div>
        {can.build(s, i, c) && s.phase !== 'debt' && <Btn kind="small" onClick={() => step({ t: 'build', c })}>{s.own[c].h === 4 ? 'Отель' : 'Дом'} −{BOARD[c].house}</Btn>}{can.sell(s, i, c) && <Btn kind="small ghost" onClick={() => step({ t: 'sell', c })}>Продать дом +{BOARD[c].house / 2}</Btn>}{can.mort(s, i, c) && <Btn kind="small ghost" onClick={() => step({ t: 'mort', c })}>Залог +{BOARD[c].price / 2}</Btn>}{can.unmort(s, i, c) && <Btn kind="small ghost" onClick={() => step({ t: 'unmort', c })}>Выкупить −{unmort(c)}</Btn>}</div>)}</div></Modal>}
      {panel === 'trade' && my && <Modal close={() => setPanel(null)}><Trade s={s} players={players} send={send} /></Modal>}
      {offer && <div className="veil"><div className="panel"><h2>{players[offer.with].name}, согласие?</h2><p>{players[offer.from].name} предлагает обмен.</p><p><b>Ты получаешь:</b> {[...offer.give.map(c => BOARD[c].n), offer.cash > 0 && `${offer.cash} деньгами`].filter(Boolean).join(', ') || 'ничего'}</p><p><b>Ты отдаёшь:</b> {[...offer.get.map(c => BOARD[c].n), offer.cash < 0 && `${-offer.cash} деньгами`].filter(Boolean).join(', ') || 'ничего'}</p><div className="row"><Btn onClick={() => { setOffer(null); step(net ? { t: 'answer', ok: true } : { ...offer, ok: true }) }}>Согласиться</Btn><Btn kind="ghost" sound="back" onClick={() => { setOffer(null); step(net ? { t: 'answer', ok: false } : { ...offer, ok: false }) }}>Отказаться</Btn></div></div></div>}
    </main>
  )
}
function Modal({ children, close }) {
  useEffect(() => { const f = e => e.key === 'Escape' && close(); addEventListener('keydown', f); return () => removeEventListener('keydown', f) }, [])
  return <div className="veil" onClick={e => e.target === e.currentTarget && close()}><div className="panel" role="dialog">{children}<Btn kind="ghost" sound="back" onClick={close}>Закрыть</Btn></div></div>
}
function Deed({ c, s, players }) {
  const b = BOARD[c], x = s.own[c], ABOUT = { start: 'Проходишь мимо — получаешь 200.', jam: 'Приехал сам — просто смотришь на машины. Застрял — нужен дубль или 50.', rest: 'Чай, лепёшка и никаких платежей.', tojam: 'Отсюда едут прямо в пробку, без денег за Старт.', chance: 'Случай из городской жизни: повезёт или нет.', fund: 'Случай из городской жизни: повезёт или нет.' }
  return <div className="deed">{b.t === 'street' && <i style={{ background: GROUPS[b.g] }} />}<h2>{b.n}</h2>
    {b.price ? <><p>Цена {b.price}. {x ? `Владелец: ${players[x.o].name}${x.m ? ', в залоге' : ''}` : 'Пока ничей'}</p>
      {b.t === 'street' ? <><table><tbody>{['Плата', '1 дом', '2 дома', '3 дома', '4 дома', 'Отель'].map((n, h) => <tr key={n} className={x && x.h === h ? 'now' : ''}><td>{n}</td><td>{rentAt(c, h) && (h ? rentAt(c, h) : b.rent)}</td></tr>)}</tbody></table><p>Дом стоит {b.house}. Весь цвет без домов — плата вдвое больше. Цвет: {group(c).map(k => BOARD[k].n).join(', ')}.</p></> : <p>{b.t === 'metro' ? 'Плата 25, 50, 100 или 200: чем больше станций у владельца, тем дороже.' : 'Плата: сумма кубиков, умноженная на 4. Если у владельца обе службы — на 10.'}</p>}</> : <p>{b.sum ? `Платишь ${b.sum}.` : ABOUT[b.t]}</p>}</div>
}
function Trade({ s, players, send }) {
  const i = s.turn, others = players.map((_, k) => k).filter(k => k !== i && !s.players[k].out), [w, setW] = useState(others[0]), [give, setGive] = useState([]), [get, setGet] = useState([]), [cash, setCash] = useState(0)
  const t = { t: 'trade', from: i, with: w, give, get, cash }, flip = (l, set) => c => { sfx('click'); set(l.includes(c) ? l.filter(x => x !== c) : [...l, c]) }
  const Pick = ({ list, on, tap, none }) => (list.length ? <div className="lots">{list.map(c => <button type="button" key={c} aria-pressed={on.includes(c)} style={{ '--g': BOARD[c].t === 'street' ? GROUPS[BOARD[c].g] : '#8fa3d8' }} onClick={() => tap(c)}>{BOARD[c].n}<small>{BOARD[c].price}</small></button>)}</div> : <p>{none}</p>)
  return <><h2>Обмен</h2>{others.length > 1 && <Seg label="С кем" value={w} set={k => { setW(k); setGet([]) }} items={others.map(k => [k, players[k].name])} />}
    <h3>Отдаю</h3><Pick list={tradable(s, i)} on={give} tap={flip(give, setGive)} none="Свободных участков нет" /><h3>Получаю</h3><Pick list={tradable(s, w)} on={get} tap={flip(get, setGet)} none="У соседа нет свободных участков" />
    <h3>{cash > 0 ? `Доплачиваю ${cash}` : cash < 0 ? `Мне доплачивают ${-cash}` : 'Без доплаты'}</h3><div className="row">{[-100, -10, 10, 100].map(d => <Btn kind="small ghost" key={d} onClick={() => setCash(Math.max(-s.players[w].money, Math.min(s.players[i].money, cash + d)))}>{d > 0 ? `+${d}` : `−${-d}`}</Btn>)}</div>
    <Btn disabled={!fair(s, t)} onClick={() => send(t)}>Предложить</Btn></>
}
