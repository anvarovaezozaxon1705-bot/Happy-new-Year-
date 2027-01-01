import { Suspense, lazy, useEffect, useState } from 'react'
import { getState, setState } from './store.js'
import { sfx, unlock } from './audio.js'
import Home from './screens/Home.jsx'
import World from './screens/World.jsx'
import Checkers from './screens/Checkers.jsx'
import Durak from './screens/Durak.jsx'
import Uno from './screens/Uno.jsx'
import Monopoly from './screens/Monopoly.jsx'
import Mafia from './screens/Mafia.jsx'
import Tictac from './screens/Tictac.jsx'
import Ships from './screens/Ships.jsx'
import Predictions from './screens/Predictions.jsx'
import Online, { Room } from './screens/Online.jsx'
import Board, { Pal } from './screens/Board.jsx'
import Cards, { CardPage } from './screens/Cards.jsx'

// Праздник загружается отдельно и не утяжеляет остальные игры
const NewYear = lazy(() => import('./screens/NewYear.jsx'))
const SCREENS = { online: Online, cards: Cards, records: Board, world: World, durak: Durak, uno: Uno, monopoly: Monopoly, mafia: Mafia, tictac: Tictac, ships: Ships, checkers: Checkers, predictions: Predictions }
// Если к ссылке прилип текст сообщения, отрезаем его
const current = () => location.hash.slice(1).split(/[^\w-]/)[0]

export default function App() {
  const [route, setRoute] = useState(current)
  const [toast, setToast] = useState('')

  useEffect(() => {
    const nav = () => { setRoute(current()); scrollTo(0, 0) }
    addEventListener('hashchange', nav)
    // Звук разрешаем только после первого действия человека.
    const wake = () => unlock()
    addEventListener('pointerup', wake); addEventListener('keydown', wake)
    let typed = ''
    const egg = e => {
      if (e.target.closest?.('input,textarea') || e.key.length > 1) return
      typed = (typed + e.key.toLowerCase()).slice(-6)
      if (typed === 'friend' || typed === 'друзья') hack()
    }
    addEventListener('keydown', egg)
    addEventListener('friends-egg', hack)
    return () => {
      removeEventListener('hashchange', nav); removeEventListener('pointerup', wake); removeEventListener('keydown', wake)
      removeEventListener('keydown', egg); removeEventListener('friends-egg', hack)
    }
  }, [])
  function hack() {
    const on = !getState().hacker
    setState({ hacker: on }); sfx('secret')
    document.documentElement.classList.toggle('hacker', on)
    setToast(on ? 'Пасхалка найдена: зелёный режим друзей' : 'Зелёный режим выключен')
  }
  useEffect(() => { document.documentElement.classList.toggle('hacker', getState().hacker) }, [])
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(''), 3500); return () => clearTimeout(t) }, [toast])

  const go = r => { if (r === current()) return; location.hash = r; if (!r) history.replaceState(null, '', location.pathname + location.search) }
  const room = /^room-([A-Z2-9]{5})$/i.exec(route), pal = /^pal-([A-Z2-9]{10})/i.exec(route), card = /^card-([A-Z2-9]{20})/i.exec(route)
  const party = /^newyear(?:-(\w+))?$/.exec(route)
  const Screen = room ? Room : card ? CardPage : pal ? Pal : Object.hasOwn(SCREENS, route) ? SCREENS[route] : Home
  // Пока Telegram отдаёт сохранение, игру не открываем
  if (route.startsWith('tgWebApp')) return <main className="wait">Загружаю твой прогресс…</main>
  return (
    <>
      {party ? <Suspense fallback={<main className="wait">Зажигаем гирлянды…</main>}><NewYear go={go} view={party[1]} /></Suspense>
        : <Screen key={route} go={go} code={room?.[1].toUpperCase()} id={(card || pal)?.[1].toUpperCase()} />}
      <div className={`toast ${toast ? 'on' : ''}`} role="status">{toast}</div>
    </>
  )
}
