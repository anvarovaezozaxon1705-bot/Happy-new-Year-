import { useEffect, useRef, useState } from 'react'
import { Btn, Icon, Skyline, SoundControl } from '../ui.jsx'
import { progress, resetProgress, sections, setState, useStore } from '../store.js'
import { useGift } from '../gift.js'
import { sfx } from '../audio.js'

let booted = false
const LINES = ['INITIALIZING SYSTEM...', 'LOADING 2026 MEMORIES...', 'CALIBRATING HUMOR... 100%', 'COUNTING OPINIONS... OVERFLOW']
const CARDS = [
  ['world', 'Open World: Ташкент', 'Весь город, машина, метро и миссия всей жизни'],
  ['checkers', 'Checkers', 'Русские шашки: против ИИ или друга'],
  ['awards', 'Timur Awards', 'Шесть наград, один лауреат'],
  ['predictions', 'Predictions 2027', 'Точность не гарантируем'],
  ['letter', 'Secret Letter', 'Открыть, когда будет тихо'],
]

function Boot({ ready, done }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setV(x => Math.min(ready ? 100 : 92, x + 2 + Math.random() * 4)), 80)
    return () => clearInterval(t)
  }, [ready])
  useEffect(() => { if (v >= 100) { const t = setTimeout(done, 450); return () => clearTimeout(t) } }, [v])
  return (
    <main className="boot">
      <h1 className="glitch" data-t="TIMUR.EXE">TIMUR.EXE</h1>
      <div className="log" aria-live="polite">{LINES.slice(0, 1 + Math.floor(v / 27)).map(l => <p key={l}>{l}</p>)}</div>
      <div className="bar" role="progressbar" aria-label="Загрузка" aria-valuenow={Math.round(v)}><i style={{ width: `${v}%` }} /></div>
    </main>
  )
}

export default function Home({ go, ready }) {
  const s = useStore(), gift = useGift(), [boot, setBoot] = useState(!booted), [ask, setAsk] = useState(false), taps = useRef(0)
  if (boot) return <Boot ready={ready} done={() => { booted = true; setBoot(false) }} />
  const done = sections(s), total = progress(s)
  const egg = () => { if (++taps.current % 7 === 0) dispatchEvent(new Event('timur-egg')) }
  if (!s.started) return (
    <main className="home welcome">
      <Skyline />
      <div className="hero">
        {gift?.timur && <img className="face" src={gift.timur} alt="Тимур" />}
        <h1 onClick={egg}>WELCOME, TIMUR!</h1>
        <p>THE 2026 EDITION IS READY.</p>
        <Btn kind="big" sound="king" onClick={() => setState({ started: true })}>START EXPERIENCE</Btn>
        <small>Со звуком интереснее. Выключить его можно в любой момент.</small>
      </div>
    </main>
  )
  return (
    <main className="home">
      <Skyline fire={total === 100} />
      <div className="corner"><SoundControl /></div>
      <div className="hero">
        {gift?.timur && <img className="face" src={gift.timur} alt="Тимур" />}
        <div>
          <h1 onClick={egg}>TIMUR.EXE</h1>
          <p>{total === 100 ? 'Пройдено полностью. С Новым 2027 годом!' : 'The 2026 Edition'}</p>
          <div className="total"><div className="bar" role="progressbar" aria-label="Прогресс прохождения" aria-valuenow={total}><i style={{ width: `${total}%` }} /></div><b>{total}%</b></div>
        </div>
      </div>
      <nav className="cards" aria-label="Главное меню">
        {CARDS.map(([id, t, d]) => (
          <button type="button" key={id} className={`card ${id}`} onClick={() => { sfx('click'); go(id) }}>
            <Icon n={id} size={id === 'world' ? 76 : 44} />
            <span><b>{t}</b><em>{d}</em></span>
            <i className="meter" style={{ '--v': done[id] }}>{done[id] === 1 && <Icon n="check" size={16} />}</i>
          </button>
        ))}
      </nav>
      <footer>
        {ask ? <>Стереть весь прогресс? <Btn kind="link" onClick={() => { resetProgress(); setAsk(false) }}>Да, заново</Btn><Btn kind="link" onClick={() => setAsk(false)}>Нет</Btn></>
          : <Btn kind="link" onClick={() => setAsk(true)}>Начать прохождение заново</Btn>}
      </footer>
    </main>
  )
}
