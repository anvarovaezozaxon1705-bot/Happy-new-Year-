import './old.js'
import { createRoot } from 'react-dom/client'
import '@fontsource/russo-one'
import '@fontsource-variable/exo-2'
import './style.css'
import App from './App.jsx'

// Внутри Telegram адрес приходит со служебным хвостом. Забираем его и открываем нужную игру (?go=world).
const inTelegram = location.hash.includes('tgWebApp')
const target = new URLSearchParams(location.search).get('go')
if (inTelegram) {
  const s = document.createElement('script')
  s.src = 'https://telegram.org/js/telegram-web-app.js'
  s.onload = () => {
    const t = window.Telegram.WebApp
    t.ready(); t.expand()
    // Иначе движение джойстика вниз закрывает игру
    if (t.isVersionAtLeast('7.7')) t.disableVerticalSwipes()
    if (t.isVersionAtLeast('6.1')) { t.setHeaderColor('#05060f'); t.setBackgroundColor('#05060f') }
    openGame()
  }
  s.onerror = openGame
  document.head.append(s)
} else if (target) openGame()
function openGame() { history.replaceState(null, '', location.pathname + (target ? `#${target}` : '')); dispatchEvent(new Event('hashchange')) }

createRoot(document.getElementById('root')).render(<App />)
