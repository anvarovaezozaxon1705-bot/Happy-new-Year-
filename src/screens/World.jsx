import { useEffect, useRef, useState } from 'react'
import { Btn, Icon, SoundControl } from '../ui.jsx'
import { comic, loadImage, useGift } from '../gift.js'
import { getState, setState } from '../store.js'
import { sfx } from '../audio.js'
import { Game } from '../world/engine.js'
import { MEMORIES, PLACES, W, H } from '../world/map.js'
import { SECRETS, TASKS } from '../world/quests.js'
import { MEMORY_TEXT } from '../content.js'

const TIPS = [
  'Совет: побочные квесты не дают опыта. Только истории.',
  'Совет: на льду пруда можно кататься.',
  'Совет: синяя машина у гаража — твоя.',
  'Совет: кот в секретной зоне знает больше, чем говорит.',
]

function Loader({ gift, pics, done }) {
  const ref = useRef(), [tip] = useState(() => TIPS[Math.random() * TIPS.length | 0]), [v, setV] = useState(0)
  useEffect(() => {
    // Коллаж в духе загрузочных экранов: фото превращаются в комикс-панели.
    const cv = ref.current, tall = innerHeight > innerWidth, w = tall ? 720 : 1280, h = tall ? 1280 : 720
    cv.width = w; cv.height = h
    const g = cv.getContext('2d'), n = tall ? 3 : 4, all = [pics.face, ...pics.photos].filter(Boolean)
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
      if (all.length) g.drawImage(comic(all[i % all.length], Math.round(box[2]), Math.round(box[3])), box[0], box[1])
      else {
        g.fillStyle = '#ffffff22'
        for (let q = 0; q < 9; q++) { const bw = box[2] / 9, bh = box[3] * (.2 + ((q * 37 + i * 53) % 60) / 100); g.fillRect(box[0] + q * bw, box[1] + box[3] - bh, bw - 5, bh) }
      }
      g.restore()
    }
    const t = setInterval(() => setV(x => x + 3), 75)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { if (v >= 100) done() }, [v])
  return (
    <main className="loader">
      <canvas ref={ref} role="img" aria-label="Загрузочный экран города" />
      <div className="loader-t"><b>TIMUR CITY</b><span>2026 EDITION</span></div>
      <div className="loader-b"><p>{tip}</p><div className="bar"><i style={{ width: `${Math.min(100, v)}%` }} /></div></div>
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

export default function World({ go }) {
  const gift = useGift(), cv = useRef(), mini = useRef(), big = useRef(), game = useRef()
  const [pics, setPics] = useState(null), [ready, setReady] = useState(false)
  const [hud, setHud] = useState(null), [dialog, setDialog] = useState(null), [memory, setMemory] = useState(null), [map, setMap] = useState(false), [finale, setFinale] = useState(false)

  useEffect(() => {
    const get = s => (s ? loadImage(s).catch(() => null) : null)
    Promise.all([get(gift.timur), ...gift.photos.map(p => get(p.src)), document.fonts.load('20px "Russo One"', 'Тимур A').catch(() => 0)])
      .then(([face, ...rest]) => setPics({ face, photos: rest.slice(0, -1).filter(Boolean) }))
  }, [])
  useEffect(() => {
    if (!ready) return
    const g = game.current = new Game(cv.current, {
      save: getState().world, face: pics.face, photos: pics.photos,
      on: {
        save: world => setState({ world }), hud: setHud,
        dialog: (who, lines, then) => { sfx('talk'); g.pause(true); setDialog({ who, lines, then, id: Math.random() }) },
        memory: i => { g.pause(true); setMemory(i) },
        finale: () => setTimeout(() => setFinale(true), 1800),
      },
    })
    if (import.meta.env.DEV) window.__game = g
    const t = setInterval(() => mini.current && g.map(mini.current), 120)
    if (getState().world.stage === 0) { g.pause(true); setDialog({ who: 'Timur City', id: 0, lines: ['Добро пожаловать в город. Ходить: WASD или стрелки, на телефоне — джойстик слева.', 'Действие: клавиша E или кнопка справа. Жёлтая стрелка ведёт к заданию, но кто ж тебя заставит.'] }) }
    return () => { clearInterval(t); g.destroy() }
  }, [ready])
  const modal = dialog || memory !== null || map || finale
  useEffect(() => { game.current?.pause(!!modal) }, [modal])
  useEffect(() => { if (map) game.current.map(big.current, true) }, [map])
  useEffect(() => {
    const k = e => {
      if (e.code === 'KeyM' && !dialog && memory === null && !finale) setMap(m => !m)
      if (e.code === 'Escape') { setMap(false); setMemory(null) }
    }
    addEventListener('keydown', k); return () => removeEventListener('keydown', k)
  }, [dialog, memory, finale])

  if (!pics) return <div className="wait">LOADING…</div>
  if (!ready) return <Loader gift={gift} pics={pics} done={() => setReady(true)} />
  const photo = memory !== null && gift.photos[memory]
  return (
    <main className="world">
      <canvas ref={cv} aria-label="Город. Управление: WASD или стрелки, действие — E" />
      {hud && <>
        <div className="hud-l">
          <button type="button" className="round" aria-label="В меню" onClick={() => { sfx('back'); go('') }}><Icon n="back" /></button>
          <div className="quest">
            <b>{hud.stage === 6 ? 'FAMILY HAPPINESS' : hud.stage ? `${hud.stage}/5 · ${TASKS[hud.stage - 1]}` : 'PERSONAL LIFE UPDATE'}</b>
            <span>{hud.hint}</span>
          </div>
        </div>
        <div className="hud-r">
          <SoundControl />
          <button type="button" className="mini" aria-label="Открыть карту города" onClick={() => { sfx('click'); setMap(true) }}><canvas ref={mini} width="224" height="176" /></button>
          <small>{hud.place}</small>
        </div>
        <div className="counts"><span>Задания {Math.max(0, hud.stage - 1)}/5</span><span>Память {hud.memories}/{MEMORIES.length}</span><span>Секреты {hud.secrets}/{SECRETS.length}</span></div>
        {!modal && <Joystick set={v => { game.current.stick = v }} />}
        {!modal && <button type="button" className={`act ${hud.act ? 'on' : ''}`} disabled={!hud.act} onPointerDown={e => { e.preventDefault(); game.current.act() }}><kbd>E</kbd>{hud.act || 'Действие'}</button>}
      </>}
      {dialog && <Dialog key={dialog.id} d={dialog} close={() => { setDialog(null); dialog.then?.() }} />}
      {memory !== null && (
        <div className="veil" onClick={() => setMemory(null)}>
          <figure className={`polaroid ${photo ? '' : 'text'}`}>
            {photo && <img src={photo.src} alt={photo.caption || 'Наше фото'} />}
            <figcaption>{photo?.caption || MEMORY_TEXT[memory]}</figcaption>
          </figure>
          <Btn autoFocus>Сохранить в сердце</Btn>
        </div>
      )}
      {map && (
        <div className="veil" onClick={() => setMap(false)}>
          <div className="bigmap"><canvas ref={big} width="1120" height="880" />
            {PLACES.map(p => <span key={p.name} style={{ left: `${(p.x + p.w / 2) / W * 100}%`, top: `${(p.y + p.h / 2) / H * 100}%` }}>{p.secret && !hud.secrets ? '???' : p.name}</span>)}
          </div>
          <p className="legend"><i style={{ background: '#fff' }} />Ты <i style={{ background: '#ffd23d' }} />Задание <i style={{ background: '#1f9dff' }} />Машина</p>
          <Btn>Закрыть карту</Btn>
        </div>
      )}
      {finale && (
        <div className="veil passed">
          <h2>MISSION PASSED</h2>
          <p className="reward">Награда: FAMILY HAPPINESS</p>
          <ul>{TASKS.map((t, i) => <li key={t} style={{ animationDelay: `${.4 + i * .25}s` }}><Icon n="check" size={20} />{t}</li>)}</ul>
          <blockquote>Тимур, хватит проходить побочные квесты. Пора сосредоточиться на основной сюжетной линии.</blockquote>
          <p className="dlc">DLC «Холостяцкая жизнь» завершено.</p>
          <div className="row"><Btn onClick={() => { game.current.show = false; setFinale(false) }}>Гулять дальше</Btn><Btn kind="ghost" onClick={() => go('')}>В меню</Btn></div>
        </div>
      )}
    </main>
  )
}
