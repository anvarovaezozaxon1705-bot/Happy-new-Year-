import { useState } from 'react'
import { Icon, Skyline, Top } from '../ui.jsx'
import { AWARDS } from '../content.js'
import { setState, useStore } from '../store.js'
import { sfx } from '../audio.js'
import { useGift } from '../gift.js'

export default function Awards({ go }) {
  const { awards } = useStore(), gift = useGift(), [fresh, setFresh] = useState(false)
  const open = i => {
    if (awards.includes(i)) return
    const next = [...awards, i]
    setState({ awards: next }); sfx(next.length === AWARDS.length ? 'win' : 'secret')
    if (next.length === AWARDS.length) setFresh(true)
  }
  const all = awards.length === AWARDS.length
  return (
    <main className="page awards">
      <Skyline city={false} fire={fresh} />
      <Top title="Timur Awards 2026" sub={all ? 'Все награды вручены. Интрига была до последнего' : `Вскрыто конвертов: ${awards.length} из ${AWARDS.length}`} go={go} />
      <div className="prizes">
        {AWARDS.map((a, i) => {
          const on = awards.includes(i)
          return (
            <button type="button" key={a.t} className={`prize ${on ? 'on' : ''}`} onClick={() => open(i)} aria-label={on ? `${a.t}. Победитель: Тимур. ${a.d}` : `Номинация: ${a.t}. Объявить победителя`}>
              <span className="flip">
                <span className="front"><Icon n={a.icon} size={56} /><b>{a.t}</b><em>Объявить победителя</em></span>
                <span className="rear">{gift.timur ? <img src={gift.timur} alt="" /> : <Icon n="awards" size={54} />}<small>{a.t}</small><b>ТИМУР</b><em>{a.d}</em></span>
              </span>
            </button>
          )
        })}
      </div>
      {all && <p className="speech">Лауреат просил передать, что подготовил короткую речь. На сорок минут.</p>}
    </main>
  )
}
