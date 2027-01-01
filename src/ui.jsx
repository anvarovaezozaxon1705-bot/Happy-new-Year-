import { useEffect, useRef, useState } from 'react'
import { useStore } from './store.js'
import { setSound, sfx, unlock } from './audio.js'

const P = {
  world: 'M4 20V9l5-3v14M9 20V4l6 3v13M15 20v-9l5 2v7M2 20h20',
  newyear: 'M12 2l4.500 5.500h-2.500l4 5h-3l4 5.500H5l4-5.500H6l4-5H7.500zM12 18v4',
  checkers: 'M12 5a7 4 0 1 0 .01 0M5 9v5c0 2.200 3.100 4 7 4s7-1.800 7-4V9',
  online: 'M8 6a3.500 3.500 0 1 0 .01 0M16.500 7a3 3 0 1 0 .01 0M2 20c0-4 3-6 6-6s6 2 6 6M14.500 14.500c4-1.500 7.500 1 7.500 5.500', cards: 'M3 7h18v12H3zM3 7l9 7 9-7M12 4.500c-1.500-2.500-5 0 0 3.500 5-3.500 1.500-6 0-3.500z',
  monopoly: 'M4 11l8-7 8 7v9H4zM10 20v-6h4v6',
  durak: 'M4 6l9-3 5 14-9 3zM15 4h5v15h-2', uno: 'M6 3h12v18H6zM12 7a3.500 5 0 1 0 .01 0', mafia: 'M4 12h16M7 12l1-7c2-2 6 1 8 0l1 7M6 16a2.500 2.500 0 1 0 5 0zM13 16a2.500 2.500 0 1 0 5 0zM11 16h2', ships: 'M3 14h18l-3 6H6zM7 14V9h7v5M10 9V4M14 11h4', tictac: 'M4 4l6 6M10 4l-6 6M17 14a3 3 0 1 0 .01 0M13 3v18M3 13h18',
  records: 'M7 4h10v5a5 5 0 0 1-10 0zM7 6H3c0 3 2 5 4.500 5M17 6h4c0 3-2 5-4.500 5M12 14v4M8 20h8M9.500 18h5',
  predictions: 'M12 3a8 8 0 1 0 .01 0M7 21h10M12 7l1.200 2.800L16 11l-2.800 1.200L12 15l-1.200-2.800L8 11l2.800-1.200z',
  letter: 'M3 6h18v13H3zM3 6l9 7 9-7',
  back: 'M15 5l-7 7 7 7', sound: 'M4 9v6h4l5 4V5L8 9zM16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11', mute: 'M4 9v6h4l5 4V5L8 9zM17 9l5 6M22 9l-5 6',
  map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14', book: 'M4 5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1zM12 6v13',
  chat: 'M4 5h16v11h-9l-4 4v-4H4zM8 9h8M8 12h5', crown: 'M4 18h16l1-11-5 4-4-6-4 6-5-4z', clock: 'M12 3a9 9 0 1 0 .01 0M12 7v5l4 2',
  fork: 'M12 21v-8M12 13L5 6M12 13l7-7M5 11V6h5M19 11V6h-5', infinity: 'M12 12c-2-3-4-4-6-4a4 4 0 0 0 0 8c2 0 4-1 6-4s4-4 6-4a4 4 0 0 1 0 8c-2 0-4-1-6-4z',
  phone: 'M7 3h10v18H7zM11 18h2', eye: 'M2 12c3-5 6-7 10-7s7 2 10 7c-3 5-6 7-10 7s-7-2-10-7zM12 9a3 3 0 1 0 .01 0', run: 'M14 4a1.500 1.500 0 1 0 .01 0M7 11l3-3 4 1 2 3 3 1M14 9l-3 5 3 3v4M11 14l-2 3-4 1',
  play: 'M7 4l13 8-13 8z', pause: 'M7 4v16M17 4v16', check: 'M5 12l5 5 9-10',
}
export const Icon = ({ n, size = 24 }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={P[n]} /></svg>
)

export function Btn({ children, sound = 'click', kind = '', onClick, ...rest }) {
  return <button type="button" className={`btn ${kind}`} onClick={e => { unlock(); sfx(sound); onClick?.(e) }} {...rest}>{children}</button>
}

