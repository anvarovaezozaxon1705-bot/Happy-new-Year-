// Новогодний праздник 2027: приветствие, меню и четыре игры. Живёт отдельно и загружается только при открытии.
import { useEffect, useMemo, useRef, useState } from 'react'
import '@fontsource/marck-script'
import '../newyear/newyear.css'
import { Btn, Icon, SoundControl } from '../ui.jsx'
import { festive, sfx } from '../audio.js'
import { getState, setState, useStore } from '../store.js'
import { link, share, telegram } from '../net/client.jsx'
import * as A from '../newyear/art.js'
import { DECOR_NAMES, DRESSED, HELLO, MAN, PARTS, RESULTS, SHOTS, deal, hit, swing, treeWord } from '../newyear/data.js'

const Svg = ({ v, html, ...p }) => <svg viewBox={v} aria-hidden="true" dangerouslySetInnerHTML={{ __html: html }} {...p} />
const wait = ms => new Promise(r => setTimeout(r, ms))

function Snow() {
  const ref = useRef()
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const f = Array.from({ length: 70 }, () => [Math.random(), Math.random(), .4 + Math.random()])
    let raf, w = 1, h = 1
    const draw = now => {
      const t = calm ? 0 : now / 1000, d = Math.min(2, devicePixelRatio || 1)
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.fillStyle = '#fff'
      for (const [a, b, z] of f) { g.globalAlpha = .25 + z * .4; g.beginPath(); g.arc(((a * w + Math.sin(t * .6 + b * 9) * 16) % w + w) % w, (b * h + t * 26 * z) % h, z * 2, 0, 7); g.fill() }
      if (!calm) raf = requestAnimationFrame(draw)
    }
    const ro = new ResizeObserver(() => { const d = Math.min(2, devicePixelRatio || 1); w = cv.clientWidth || 1; h = cv.clientHeight || 1; cv.width = w * d; cv.height = h * d; if (calm) draw(0) })
    ro.observe(cv); if (!calm) raf = requestAnimationFrame(draw)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])
  return <canvas className="ny-snow" ref={ref} aria-hidden="true" />
}

const Head = ({ title, back, label = 'К играм праздника' }) => (
  <header className="ny-top">
    <button type="button" className="round" aria-label={label} onClick={() => { sfx('back'); back() }}><Icon n="back" /></button>
    <h1>{title}</h1><SoundControl />
  </header>
)
function ShareBtn({ text, kind = 'ghost' }) {
  const [note, setNote] = useState('')
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 2500); return () => clearTimeout(t) }, [note])
  const send = () => {
    const app = window.Telegram?.WebApp
    if (app?.initData && app.openTelegramLink) app.openTelegramLink(telegram('https://t.me/With_friendS_games_bot?start=newyear', text))
    else share(link('newyear'), text, setNote)
  }
  return <Btn kind={kind} onClick={send}>{note || 'Отправить другу'}</Btn>
}
const Result = ({ title, text, again, menu, msg }) => (
  <div className="ny-sheet ny-result" role="status">
    <h2>{title}</h2><p>{text}</p>
    <div className="ny-row"><Btn onClick={again}>Ещё раз</Btn><ShareBtn text={msg} /></div>
    <Btn kind="ghost" sound="back" onClick={menu}>Другие игры</Btn>
  </div>
)

function Hello({ go }) {
  return (
    <main className="ny-page ny-hello">
      <div className="ny-corner"><button type="button" className="round" aria-label="В главное меню" onClick={() => { sfx('back'); go('') }}><Icon n="back" /></button><SoundControl /></div>
      <div className="ny-wish"><h1>С Новым<br />2027 годом!</h1>{HELLO.map(t => <p key={t}>{t}</p>)}</div>
      <div className="ny-scene"><Svg v="-190 -315 380 335" html={A.ground(0) + A.tree(A.READY) + A.gift(-118, 12, 1, '#d3202f', '#ffd76a') + A.gift(120, 12, .95, '#2450a8', '#fff') + A.gift(74, 17, .6, '#f2b632', '#d3202f')} /></div>
      <div className="ny-foot"><Btn sound="king" onClick={() => go('newyear-menu')}>Начать праздник 🎉</Btn></div>
    </main>
  )
}

