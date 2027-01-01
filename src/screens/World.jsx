import { useEffect, useRef, useState } from 'react'
import { Btn, Icon, SoundControl } from '../ui.jsx'
import { getState, resetWorld, setState } from '../store.js'
import { sfx } from '../audio.js'
import { Game, JOBS, sum } from '../city/game.js'
import { CARS } from '../city/models.js'
import { loadCity } from '../city/town.js'
import { LANDMARKS, MEMORIES } from '../city/map.js'
import { SECRETS, TASKS } from '../city/quests.js'
import { POSTCARDS } from '../content.js'
import { COOP } from '../city/coop.js'
import { NetPanel } from '../net/client.jsx'
import { Invite, Says } from './Online.jsx'

const TIPS = [
  'Совет: в телефоне есть работа. Начни с курьера, если машина ещё не нравится.',
  'Совет: зелёные точки на мини-карте — автобусные остановки.',
  'Совет: самса у киоска возвращает силы, и снова можно бежать.',
  'Совет: метро стоит 2 000 сум и довозит в любой конец города.',
  'Совет: в автобусе можно крутить головой и смотреть в окно.',
]
const taxiFare = (g, to) => Math.round((6000 + Math.hypot(to.x - g.p.x, to.y - g.p.y) * 2.4) / 1000) * 1000
const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })
const wait = ms => new Promise(r => setTimeout(r, ms))

// Весь Ташкент: прокрутка, масштаб, точка назначения
function CityMap({ game, meta, close, ride }) {
  const box = useRef(), inner = useRef(), [zoom, setZoom] = useState(5), [pin, setPin] = useState(null), center = useRef(null)
  const pc = o => ({ left: `${o.x / meta.W * 100}%`, top: `${o.y / meta.H * 100}%` })
  useEffect(() => {
    const c = center.current || game.p, b = box.current, i = inner.current
    b.scrollLeft = c.x / meta.W * i.clientWidth - b.clientWidth / 2; b.scrollTop = c.y / meta.H * i.clientHeight - b.clientHeight / 2
  }, [zoom])
  const scale = f => {
    const b = box.current, i = inner.current
    center.current = { x: (b.scrollLeft + b.clientWidth / 2) / i.clientWidth * meta.W, y: (b.scrollTop + b.clientHeight / 2) / i.clientHeight * meta.H }
    sfx('click'); setZoom(z => Math.max(1, Math.min(12, z * f)))
  }
  const tap = e => { const r = inner.current.getBoundingClientRect(); sfx('click'); setPin({ x: (e.clientX - r.left) / r.width * meta.W, y: (e.clientY - r.top) / r.height * meta.H, n: 'Точка на карте' }) }
  const goal = game.goals()[0]
  return (
    <div className="veil citymap">
      <div className="map-top"><h2>Ташкент</h2><Btn kind="small ghost" aria-label="Отдалить" onClick={() => scale(1 / 1.6)}>−</Btn><Btn kind="small ghost" aria-label="Приблизить" onClick={() => scale(1.6)}>+</Btn><Btn kind="small" sound="back" onClick={close}>Закрыть</Btn></div>
      <div className="map-box" ref={box} tabIndex="0" aria-label="Карта Ташкента, прокручивается">
        <div className="map-in" ref={inner} style={{ width: `${zoom * 100}%`, minWidth: 700 * zoom / 5, aspectRatio: meta.W / meta.H }} onClick={tap}>
          <img src="./map/city.webp" alt="" draggable="false" />
          {zoom < 4 && meta.districts.map(d => { let x = 0, y = 0; for (let i = 0; i < d.p.length; i += 2) { x += d.p[i]; y += d.p[i + 1] } return <span key={d.n} className="district" style={pc({ x: x / d.p.length * 2, y: y / d.p.length * 2 })}>{d.n.replace(' район', '')}</span> })}
          {zoom >= 2.5 && meta.metro.map(m => <button type="button" key={m.n} className="m" title={m.n} aria-label={`Метро ${m.n}`} style={pc(m)} onClick={e => { e.stopPropagation(); sfx('click'); setPin({ ...m, n: `Метро «${m.n}»` }) }}>M</button>)}
          {zoom >= 2.5 && LANDMARKS.map(([k, n]) => <button type="button" key={k} className="place" style={pc(meta.spots[k])} onClick={e => { e.stopPropagation(); sfx('click'); setPin({ ...meta.spots[k], n }) }}>{n}</button>)}
          <i className="dot car" style={pc(game.car)} />
          {game.goals().map((o, i) => <i key={i} className="dot goal" style={pc(o)} />)}
          {game.net && [...game.net.peers.values()].map(q => <span key={q.id} className="dot pal" style={pc(q)}><em>{q.name}</em></span>)}
          <i className="dot me" style={pc(game.p)} />
          {pin && <i className="dot pin" style={pc(pin)} />}
        </div>
      </div>
      <div className="map-bot">
        <p className="legend"><i style={{ background: '#fff' }} />Ты <i style={{ background: '#ffd23d' }} />Задание <i style={{ background: '#1f9dff' }} />Машина</p>
        {pin ? <Btn onClick={() => ride(pin, 'Такси')}>{pin.n}: такси {sum(taxiFare(game, pin))}</Btn> : goal ? <Btn onClick={() => ride(goal, 'Такси')}>Такси до цели: {sum(taxiFare(game, goal))}</Btn> : <span>Ткни в карту, и такси довезёт</span>}
        <small>© участники OpenStreetMap, Overture Maps Foundation</small>
      </div>
    </div>
  )
}

