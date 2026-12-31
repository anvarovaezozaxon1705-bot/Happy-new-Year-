import { useEffect, useRef, useState } from 'react'
import { Btn, Icon, Skyline, Top } from '../ui.jsx'
import { DEFAULT_LETTER } from '../content.js'
import { useGift } from '../gift.js'
import { setState } from '../store.js'
import { duckMusic, sfx } from '../audio.js'

const time = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

export default function Letter({ go }) {
  const gift = useGift(), text = gift.letter.trim() || DEFAULT_LETTER
  const paras = text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean)
  const [open, setOpen] = useState(false), [end, setEnd] = useState(false), [play, setPlay] = useState(false), [pos, setPos] = useState([0, 0])
  const audio = useRef(), tail = useRef()
  useEffect(() => () => duckMusic(false), [])
  useEffect(() => { duckMusic(play) }, [play])
  // Финал наступает, когда дочитали до подписи.
  useEffect(() => {
    if (!open) return
    let io
    const t = setTimeout(() => {
      io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); setTimeout(() => { setEnd(true); setState({ letter: true }); sfx('win') }, 900) } }, { threshold: .6 })
      io.observe(tail.current)
    }, 1200 + paras.length * 700)
    return () => { clearTimeout(t); io?.disconnect() }
  }, [open])
  const start = () => {
    sfx('paper'); setOpen(true)
    audio.current?.play().catch(() => {})
  }
  const toggle = () => { const a = audio.current; a.paused ? a.play().catch(() => {}) : a.pause() }
  return (
    <main className={`page letter ${open ? 'open' : ''}`}>
      <Skyline city={false} fire={end} />
      <Top title="Secret Letter" sub={open ? '' : 'Одно непрочитанное сообщение'} go={go} />
      {gift.voice && <audio ref={audio} src={gift.voice} preload="auto" onPlay={() => setPlay(true)} onPause={() => setPlay(false)} onEnded={() => setPlay(false)}
        onTimeUpdate={e => setPos([e.target.currentTime, e.target.duration || 0])} onLoadedMetadata={e => setPos([0, e.target.duration || 0])} />}
      {!open ? (
        <button type="button" className="envelope" onClick={start} aria-label="Открыть письмо">
          <span className="paper-peek" /><span className="body" /><span className="flap" /><span className="seal">27</span>
          <em>{gift.voice ? 'Нажми, чтобы открыть. Письмо с голосом' : 'Нажми, чтобы открыть'}</em>
        </button>
      ) : (
        <article className="sheet">
          {gift.voice && (
            <div className="voice">
              <button type="button" className="round" onClick={toggle} aria-label={play ? 'Пауза' : 'Слушать письмо'}><Icon n={play ? 'pause' : 'play'} /></button>
              <input type="range" aria-label="Перемотка" min="0" max={pos[1] || 1} step="0.1" value={pos[0]} onChange={e => { audio.current.currentTime = +e.target.value }} />
              <span>{time(pos[0])} / {time(pos[1])}</span>
            </div>
          )}
          {paras.map((p, i) => <p key={i} style={{ animationDelay: `${.5 + i * .7}s` }}>{p}</p>)}
          <p className="sign" ref={tail} style={{ animationDelay: `${.5 + paras.length * .7}s` }}>{gift.sign || 'Твой друг'}</p>
        </article>
      )}
      {end && <div className="wish"><h2>С Новым 2027 годом, Тимур!</h2><Btn onClick={() => go('')}>В меню</Btn></div>}
    </main>
  )
}