const GAMES = [
  ['snowman', 'Слепи снеговика', 'Собери своего', A.man(DRESSED, 0, 58, .4)],
  ['tree', 'Наряди ёлку', 'Шары и гирлянды', A.tree(A.READY, 0, 58, .39)],
  ['snowball', 'Снежная битва', '', `<g transform="scale(1.05)">${A.target}</g>`],
  ['fortune', 'Предсказание на 2027', 'Что ждёт в новом году', `<g transform="translate(0 4) scale(1.15)">${A.crystal}</g>`],
]
function Menu({ go }) {
  const { newyear } = useStore()
  return (
    <main className="ny-page">
      <Head title="Новогодняя вечеринка" back={() => go('')} label="Вернуться в главное меню" />
      <nav className="ny-menu" aria-label="Новогодние игры">
        {GAMES.map(([id, n, d, pic]) => <button type="button" key={id} onClick={() => { sfx('click'); go(`newyear-${id}`) }}><Svg v="-75 -66 150 132" html={pic} /><b>{n}</b><small>{id === 'snowball' ? (newyear.best ? `Рекорд: ${newyear.best} из ${SHOTS}` : 'Пять снежков') : d}</small></button>)}
      </nav>
      <div className="ny-foot"><Btn kind="ghost" sound="back" onClick={() => go('')}>Вернуться в меню</Btn></div>
    </main>
  )
}

function Snowman({ menu }) {
  const [m, setM] = useState(MAN), [tab, setTab] = useState('shape'), [done, setDone] = useState(false)
  const view = (k, o) => (k === 'arms' ? `-130 ${A.top(o) - 40} 260 180` : ['shape', 'size'].includes(k) ? '-150 -345 300 360' : `-72 ${A.top(o) - (k === 'hat' ? 104 : k === 'scarf' ? 50 : 62)} 144 144`)
  return (
    <main className="ny-play">
      <Head title="Слепи снеговика" back={menu} />
      <div className="ny-stage"><Svg v="-190 -400 380 425" className={done ? 'ny-joy' : ''} preserveAspectRatio="xMidYMax meet" html={A.ground(0) + A.man(m)} /></div>
      {done ? <Result title="Готово!" text="Кажется, ты создал(а) самого стильного снеговика этой зимы! ☃️" msg="У меня самый стильный снеговик этой зимы. Слепи своего!" menu={menu} again={() => { setM(MAN); setTab('shape'); setDone(false) }} />
        : <div className="ny-sheet">
          <div className="ny-tabs" role="group" aria-label="Что меняем">{Object.entries(PARTS).map(([k, [n]]) => <button type="button" key={k} aria-pressed={tab === k} onClick={() => { sfx('click'); setTab(k) }}>{n}</button>)}</div>
          <div className="ny-opts" role="group" aria-label={PARTS[tab][0]}>{Object.entries(PARTS[tab][1]).map(([v, n]) => { const o = { ...m, [tab]: v, ...(tab !== 'size' && { size: 'm' }) }; return <button type="button" key={v} aria-label={n} title={n} aria-pressed={m[tab] === v} onClick={() => { sfx('move'); setM(q => ({ ...q, [tab]: v })) }}><Svg v={view(tab, o)} html={A.man(o)} /></button> })}</div>
          <Btn sound="win" onClick={() => setDone(true)}>Готово</Btn>
        </div>}
    </main>
  )
}