function Metro({ from, meta, close, ride }) {
  return (
    <div className="veil"><div className="panel metro">
      <h2>Метро «{from.n}»</h2><p>Проезд 2 000 сум. Куда едем?</p>
      <div className="stations">{meta.metro.filter(m => m !== from).map(m => <button type="button" key={m.n} onClick={() => { sfx('click'); ride(m, 'Метро') }}>{m.n}</button>)}</div>
      <Btn kind="ghost" sound="back" onClick={close}>Выйти наверх</Btn>
    </div></div>
  )
}

function BusBoard({ data, close }) {
  return (
    <div className="veil"><div className="panel busboard">
      <h2>{data.n}</h2><p>Проезд 2 000 сум, платишь при входе</p>
      {data.list.map(l => <div className="line" key={l.num + l.to}><b style={{ background: l.c }}>{l.num}</b><div><strong>До: {l.to}</strong>{l.next.length > 0 && <small>{l.next.join(' → ')}</small>}</div><Btn kind="small" onClick={() => { l.wait(); close() }}>{Math.round(l.eta) < 8 ? 'Подходит' : `Ждать ${Math.round(l.eta)} с`}</Btn></div>)}
      <Btn kind="ghost" sound="back" onClick={close}>Не ждать</Btn>
    </div></div>
  )
}

