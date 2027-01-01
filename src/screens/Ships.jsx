import { useEffect, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { aim, canPlace, cells, empty, FLEET, randomFleet, remaining, shoot } from '../games/ships.js'
import { Curtain, LEVELS, Over, played, Seg } from '../games/common.jsx'
import { sfx } from '../audio.js'
import { NetPanel } from '../net/client.jsx'

const L = 'АБВГДЕЖИКЛ', where = i => `${L[i % 10]}${Math.floor(i / 10) + 1}`, RES = { miss: 'мимо', hit: 'ранен', sunk: 'убит' }
function Sea({ ships, shots, tap, sel = -1, last, small, off }) {
  const map = new Map(); ships?.forEach((s, k) => cells(s).forEach((c, j) => map.set(c, [k, j === 0, j === s.len - 1, s.v])))
  return (
    <div className={`sea ${small ? 'small' : ''} ${off ? 'off' : ''}`}>
      {[...L].map((c, i) => <b key={c} style={{ gridArea: `1/${i + 2}` }}>{c}</b>)}{Array.from({ length: 10 }, (_, i) => <b key={i} style={{ gridArea: `${i + 2}/1` }}>{i + 1}</b>)}
      {Array.from({ length: 100 }, (_, i) => {
        const m = map.get(i), st = shots?.[i], cls = `${m ? `ship ${m[1] ? 'a' : ''} ${m[2] ? 'z' : ''} ${m[3] ? 'v' : 'h'}` : ''} ${m && m[0] === sel ? 'sel' : ''} ${st || ''} ${last === i ? 'last' : ''}`, style = { gridArea: `${Math.floor(i / 10) + 2}/${i % 10 + 2}` }
        return tap ? <button type="button" key={i} style={style} className={cls} disabled={off || (!!shots && !!st)} aria-label={`${where(i)}${st ? `, ${RES[st]}` : m ? ', корабль' : ''}`} onClick={() => tap(i, m?.[0])} /> : <i key={i} style={style} className={cls} />
      })}
    </div>
  )
}

export default function Ships({ go }) {
  const [mode, setMode] = useState(null), [level, setLevel] = useState('medium')
  if (mode) return <Play mode={mode} level={level} go={go} exit={() => setMode(null)} />
  return (
    <main className="page">
      <Top title="Морской бой" sub="Поле 10 на 10, десять кораблей" go={go} />
      <div className="modes">
        <section className="panel"><h2>С компьютером</h2><p>На сложном уровне он считает, где корабль вероятнее всего.</p><Seg label="Сложность" value={level} set={setLevel} items={LEVELS} /><Btn onClick={() => setMode('ai')}>Играть</Btn></section>
        <section className="panel"><h2>Вдвоём</h2><p>Один телефон на двоих. Промах — передаёшь другу, поля спрятаны.</p><Btn onClick={() => setMode('pvp')}>Играть вдвоём</Btn></section>
        <NetPanel game="ships" go={go} />
      </div>
      <p className="rules">Один корабль на четыре клетки, два на три, три на две и четыре на одну. Корабли не касаются друг друга. Попал — стреляешь ещё.</p>
    </main>
  )
}

function Place({ name, done }) {
  const [ships, setShips] = useState(randomFleet), [sel, setSel] = useState(-1), [note, setNote] = useState('')
  const put = (k, s) => { if (canPlace(ships, s, k)) { sfx('move'); setNote(''); setShips(ships.map((x, i) => (i === k ? s : x))) } else { sfx('bump'); setNote('Сюда не встанет: рядом другой корабль или край поля') } }
  const spin = k => { const s = ships[k]; if (s.len > 1) put(k, { ...s, v: !s.v }) }
  const tap = (i, k) => { if (k !== undefined) return k === sel ? spin(k) : (sfx('click'), setNote(''), setSel(k)); if (sel >= 0) put(sel, { ...ships[sel], at: i }) }
  return (
    <div className="battle"><Sea ships={ships} tap={tap} sel={sel} />
      <div className="side"><h2>{name}</h2><p className="status" role="status">{note || (sel < 0 ? 'Нажми на корабль, чтобы его передвинуть' : 'Нажми на пустую клетку, чтобы поставить туда. Ещё раз на корабль — повернуть')}</p>
        <div className="row"><Btn kind="small ghost" onClick={() => { setShips(randomFleet()); setSel(-1); setNote('') }}>Перемешать</Btn><Btn kind="small ghost" disabled={sel < 0} onClick={() => spin(sel)}>Повернуть</Btn></div><Btn sound="king" onClick={() => done(ships)}>В бой!</Btn></div>
    </div>
  )
}

export function Play({ mode, level, go, exit, net, players }) {
  const first = () => ({ fleet: mode === 'ai' ? [null, randomFleet()] : [null, null], shots: [empty(), empty()], turn: 0, last: null, won: null }), ai = mode === 'ai'
  const [local, setG] = useState(first), g = net ? net.s : local, [me, setMe] = useState(net ? net.seat : 0), [hold, setHold] = useState(false)
  const names = net ? players.map(p => p.name) : ai ? ['Твой флот', 'Компьютер'] : ['Игрок 1', 'Игрок 2'], placing = net ? (net.s.ready[me] ? -1 : me) : g.fleet[0] === null ? 0 : g.fleet[1] === null ? 1 : -1
  // shots[i] — выстрелы игрока i по полю соперника
  const fire = at => {
    if (net) return net.act({ t: 'fire', at })
    const t = g.turn, r = shoot(g.fleet[1 - t], g.shots[t], at); if (!r) return
    sfx({ miss: 'step', hit: 'capture', sunk: 'boom' }[r.res])
    setG({ ...g, shots: g.shots.map((x, i) => (i === t ? r.shots : x)), last: { t, at, res: r.res }, turn: r.res === 'miss' ? 1 - t : t, won: r.won ? t : null })
    if (r.won) { sfx(ai && t ? 'lose' : 'win'); played('ships', ai && !t) }
    if (!ai && r.res === 'miss') { setHold(true); setTimeout(() => setHold(false), 1100) }
  }
  useEffect(() => { if (net && g.won !== null) { sfx(g.won === me ? 'win' : 'lose'); played('ships', g.won === me) } }, [g.won])
  useEffect(() => { if (net || !ai || placing >= 0 || g.turn !== 1 || g.won !== null) return; const t = setTimeout(() => fire(aim(g.shots[1], remaining(g.fleet[0], g.shots[1]), level)), 850); return () => clearTimeout(t) }, [g])
  const idle = net && placing < 0 && !net.s.ready[1 - me], next = placing >= 0 ? placing : g.turn, curtain = !net && !ai && !hold && g.won === null && next !== me, foe = 1 - me, l = g.last
  const said = l ? `${!net && ai ? (l.t ? 'Компьютер' : 'Ты') : names[l.t]}: ${where(l.at)}, ${RES[l.res]}` : 'Стреляй по полю соперника'
  const left = i => { const r = net ? net.s.left[i] : remaining(g.fleet[i], g.shots[1 - i]); return <div className="fleet" aria-label={`Осталось кораблей: ${r.length}`}>{FLEET.map((n, k) => { const alive = r.filter(x => x === n).length > FLEET.slice(0, k).filter(x => x === n).length; return <span key={k} className={alive ? '' : 'dead'}>{Array.from({ length: n }, (_, j) => <i key={j} />)}</span> })}</div> }
  return (
    <main className="page">
      <Top title="Морской бой" sub={placing >= 0 ? 'Расставь корабли' : net ? `Против: ${names[1 - me]}` : ai ? 'Против компьютера' : 'Вдвоём'} go={go} />
      {placing >= 0 ? !curtain && <Place key={placing} name={net || ai ? 'Твой флот' : names[placing]} done={f => net ? net.act({ t: 'fleet', ships: f }) : setG({ ...g, fleet: g.fleet.map((x, i) => (i === placing ? f : x)) })} />
        : idle ? <div className="scene"><h2>Флот готов</h2><p>{names[1 - me]} ещё расставляет корабли</p></div> : !curtain && <div className="battle">
          <Sea shots={g.shots[me]} ships={g.won !== null ? g.fleet[foe] : null} tap={fire} off={g.turn !== me || g.won !== null || hold} last={l?.t === me ? l.at : -1} />
          <div className="side">
            <p className="status" role="status">{g.won !== null ? '' : `${said}. ${g.turn !== me ? (net ? `Стреляет ${names[1 - me]}` : ai ? 'Стреляет компьютер' : '') : 'Твой выстрел'}`}</p>
            <h3>Осталось потопить</h3>{left(foe)}<h3>{net || ai ? 'Твоё поле' : `Поле: ${names[me]}`}</h3><Sea small ships={g.fleet[me]} shots={g.shots[foe]} last={l?.t === foe ? l.at : -1} />
          </div>
        </div>}
      {curtain && <Curtain name={names[next]} note={placing >= 0 ? 'Флот расставлен' : l ? said : 'Оба флота готовы'} ready={() => setMe(next)} />}
      {g.won !== null && <Over net={net} title={net ? (g.won === me ? 'Победа за тобой!' : `Победа: ${names[g.won]}`) : ai ? (g.won ? 'Победил компьютер' : 'Победа за тобой!') : `Победа: ${names[g.won]}`} text={`Выстрелов: ${g.shots[g.won].filter(x => x === 'hit' || x === 'sunk').length} в цель. Поля открыты, можно посмотреть.`} again={() => { setG(first()); setMe(0) }} exit={exit} />}
    </main>
  )
}