function Tree({ menu }) {
  const [items, setItems] = useState([]), [kind, setKind] = useState('red'), [done, setDone] = useState(false), [tip, setTip] = useState(''), svg = useRef(), drag = useRef(null), id = useRef(0)
  const point = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse()); return { x: p.x, y: p.y } }
  // Украшение держится на ёлке: за край не уходит, звезда у макушки садится на место
  const fit = (k, { x, y }) => {
    if (k === 'star' && y < -262 && Math.abs(x) < 40) return { x: 0, y: -288 }
    y = Math.max(k === 'garland' ? -244 : -262, Math.min(-18, y)); const w = A.half(y)
    return { x: k === 'garland' ? 0 : Math.max(-w, Math.min(w, x)), y }
  }
  const down = e => {
    if (done || drag.current) return
    const p = point(e), near = items.filter(d => d.k !== 'garland').findLast(d => Math.hypot(d.x - p.x, d.y - p.y) < 14)
    if (!near && (p.y < -325 || p.y > 12 || Math.abs(p.x) > A.half(Math.max(-280, Math.min(-18, p.y))) + 24)) return setTip('Нажимай на саму ёлку')
    if (!near && items.length >= 60) return setTip('Больше не поместится, ветки гнутся!')
    e.currentTarget.setPointerCapture(e.pointerId); setTip('')
    if (near) drag.current = near
    else { const d = { id: ++id.current, k: kind, ...fit(kind, p) }; drag.current = d; setItems(l => [...l, d]) }
    sfx('pickup')
  }
  const move = e => { const d = drag.current; if (d) { const q = fit(d.k, point(e)); setItems(l => l.map(o => (o.id === d.id ? { ...o, ...q } : o))) } }
  const up = () => { drag.current = null }
  const auto = () => { sfx('secret'); setTip(''); setItems(A.READY.map(d => ({ ...d, id: ++id.current }))) }
  return (
    <main className="ny-play">
      <Head title="Наряди ёлку" back={menu} />
      <div className="ny-stage" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <svg ref={svg} viewBox="-150 -325 300 345" preserveAspectRatio="xMidYMax meet" className={`${done ? 'ny-joy' : ''}`} role="img" aria-label={`Ёлка, украшений: ${items.length}`}><g dangerouslySetInnerHTML={{ __html: A.ground(0) }} /><g dangerouslySetInnerHTML={{ __html: A.tree(items) }} /></svg>
      </div>
      {done ? <Result title="Ёлка готова!" text={treeWord(items.length)} msg="Моя ёлка уже сияет. Наряди свою!" menu={menu} again={() => { setItems([]); setDone(false) }} />
        : <div className="ny-sheet">
          <p className="ny-tip" role="status">{tip || 'Выбери украшение и ставь его пальцем'}</p>
          <div className="ny-opts ten" role="group" aria-label="Украшения">{Object.entries(DECOR_NAMES).map(([k, n]) => <button type="button" key={k} aria-label={n} title={n} aria-pressed={kind === k} onClick={() => { sfx('click'); setKind(k); setTip(n) }}><Svg v={k === 'garland' ? '-45 -262 90 60' : '-20 -20 40 40'} html={k === 'garland' ? A.DECOR.garland(0, -236) : A.DECOR[k](0, 0)} /></button>)}</div>
          <div className="ny-row"><Btn kind="ghost" sound="back" disabled={!items.length} onClick={() => setItems(l => l.slice(0, -1))}>Отменить</Btn>{items.length ? <Btn kind="ghost" sound="back" onClick={() => setItems([])}>Очистить</Btn> : <Btn kind="ghost" onClick={auto}>За меня</Btn>}<Btn sound="win" onClick={() => setDone(true)}>Готово</Btn></div>
        </div>}
    </main>
  )
}

const G = 470 // линия снега в снежной битве
function Snowball({ menu }) {
  const best = useStore().newyear.best, [left, setLeft] = useState(SHOTS), [score, setScore] = useState(0), [end, setEnd] = useState(null), [say, setSay] = useState('')
  const svg = useRef(), foe = useRef(), ball = useRef(), mark = useRef(), g = useRef(null)
  if (!g.current) g.current = { a: 0, left: SHOTS, score: 0, fly: null, hurt: 0, show: 0 }
  useEffect(() => {
    let raf, last = performance.now()
    const loop = now => {
      const s = g.current, dt = Math.min(.05, (now - last) / 1000); last = now
      if (s.left || s.fly) s.a += dt * (1.15 + s.score * .16)
      s.hurt = Math.max(0, s.hurt - dt); const x = swing(s.a)
      foe.current.setAttribute('transform', `translate(${x} ${G}) rotate(${Math.sin(s.hurt * 40) * s.hurt * 22 + Math.cos(s.a) * 3})`)
      if (s.fly) {
        const f = s.fly; f.t = Math.min(1, f.t + dt / .34)
        ball.current.setAttribute('transform', `translate(${195 + (f.x - 195) * f.t} ${550 + (f.y - 550) * f.t - Math.sin(f.t * Math.PI) * 40}) scale(${1 - f.t * .5})`)
        if (f.t === 1) {
          s.fly = null; const ok = hit(f.x, f.y, x, G); s.show = .75
          mark.current.setAttribute('transform', `translate(${f.x} ${f.y})`); mark.current.lastChild.textContent = ok ? '+1' : ''
          if (ok) { setState(x => ({ stats: { ...x.stats, snow: x.stats.snow + 1 } })); s.score++; s.hurt = .5; setScore(s.score) } sfx(ok ? 'splat' : 'bump'); setSay(ok ? 'Попадание!' : 'Мимо!')
          if (!s.left) wait(750).then(() => { if (g.current !== s || !foe.current) return; setEnd({ score: s.score, record: s.score > getState().newyear.best }); if (s.score > getState().newyear.best) setState({ newyear: { best: s.score } }); sfx(s.score > 2 ? 'win' : 'lose') })
        }
      }
      ball.current.style.opacity = s.fly || s.left ? 1 : 0
      if (!s.fly) ball.current.setAttribute('transform', 'translate(195 550)')
      s.show = Math.max(0, s.show - dt); mark.current.style.opacity = Math.min(1, s.show * 3)
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [])
  // Пока снежок летит, новые нажатия не считаются
  const shoot = p => { const s = g.current; if (s.fly || !s.left || end) return; s.left--; setLeft(s.left); s.fly = { ...p, t: 0 }; sfx('throw') }
  const tap = e => { const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current.getScreenCTM().inverse()); shoot({ x: p.x, y: Math.min(p.y, G) }) }
  const again = () => { g.current = { a: Math.random() * 6, left: SHOTS, score: 0, fly: null, hurt: 0, show: 0 }; setLeft(SHOTS); setScore(0); setEnd(null); setSay('') }
  return (
    <main className="ny-play ny-battle">
      <Head title="Снежная битва" back={menu} />
      <div className="ny-score"><div><small>Попаданий</small><b>{score}</b></div><div><small>Снежки</small><em role="img" aria-label={`Осталось снежков: ${left}`}>{Array.from({ length: SHOTS }, (_, i) => <i key={i} className={i < left ? '' : 'no'} />)}</em></div><div><small>Рекорд</small><b>{best}</b></div></div>
      <div className="ny-stage" onPointerDown={tap} role="button" tabIndex="0" aria-label="Бросить снежок в центр" onKeyDown={e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); shoot({ x: 195, y: G - 90 }) } }}>
        <svg ref={svg} viewBox="0 180 390 410" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          <g dangerouslySetInnerHTML={{ __html: `<g transform="translate(195 0)">${A.ground(G)}</g>` }} />
          <g ref={foe} dangerouslySetInnerHTML={{ __html: A.man(DRESSED, 0, 0, .78) }} />
          <g ref={ball} dangerouslySetInnerHTML={{ __html: A.snowball }} />
          <g ref={mark} style={{ opacity: 0 }}><g dangerouslySetInnerHTML={{ __html: A.splat }} /><text y="7" textAnchor="middle" /></g>
        </svg>
        {!end && <p className="ny-tip" role="status">{say || 'Нажми туда, где снеговик окажется через миг'}</p>}
      </div>
      {end && <Result title={`${end.score} из ${SHOTS}${end.record ? ' · новый рекорд!' : ''}`} text={RESULTS[end.score]} msg={`Мой результат в снежной битве: ${end.score} из ${SHOTS}. Сможешь лучше?`} menu={menu} again={again} />}
    </main>
  )
}