const COLORS = ['#eef0f0', '#1b1d21', '#a51d2a', '#1f4f9c', '#d9a421', '#2f6f4c', '#d9e4ea', '#7b3fa0']
function Together({ game, net, close, go }) {
  if (!net) return <NetPanel game="world" go={go} title="Гулять вместе" text="Один Ташкент на всех: видите друг друга, катаетесь в одной машине и проходите 20 совместных заданий. До 8 человек." />
  const { room } = net, G = game.net, others = room.players.filter(p => p.id !== room.me), done = game.s.coop || [], n = room.players.filter(p => p.on).length, cur = room.task && COOP.find(t => t.id === room.task.id)
  return <>
    <Invite code={room.code} game="world" title="Ташкент вместе" say={net.say} />
    <Says send={k => { net.link.send({ t: 'say', k }); close() }} />
    {others.map(p => { const q = G.peers.get(p.id); return <div className="offer" key={p.id}><div><strong>{p.name}</strong><small>{!p.on ? 'не в сети' : q ? `${Math.round(Math.hypot(q.x - game.p.x, q.y - game.p.y))} м от тебя` : 'сейчас не видно'}</small></div>{q && !G.nocab && <Btn kind="small ghost" onClick={() => { close(); G.join(p.id) }}>К другу</Btn>}</div> })}
    <h3>Задания вместе: {done.length} из {COOP.length}</h3>
    {n < 2 && <p>Для заданий нужны хотя бы двое. Отправь ссылку другу.</p>}
    {cur && <div className="offer"><div><strong>Сейчас: {cur.name}</strong><small>{G.hint()}</small></div><Btn kind="small ghost" onClick={() => net.link.send({ t: 'stop' })}>Отменить</Btn></div>}
    {!cur && COOP.map(t => <div className="offer" key={t.id}><div><strong>{done.includes(t.id) && '✓ '}{t.name}</strong><small>{t.text}</small><em>{t.win ? `победителю ${sum(t.win)}` : `каждому ${sum(t.pay)}`}</em></div><Btn kind="small" disabled={n < 2} onClick={() => { G.start(t.id); close() }}>Начать</Btn></div>)}
  </>
}
function Phone({ game, hud, close, net, go, restart }) {
  const [ask, setAsk] = useState(false), [tab, setTab] = useState(net ? 'net' : 'job'), [, again] = useState(0), s = game.s, act = f => () => { f(); again(x => x + 1) }
  return (
    <div className="veil" onClick={e => e.target === e.currentTarget && close()}><div className="panel phone">
      <div className="phone-top"><span>{hud.clock}</span><b>{sum(s.money)}</b></div>
      <div className="seg" role="tablist">{[['net', 'Вместе'], ['job', 'Работа'], ['cars', 'Гараж'], ['help', 'Помощь']].map(([k, n]) => <button type="button" role="tab" aria-selected={tab === k} key={k} onClick={() => { sfx('click'); setTab(k) }}>{n}</button>)}</div>
      <div className="phone-in" hidden={ask}>
        {tab === 'net' && <Together game={game} net={net} close={close} go={go} />}
        {tab === 'job' && <>
          {game.job && <div className="offer"><div><strong>Сейчас: {JOBS[game.job.type][0]}</strong><small>{game.job.text}</small></div><Btn kind="small ghost" onClick={act(() => game.quit())}>Отменить</Btn></div>}
          {!game.job && Object.entries(JOBS).map(([k, [n, d, p]]) => <div className="offer" key={k}><div><strong>{n}</strong><small>{d}</small><em>{p}</em></div><Btn kind="small" onClick={() => { game.hire(k); close() }}>Начать</Btn></div>)}
          <p className="fine">Выполнено заказов: {s.jobs || 0}. Ещё платят за задания, секреты и открытки.</p>
        </>}
        {tab === 'cars' && <>
          {Object.entries(CARS).filter(([, c]) => c.name).map(([k, c]) => { const own = s.cars.includes(k); return <div className="offer" key={k}><div><strong>{c.name}</strong><small>{c.info}. До {Math.round(c.top * 3.6)} км/ч</small>{!own && <em>{sum(c.price)}</em>}</div>{s.ride === k ? <span className="mine">Твоя</span> : <Btn kind="small" onClick={act(() => game.buy(k))}>{own ? 'Выбрать' : 'Купить'}</Btn>}</div> })}
          <p>Цвет</p><div className="colors">{COLORS.map(c => <button type="button" key={c} style={{ background: c }} aria-label={`Цвет ${c}`} aria-pressed={s.paint[s.ride] === c} onClick={act(() => { sfx('click'); game.color(c) })} />)}</div>
          <Btn onClick={() => { game.call(); close() }}>Подогнать машину ко мне</Btn>
        </>}
        {tab === 'help' && <ul>
          <li><b>Ходить:</b> джойстик слева или WASD. Бежать: кнопка «Бег» или Shift.</li><li><b>Смотреть вокруг:</b> веди пальцем или мышкой по экрану.</li><li><b>Машина:</b> джойстик вперёд — газ, назад — тормоз. На клавиатуре пробел — ручник, H — сигнал.</li><li><b>Действие:</b> жёлтая кнопка или E.</li><li><b>Вид из глаз:</b> кнопка «Вид» или V.</li><li><b>Автобус:</b> подойди к остановке и открой расписание.</li><li><b>Далеко:</b> метро, такси через карту или автобус.</li>
        </ul>}
      </div>
      {ask ? <div className="again" role="alertdialog" aria-label="Начать Ташкент заново?"><p>Начать Ташкент заново? Деньги, машины и задания в городе обнулятся. Остальные игры не изменятся.</p><div className="row"><Btn kind="small" onClick={restart}>Да, заново</Btn><Btn kind="small ghost" sound="back" onClick={() => setAsk(false)}>Нет</Btn></div></div>
        : <div className="row"><Btn kind="ghost" sound="back" onClick={close}>Убрать телефон</Btn><Btn kind="ghost" onClick={() => setAsk(true)}>Начать заново</Btn></div>}
    </div></div>
  )
}

