import { useEffect, useRef, useState } from 'react'
import { Btn, Icon, Skyline, SoundControl } from '../ui.jsx'
import { progress, resetProgress, sections, setState, useStore } from '../store.js'
import { sfx } from '../audio.js'

let booted = false
const LINES = ['Строю Ташкент…', 'Тасую карты…', 'Настраиваю юмор… 100%', 'Зову друзей… уже здесь']
const CARDS = [
  ['newyear', 'Новый год 2027', 'Праздник: снеговик, ёлка, снежная битва и предсказания'],
  ['world', 'Ташкент', 'Гуляй по настоящему городу в 3D, теперь и вместе с друзьями'],
  ['online', 'Играть по сети', 'Каждый со своего телефона: отправь другу ссылку'],
  ['cards', 'Поздравления', 'Открытка с голосом, видео и игрой внутри'],
  ['records', 'Рекорды', 'Кто из друзей впереди'],
  ['durak', 'Дурак', 'Карты: подкидной, до 6 игроков'],
  ['uno', 'Уно', 'Цвета, «+4» и крик «Уно!»'],
  ['monopoly', 'Монополия', 'Скупи весь Ташкент: Чорсу, Бродвей, Tashkent City'],
  ['mafia', 'Мафия', 'Компания от 5 человек, один телефон'],
  ['ships', 'Морской бой', 'Против компьютера или друга'],
  ['tictac', 'Крестики-нолики', 'Быстрая партия на минуту'],
  ['checkers', 'Шашки', 'Русские: против компьютера или друга'],
  ['predictions', 'Прогнозы на 2027', 'Точность не гарантируем'],
]

function Boot({ done }) {
  const [v, setV] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setV(x => Math.min(100, x + 2 + Math.random() * 4)), 80)
    return () => clearInterval(t)
  }, [])
  useEffect(() => { if (v >= 100) { const t = setTimeout(done, 450); return () => clearTimeout(t) } }, [v])
  return (
    <main className="boot">
      <h1 className="glitch" data-t="With friendS">With friendS</h1>
      <div className="log" aria-live="polite">{LINES.slice(0, 1 + Math.floor(v / 27)).map(l => <p key={l}>{l}</p>)}</div>
      <div className="bar" role="progressbar" aria-label="Загрузка" aria-valuenow={Math.round(v)}><i style={{ width: `${v}%` }} /></div>
    </main>
  )
}

export default function Home({ go }) {
  const s = useStore(), [boot, setBoot] = useState(!booted && !s.started), [ask, setAsk] = useState(false), taps = useRef(0)
  if (boot) return <Boot done={() => { booted = true; setBoot(false) }} />
  const done = sections(s), total = progress(s)
  const egg = () => { if (++taps.current % 7 === 0) dispatchEvent(new Event('friends-egg')) }
  if (!s.started) return (
    <main className="home welcome">
      <Skyline />
      <div className="hero">
        <h1 onClick={egg}>With friendS</h1>
        <p>Игры для своих. Ташкент уже загружен</p>
        <Btn kind="big" sound="king" onClick={() => setState({ started: true })}>Начать</Btn>
        <small>Со звуком интереснее. Выключить его можно в любой момент.</small>
      </div>
    </main>
  )
  return (
    <main className="home">
      <Skyline fire={total === 100} />
      <div className="corner"><SoundControl /></div>
      <div className="hero">
        <div>
          <h1 onClick={egg}>With friendS</h1>
          <p>{total === 100 ? 'Пройдено полностью. С Новым 2027 годом!' : 'Игры для своих'}</p>
          <div className="total"><div className="bar" role="progressbar" aria-label="Прогресс прохождения" aria-valuenow={total}><i style={{ width: `${total}%` }} /></div><b>{total}%</b></div>
        </div>
      </div>
      <nav className="cards" aria-label="Главное меню">
        {CARDS.map(([id, t, d]) => (
          <button type="button" key={id} className={`card ${id}`} onClick={() => { sfx('click'); go(id) }}>
            <Icon n={id} size={id === 'world' ? 76 : 44} />
            <span><b>{t}</b><em>{d}</em></span>
            {id in done && <i className="meter" style={{ '--v': done[id] }}>{done[id] === 1 && <Icon n="check" size={16} />}</i>}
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
