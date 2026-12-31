import { useEffect, useState } from 'react'
import { GiftContext, loadGift } from './gift.js'
import { getState, setState } from './store.js'
import { sfx, unlock } from './audio.js'
import Home from './screens/Home.jsx'
import World from './screens/World.jsx'
import Checkers from './screens/Checkers.jsx'
import Awards from './screens/Awards.jsx'
import Predictions from './screens/Predictions.jsx'
import Letter from './screens/Letter.jsx'
import Studio from './screens/Studio.jsx'

const SCREENS = { world: World, checkers: Checkers, awards: Awards, predictions: Predictions, letter: Letter, studio: Studio }
const current = () => location.hash.slice(1)

export default function App() {
  const [route, setRoute] = useState(current)
  const [gift, setGift] = useState(null)
  const [toast, setToast] = useState('')
  const reload = () => loadGift().then(setGift)

  useEffect(() => {
    reload()
    const nav = () => { setRoute(current()); scrollTo(0, 0) }
    addEventListener('hashchange', nav)
    // Звук разрешаем только после первого действия человека.
    const wake = () => unlock()
    addEventListener('pointerup', wake); addEventListener('keydown', wake)
    let typed = ''
    const egg = e => {
      if (e.target.closest?.('input,textarea') || e.key.length > 1) return
      typed = (typed + e.key.toLowerCase()).slice(-5)
      if (typed === 'timur' || typed === 'тимур' || typed === 'ешьгк') hack()
    }
    addEventListener('keydown', egg)
    addEventListener('timur-egg', hack)
    return () => {
      removeEventListener('hashchange', nav); removeEventListener('pointerup', wake); removeEventListener('keydown', wake)
      removeEventListener('keydown', egg); removeEventListener('timur-egg', hack)
    }
  }, [])
  function hack() {
    const on = !getState().hacker
    setState({ hacker: on }); sfx('secret')
    document.documentElement.classList.toggle('hacker', on)
    setToast(on ? 'Пасхалка найдена: режим «Тимур прав»' : 'Режим «Тимур прав» выключен. Но он всё равно прав')
  }
  useEffect(() => { document.documentElement.classList.toggle('hacker', getState().hacker) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t) }, [toast])

  const go = r => { if (r === current()) return; location.hash = r; if (!r) history.replaceState(null, '', location.pathname + location.search) }
  const Screen = Object.hasOwn(SCREENS, route) ? SCREENS[route] : Home
  return (
    <GiftContext.Provider value={gift || undefined}>
      {gift || Screen === Home ? <Screen key={route} go={go} ready={!!gift} reload={reload} /> : <div className="wait">LOADING…</div>}
      {gift?.draft && !['studio', 'world'].includes(route) && <button type="button" className="draft" onClick={() => go('studio')}>Черновик · в студию</button>}
      <div className={`toast ${toast ? 'on' : ''}`} role="status">{toast}</div>
    </GiftContext.Provider>
  )
}