function Bearing({ game }) {
  const ref = useRef()
  useEffect(() => { let f; const t = () => { f = requestAnimationFrame(t); const b = game.dead ? null : game.bearing(), e = ref.current; if (!e) return; e.style.opacity = b ? 1 : 0; if (!b) return; e.firstChild.style.transform = `rotate(${b.a}rad)`; e.lastChild.textContent = b.d < 1000 ? `${Math.round(b.d / 5) * 5} м` : `${(b.d / 1000).toFixed(1).replace('.', ',')} км` }; t(); return () => cancelAnimationFrame(f) }, [game])
  return <div className="bearing" ref={ref} aria-hidden="true"><i>▲</i><span /></div>
}

function Loader({ done }) {
  const ref = useRef(), [tip] = useState(() => TIPS[Math.random() * TIPS.length | 0]), [v, setV] = useState(0)
  useEffect(() => {
    const cv = ref.current, tall = innerHeight > innerWidth, w = tall ? 720 : 1280, h = tall ? 1280 : 720
    cv.width = w; cv.height = h
    const g = cv.getContext('2d'), n = tall ? 3 : 4
    const tint = ['#1d4fd8', '#6a2be0', '#0f8fd0', '#3a1f86']
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h)
    for (let i = 0; i < n; i++) {
      const slant = 46, gap = 5, a = i / n, b = (i + 1) / n
      g.save(); g.beginPath()
      if (tall) { const y0 = a * h, y1 = b * h, s0 = i ? slant : 0, s1 = i < n - 1 ? slant : 0; g.moveTo(0, y0 + s0 + gap); g.lineTo(w, y0 - s0 + gap); g.lineTo(w, y1 - s1 - gap); g.lineTo(0, y1 + s1 - gap) }
      else { const x0 = a * w, x1 = b * w, s0 = i ? slant : 0, s1 = i < n - 1 ? slant : 0; g.moveTo(x0 + s0 + gap, 0); g.lineTo(x1 + s1 - gap, 0); g.lineTo(x1 - s1 - gap, h); g.lineTo(x0 - s0 + gap, h) }
      g.closePath(); g.clip()
      const box = tall ? [0, a * h - 50, w, h / n + 100] : [a * w - 50, 0, w / n + 100, h]
      const sky = g.createLinearGradient(0, box[1], 0, box[1] + box[3]); sky.addColorStop(0, tint[i]); sky.addColorStop(1, '#0a0d2c')
      g.fillStyle = sky; g.fillRect(...box)
      g.fillStyle = '#ffffff22'
      for (let q = 0; q < 9; q++) { const bw = box[2] / 9, bh = box[3] * (.2 + ((q * 37 + i * 53) % 60) / 100); g.fillRect(box[0] + q * bw, box[1] + box[3] - bh, bw - 5, bh) }
      g.restore()
    }
    const t = setInterval(() => setV(x => x + 3), 75)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { if (v >= 100) done() }, [v])
  return (
    <main className="loader">
      <canvas ref={ref} role="img" aria-label="Загрузочный экран города" />
      <div className="loader-t"><b>ТАШКЕНТ</b><span>ОТКРЫТЫЙ ГОРОД</span></div>
      <div className="loader-b"><small>Карта: © участники OpenStreetMap, Overture Maps Foundation</small><p>{tip}</p><div className="bar"><i style={{ width: `${Math.min(100, v)}%` }} /></div></div>
    </main>
  )
}

