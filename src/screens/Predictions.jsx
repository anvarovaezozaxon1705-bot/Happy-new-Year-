import { useRef, useState } from 'react'
import { Btn, Skyline, Top } from '../ui.jsx'
import { PREDICTIONS } from '../content.js'
import { setState } from '../store.js'
import { sfx } from '../audio.js'

const CATS = Object.keys(PREDICTIONS)
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a }

export default function Predictions({ go }) {
  const [cat, setCat] = useState(null), [now, setNow] = useState(null), decks = useRef({})
  // Колода без повторов: новый круг начинается, когда всё показано.
  const draw = c => {
    const key = c || 'all', d = decks.current
    if (!d[key]?.length) {
      d[key] = shuffle((c ? [c] : CATS).flatMap(k => PREDICTIONS[k].map(t => ({ c: k, t }))))
      if (d[key].at(-1).t === now?.t) d[key].unshift(d[key].pop())
    }
    setNow({ ...d[key].pop(), n: (now?.n || 0) + 1 })
    setState(s => ({ predictions: s.predictions + 1 })); sfx('secret')
  }
  return (
    <main className="page predictions">
      <Skyline city={false} />
      <Top title="Predictions 2027" sub="Источник: хрустальный шар, версия 20.27" go={go} />
      <div className="orb-wrap">
        <div className="orb" key={now?.n || 0}><div aria-live="polite">{now ? <><b>{now.c}</b><p>{now.t}</p></> : <p>Шар прогрелся. Спрашивай, Тимур. Только коротко.</p>}</div></div>
        <div className="stand" />
      </div>
      <Btn kind="big" sound="talk" onClick={() => draw(cat)}>RANDOM PREDICTION</Btn>
      <div className="chips" role="group" aria-label="Категория">
        {[null, ...CATS].map(c => <button type="button" key={c || 'all'} aria-pressed={cat === c} onClick={() => { setCat(c); draw(c) }}>{c || 'Всё сразу'}</button>)}
      </div>
    </main>
  )
}