function Fortune({ menu }) {
  const [now, setNow] = useState(null), [busy, setBusy] = useState(false), deck = useRef([]), live = useRef(true)
  useEffect(() => { live.current = true; return () => { live.current = false } }, [])
  const draw = async () => {
    if (busy) return
    setBusy(true); sfx('talk'); await wait(650); if (!live.current) return
    if (!deck.current.length) deck.current = deal(now?.t)
    setNow(deck.current.pop()); setBusy(false); sfx('secret')
  }
  return (
    <main className="ny-play ny-fortune">
      <Head title="Предсказание на 2027" back={menu} />
      <div className="ny-stage"><div className={`ny-orb ${busy ? 'busy' : ''}`}><div aria-live="polite">{busy ? <p>Шар думает…</p> : now ? <><small>{now.c}</small><p>{now.t}</p></> : <p>Загадай что-нибудь хорошее и нажми кнопку</p>}</div></div><i className="ny-stand" /></div>
      <div className="ny-foot"><Btn aria-disabled={busy} onClick={draw}>{now ? 'Получить ещё одно предсказание' : 'Получить предсказание'}</Btn>{now && <ShareBtn text={`Моё предсказание на 2027 год: «${now.t}» А что ждёт тебя?`} />}<Btn kind="ghost" sound="back" onClick={menu}>Другие игры</Btn></div>
    </main>
  )
}

const VIEWS = { menu: Menu, snowman: Snowman, tree: Tree, snowball: Snowball, fortune: Fortune }
export default function NewYear({ go, view }) {
  useEffect(() => { festive(true); return () => festive(false) }, [])
  const View = Object.hasOwn(VIEWS, view) ? VIEWS[view] : Hello, wire = useMemo(A.wire, []), lights = !['snowman', 'tree', 'snowball', 'menu'].includes(view)
  return (
    <div className="ny">
      <Svg v="0 0 1 1" className="ny-defs" html={A.DEFS} />
      <i className="ny-moon" aria-hidden="true" />
      {(view === 'menu' || view === 'fortune') && <Svg v="-195 -160 390 200" className="ny-land" preserveAspectRatio="xMidYMax meet" html={A.ground(-60)} />}
      <Snow />
      {lights && <Svg v="0 0 1365 60" className={`ny-wire ${view === 'fortune' ? 'low' : ''}`} preserveAspectRatio="xMidYMin slice" html={wire} />}
      <View key={view} go={go} menu={() => go('newyear-menu')} />
    </div>
  )
}