function Joystick({ set }) {
  const [k, setK] = useState(null), base = useRef()
  const move = e => {
    const r = base.current.getBoundingClientRect(), m = r.width / 2
    let x = (e.clientX - r.left - m) / m, y = (e.clientY - r.top - m) / m
    const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d }
    setK([x, y]); set(d < .15 ? { x: 0, y: 0 } : { x, y })
  }
  const end = () => { setK(null); set({ x: 0, y: 0 }) }
  return (
    <div className="stick" ref={base} aria-hidden="true"
      onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); move(e) }}
      onPointerMove={e => k && move(e)} onPointerUp={end} onPointerCancel={end}>
      <i style={{ transform: `translate(${(k?.[0] || 0) * 38}px, ${(k?.[1] || 0) * 38}px)` }} />
    </div>
  )
}

function Dialog({ d, close }) {
  const [i, setI] = useState(0)
  const next = () => { sfx('talk'); i + 1 < d.lines.length ? setI(i + 1) : close() }
  useEffect(() => {
    const k = e => { if (['KeyE', 'Enter', 'Space', 'Escape'].includes(e.code) && !e.repeat) { e.preventDefault(); next() } }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  })
  return (
    <button type="button" className="dialog" onClick={next}>
      <b>{d.who}</b><span key={i} aria-live="polite">{d.lines[i]}</span><em>{i + 1 < d.lines.length ? 'Дальше' : 'Закрыть'}</em>
    </button>
  )
}

// Новое прохождение: город собирается с нуля, поэтому экран создаётся заново
export default function World(props) {
  const [run, setRun] = useState(0)
  return <City key={run} {...props} again={() => setRun(n => n + 1)} />
}