export function SoundControl() {
  const { sound } = useStore(), [open, setOpen] = useState(false), ref = useRef()
  useEffect(() => {
    if (!open) return
    const out = e => { if (!ref.current.contains(e.target)) setOpen(false) }
    const esc = e => e.key === 'Escape' && setOpen(false)
    addEventListener('pointerdown', out); addEventListener('keydown', esc)
    return () => { removeEventListener('pointerdown', out); removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div className="sound" ref={ref}>
      <button type="button" className="round" aria-label="Настройки звука" aria-expanded={open} onClick={() => { unlock(); setOpen(!open) }}><Icon n={sound.muted ? 'mute' : 'sound'} /></button>
      {open && (
        <div className="panel sound-panel">
          <Btn kind="small" aria-pressed={sound.muted} onClick={() => setSound({ muted: !sound.muted })}>{sound.muted ? 'Включить звук' : 'Выключить звук'}</Btn>
          <label>Музыка<input type="range" min="0" max="1" step="0.05" value={sound.music} onChange={e => setSound({ music: +e.target.value })} /></label>
          <label>Эффекты<input type="range" min="0" max="1" step="0.05" value={sound.sfx} onChange={e => setSound({ sfx: +e.target.value })} onPointerUp={() => sfx('pickup')} /></label>
        </div>
      )}
    </div>
  )
}

export function Top({ title, sub, go }) {
  useEffect(() => { scrollTo(0, 0) }, [])
  return (
    <header className="top">
      <button type="button" className="round" aria-label="В меню" onClick={() => { sfx('back'); go('') }}><Icon n="back" /></button>
      <div><h1>{title}</h1>{sub && <p>{sub}</p>}</div>
      <SoundControl />
    </header>
  )
}

// Ночной город со снегом — фон главной. fire — салют поверх.
export function Skyline({ fire = false, city = true }) {
  const ref = useRef()
  useEffect(() => {
    const cv = ref.current, g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    let raf, w, h, back, sparks = [], next = 0
    const flakes = Array.from({ length: 110 }, () => [Math.random(), Math.random(), .3 + Math.random()])
    const resize = () => {
      const d = Math.min(2, devicePixelRatio || 1)
      w = cv.clientWidth || 1; h = cv.clientHeight || 1
      cv.width = w * d; cv.height = h * d
      back = document.createElement('canvas'); back.width = cv.width; back.height = cv.height
      const b = back.getContext('2d'); b.scale(d, d)
      const sky = b.createLinearGradient(0, 0, 0, h)
      sky.addColorStop(0, '#04050f'); sky.addColorStop(.5, '#0b1238'); sky.addColorStop(.78, city ? '#3b1f86' : '#1a1750'); sky.addColorStop(1, city ? '#1d63c9' : '#0b1238')
      b.fillStyle = sky; b.fillRect(0, 0, w, h)
      let seed = 7
      const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      b.fillStyle = '#fff'
      for (let i = 0; i < 90; i++) { b.globalAlpha = rnd() * .7; b.fillRect(rnd() * w, rnd() * h * .6, 1.5, 1.5) }
      b.globalAlpha = 1
      if (city) {
        const base = h * .86
        for (const [scale, col, lit] of [[.42, '#1f2a78', .12], [.32, '#121a52', .3], [.2, '#080c2a', .5]]) {
          for (let x = -20; x < w;) {
            const bw = 34 + rnd() * 62, bh = h * scale * (.45 + rnd() * .75), y = base - bh
            b.fillStyle = col; b.fillRect(x, y, bw, h)
            if (rnd() > .6) { b.fillRect(x + bw / 2 - 1.5, y - 26, 3, 26); b.fillStyle = '#ff4f7b'; b.fillRect(x + bw / 2 - 2, y - 28, 4, 4) }
            for (let wx = x + 7; wx < x + bw - 8; wx += 11) for (let wy = y + 10; wy < base; wy += 15) if (rnd() < lit) {
              b.fillStyle = rnd() > .3 ? '#7cc4ff' : rnd() > .5 ? '#c79bff' : '#ffe0a0'; b.globalAlpha = .35 + rnd() * .6; b.fillRect(wx, wy, 5, 7); b.globalAlpha = 1
            }
            x += bw + rnd() * 8
          }
        }
        // мокрая дорога с отражением
        b.save(); b.translate(0, base * 2); b.scale(1, -1); b.globalAlpha = .5; b.drawImage(back, 0, (base - (h - base)) * d, w * d, (h - base) * d, 0, base - (h - base), w, h - base); b.restore()
        const fog = b.createLinearGradient(0, base, 0, h); fog.addColorStop(0, '#2fb4ff55'); fog.addColorStop(.1, '#0a103ccc'); fog.addColorStop(1, '#04050f')
        b.fillStyle = fog; b.fillRect(0, base, w, h - base); b.fillStyle = '#2fb4ff'; b.fillRect(0, base, w, 2)
      }
      b.globalAlpha = 1
    }
    const ro = new ResizeObserver(resize); ro.observe(cv); resize()
    let last = performance.now()
    const loop = now => {
      const dt = Math.min(.05, (now - last) / 1000), t = now / 1000; last = now
      const d = cv.width / w
      g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(d, 0, 0, d, 0, 0)
      g.fillStyle = '#fff'
      for (const f of flakes) {
        const x = ((f[0] * w + Math.sin(t * .5 + f[1] * 9) * 20) % w + w) % w, y = (f[1] * h + t * 34 * f[2]) % h
        g.globalAlpha = .25 + f[2] * .4; g.beginPath(); g.arc(x, y, f[2] * 1.7, 0, 7); g.fill()
      }
      if (fire && !calm) {
        if (now > next) {
          next = now + 420 + Math.random() * 500
          const x = w * (.1 + Math.random() * .8), y = h * (.08 + Math.random() * .4), c = ['#2fb4ff', '#b56bff', '#ffd27a', '#ff7ad1', '#fff'][Math.random() * 5 | 0]
          for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, v = 70 + Math.random() * 130; sparks.push([x, y, Math.cos(a) * v, Math.sin(a) * v, 1.5, c]) }
          sfx('boom')
        }
        for (const s of sparks) { s[0] += s[2] * dt; s[1] += s[3] * dt; s[2] *= .975; s[3] = s[3] * .975 + 34 * dt; s[4] -= dt; g.globalAlpha = Math.max(0, Math.min(1, s[4])); g.fillStyle = s[5]; g.fillRect(s[0] - 1.6, s[1] - 1.6, 3.2, 3.2) }
        sparks = sparks.filter(s => s[4] > 0)
      }
      g.globalAlpha = 1
      if (!calm) raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [fire, city])
  return <canvas className="sky" ref={ref} aria-hidden="true" />
}