function City({ go, net, again }) {
  const cv = useRef(), mini = useRef(), game = useRef()
  const [font, setFont] = useState(false), [ready, setReady] = useState(false)
  const [hud, setHud] = useState(null), [dialog, setDialog] = useState(null), [memory, setMemory] = useState(null), [map, setMap] = useState(false), [finale, setFinale] = useState(false)
  const [meta, setMeta] = useState(null), [fail, setFail] = useState(false), [metro, setMetro] = useState(null), [trip, setTrip] = useState(''), [note, setNote] = useState(''), [live, setLive] = useState(false), [phone, setPhone] = useState(false), [bus, setBus] = useState(null), over = useRef()

  useEffect(() => {
    loadCity().then(setMeta).catch(() => setFail(true))
    loadImage('./map/city.webp').then(i => { over.current = i }).catch(() => {})
    document.fonts.load('20px "Russo One"', 'Ташкент A').catch(() => 0).then(() => setFont(true))
  }, [])
  useEffect(() => {
    if (!ready) return
    let g
    try { g = game.current = new Game(cv.current, {
      save: getState().world, meta, link: net?.link,
      on: {
        save: world => setState(s => ({ world, stats: { ...s.stats, earned: s.stats.earned + Math.max(0, world.money - s.world.money) } })), hud: setHud,
        dialog: (who, lines, then) => { sfx('talk'); g.pause(true); setDialog({ who, lines, then, id: Math.random() }) },
        memory: i => { g.pause(true); setMemory(i) },
        metro: m => { sfx('talk'); g.pause(true); setMetro(m) }, note: setNote,
        bus: b => { sfx('talk'); g.pause(true); setBus(b) },
        finale: () => setTimeout(() => setFinale(true), 2600),
      },
    }) } catch (e) { console.error(e); return setFail('gl') }
    if (import.meta.env.DEV) window.__game = g
    const t = setInterval(() => mini.current && over.current && g.map(mini.current, over.current), 160)
    g.start().then(() => { if (!g.dead) { setLive(true); if (getState().world.stage) g.pause(false) } }).catch(() => setFail('map'))
    if (getState().world.stage === 0) { g.pause(true); setDialog({ who: 'Ташкент', id: 0, lines: ['Это настоящий Ташкент: улицы и дома стоят там же, где в жизни. Гуляй, где хочешь.', 'Ходить: джойстик слева или WASD. Смотреть вокруг: веди по экрану. Жёлтая стрелка показывает, куда идти.', 'Нужны деньги или машина? Открой телефон. Рядом есть автобусы, метро и такси.'] }) }
    return () => { clearInterval(t); g.destroy() }
  }, [ready])
  const modal = !live || dialog || memory !== null || map || finale || metro || trip || phone || bus
  useEffect(() => { game.current?.pause(!!modal) }, [modal])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 3000); return () => clearTimeout(t) }, [note])
  // Старая игра при выходе сохраняется сама, поэтому сначала отключаем ей сохранение
  const restart = () => { game.current.on.save = () => {}; resetWorld(); again() }
  const ride = async (to, how) => {
    const g = game.current; if (g.net?.nocab) { setMap(false); setMetro(null); return setNote('Во время этого задания такси и метро не работают') } const price = how === 'Метро' ? 2000 : taxiFare(g, to)
    if (g.s.money < price) { setMap(false); setMetro(null); return setNote(`Не хватает денег: нужно ${sum(price)}. Работа есть в телефоне`) }
    setMap(false); setMetro(null); setTrip(how === 'Метро' ? `Метро · ${to.n}` : 'Такси уже едет'); sfx(how === 'Метро' ? 'secret' : 'car')
    const [ok] = await Promise.all([g.travel(to.x, to.y).catch(() => false), wait(900)])
    setTrip(''); if (ok) g.pay(-price, how); else setNote('Туда такси не поедет: это уже за городом')
  }
  useEffect(() => {
    const k = e => {
      const free = live && !dialog && memory === null && !finale && !metro && !trip && !bus
      if (e.code === 'KeyM' && free && !phone) setMap(m => !m)
      if (e.code === 'KeyT' && free && !map) setPhone(m => !m)
      if (e.code === 'Escape') { setMap(false); setMemory(null); setMetro(null); setPhone(false); setBus(null) }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [dialog, memory, finale, metro, trip, live, phone, bus, map])

  if (fail) return <div className="wait"><div><p>{fail === 'gl' ? 'Этот браузер не смог запустить 3D. Обнови его или открой игру в Chrome или Safari.' : 'Карта города не загрузилась. Проверь интернет.'}</p><Btn onClick={() => location.reload()}>Попробовать ещё раз</Btn></div></div>
  if (!font || !meta) return <div className="wait">LOADING…</div>
  if (!ready) return <Loader done={() => setReady(true)} />
  return (
    <main className="world">
      <canvas ref={cv} aria-label="Ташкент в 3D. Управление: WASD, мышь, действие — E" />
      {hud && <>
        <div className="hud-l">
          <button type="button" className="round" aria-label="В меню" onClick={() => { sfx('back'); go('') }}><Icon n="back" /></button>
          <div className="quest">
            <b>{hud.coop ? `Вместе: ${hud.coop}` : hud.job ? `Работа: ${hud.job}` : hud.stage === 6 ? 'С Новым годом!' : hud.stage ? `${hud.stage}/5 · ${TASKS[hud.stage - 1]}` : 'Новый год в Ташкенте'}</b>
            <span>{hud.hint}</span>
          </div>
        </div>
        <div className="hud-r">
          <SoundControl />
          <button type="button" className="mini" aria-label="Открыть карту города" onClick={() => { if (live) { sfx('click'); setMap(true) } }}><canvas ref={mini} width="224" height="176" /></button>
          <small>{hud.speed !== null && <b>{hud.speed} км/ч<br /></b>}{hud.place}</small>
        </div>
        <div className="purse"><b>{sum(hud.money)}</b><span>{hud.clock}</span><div className="energy" role="img" aria-label={`Силы ${hud.energy}%`}><i style={{ width: `${hud.energy}%` }} /></div></div>
        {live && !modal && <Bearing game={game.current} />}
        {!modal && <p className="keys">WASD идти · Shift бежать · E действие · V вид · T телефон · M карта</p>}
        {!modal && <Joystick set={v => { game.current.stick = v }} />}
        {!modal && <div className="tools">
          <button type="button" onPointerDown={e => { e.preventDefault(); sfx('click'); setPhone(true) }}><Icon n="phone" /><small>Телефон</small></button>
          <button type="button" onPointerDown={e => { e.preventDefault(); game.current.view() }}><Icon n="eye" /><small>Вид</small></button>
          {hud.speed === null && !hud.ride && <button type="button" className={hud.run ? 'on' : ''} aria-pressed={hud.run} onPointerDown={e => { e.preventDefault(); game.current.run = !hud.run }}><Icon n="run" /><small>Бег</small></button>}
        </div>}
        {!modal && <button type="button" className={`act ${hud.act ? 'on' : ''}`} disabled={!hud.act} onPointerDown={e => { e.preventDefault(); game.current.act() }}><kbd>E</kbd>{hud.act || 'Действие'}</button>}
      </>}
      {dialog && <Dialog key={dialog.id} d={dialog} close={() => { setDialog(null); dialog.then?.() }} />}
      {memory !== null && (
        <div className="veil" onClick={() => setMemory(null)}>
          <figure className="polaroid text"><h2>{POSTCARDS[memory][0]}</h2><figcaption>{POSTCARDS[memory][1]}</figcaption></figure>
          <Btn autoFocus>Забрать открытку</Btn>
        </div>
      )}
      {!live && <div className="veil trip"><p>Загружаю Ташкент…</p></div>}
      {trip && <div className="veil trip"><p>{trip}</p><div className="bar"><i /></div></div>}
      {metro && <Metro from={metro} meta={meta} close={() => setMetro(null)} ride={ride} />}
      {phone && <Phone game={game.current} hud={hud} close={() => setPhone(false)} net={net} go={go} restart={restart} />}
      {bus && <BusBoard data={bus} close={() => setBus(null)} />}
      {map && <CityMap game={game.current} meta={meta} close={() => setMap(false)} ride={ride} />}
      {note && <div className="toast on" role="status">{note}</div>}
      {finale && (
        <div className="veil passed">
          <h2>Миссия пройдена</h2>
          <p className="reward">Награда: 100 000 сум и полный дом друзей</p>
          <ul>{TASKS.map((t, i) => <li key={t} style={{ animationDelay: `${.4 + i * .25}s` }}><Icon n="check" size={20} />{t}</li>)}</ul>
          <blockquote>Город большой, а самые важные люди помещаются за одним столом.</blockquote>
          <div className="row"><Btn onClick={() => { game.current.show = false; setFinale(false) }}>Гулять дальше</Btn><Btn kind="ghost" onClick={restart}>Начать заново</Btn><Btn kind="ghost" onClick={() => go('')}>В меню</Btn></div>
        </div>
      )}
    </main>
  )
}
