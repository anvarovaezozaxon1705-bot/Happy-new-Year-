import { useEffect, useState } from 'react'
import { Btn, Top } from '../ui.jsx'
import { Seg } from '../games/common.jsx'
import { Tell } from '../net/client.jsx'
import { call, enable, forget, inBot, push, saving } from '../cloud.js'
import { sfx } from '../audio.js'

const TABS = [['wins', 'Победы'], ['earned', 'Ташкент'], ['snow', 'Снежки']]
const ABOUT = { wins: 'Победы над компьютером и друзьями по сети, во всех играх.', earned: 'Сколько сумов заработано в городе за всё время.', snow: 'Сколько раз снежок попал в снеговика.' }
const show = (k, n) => n.toLocaleString('ru-RU') + (k === 'earned' ? ' сум' : ''), BOT = 'https://t.me/With_friendS_games_bot?start='
const Outside = ({ to, text }) => <section className="panel netpanel"><h2>Рекорды живут в Telegram</h2><p>{text}</p><a className="btn" href={BOT + to} target="_blank" rel="noopener">Открыть в боте</a></section>

export default function Board({ go }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [tab, setTab] = useState('wins'), [ask, setAsk] = useState(''), [on, setOn] = useState(saving())
  const load = async () => { setErr(''); try { await push(); setD(await call('board')) } catch (e) { setErr(e.message) } }
  useEffect(() => { if (inBot() && on) load() }, [on])
  const act = async f => { setErr(''); try { await f() } catch (e) { setErr(e.message) } setAsk('') }
  if (!inBot()) return <main className="page"><Top title="Рекорды" go={go} /><Outside to="records" text="Там бот знает тебя по имени, хранит прогресс и показывает, кто из друзей впереди." /></main>
  const rows = d ? [...d.rows].sort((a, b) => b[tab] - a[tab] || a.name.localeCompare(b.name)) : [], place = r => rows.filter(x => x[tab] > r[tab]).length
  return (
    <main className="page tops">
      <Top title="Рекорды" sub="Кто впереди среди друзей" go={go} />
      {err && <p role="alert">{err} <Btn kind="link" onClick={load}>Ещё раз</Btn></p>}
      {!on ? <section className="panel netpanel"><h2>Сохранение выключено</h2><p>Прогресс лежит только на этом телефоне. Включи сохранение, чтобы попасть в таблицу.</p><Btn onClick={() => act(async () => { await enable(); setOn(true) })}>Включить</Btn></section> : !d ? !err && <div className="wait">Считаю очки…</div> : <>
        <Seg label="Таблица" value={tab} set={setTab} items={TABS} />
        <p className="about">{ABOUT[tab]}</p>
        <ol>{rows.map((r, i) => <li key={i} className={r.me ? 'me' : ''}><i>{r[tab] ? ['🥇', '🥈', '🥉'][place(r)] || place(r) + 1 : '–'}</i><span>{r.name}{r.me && ' (ты)'}</span><b>{show(tab, r[tab])}</b></li>)}</ol>
        <section className="panel netpanel"><h2>{rows.length < 2 ? 'Пока тут только ты' : 'Позови ещё друзей'}</h2><p>Отправь одну ссылку всем. Кто согласится, увидит общую таблицу, и все в ней увидят друг друга.</p><Tell kind="" start={`pal-${d.code}`} text="Давай сравним рекорды в With friendS! Кто круче? 🏆">Позвать в Telegram</Tell></section>
        <details><summary>Мои данные</summary><p>Прогресс сохраняется сам и откроется на любом телефоне с твоим Telegram. На сервере лежат твоё имя из Telegram, прогресс игр, имена игроков и ключи твоих открыток. Друзья в таблице видят только имя и очки.</p>
          {ask ? <div className="row"><span>{ask === 'leave' ? 'Уйти из всех таблиц? Твоё приглашение перестанет работать.' : 'Удалить всё с сервера? Прогресс останется только на этом телефоне.'}</span><Btn kind="small" onClick={() => act(ask === 'leave' ? async () => { await call('leave'); await load() } : async () => { await forget(); setD(null); setOn(false) })}>Да</Btn><Btn kind="small ghost" sound="back" onClick={() => setAsk('')}>Нет</Btn></div>
            : <div className="row"><Btn kind="small ghost" onClick={() => setAsk('leave')}>Уйти из таблиц</Btn><Btn kind="small ghost" onClick={() => setAsk('forget')}>Удалить с сервера</Btn></div>}</details></>}
    </main>
  )
}
// Приглашение в таблицу: сначала спрашиваем, потом показываем
export function Pal({ go, id }) {
  const [p, setP] = useState(null), [err, setErr] = useState(''), [busy, setBusy] = useState(false)
  useEffect(() => { if (inBot()) call('peek', { code: id }).then(r => (r.mine || r.joined ? go('records') : setP(r)), e => setErr(e.message)) }, [id])
  const yes = async () => { setBusy(true); try { if (!saving()) await enable(); await push(); await call('join', { code: id }); sfx('king'); go('records') } catch (e) { setErr(e.message); setBusy(false) } }
  return <main className="page"><Top title="Рекорды" go={go} />{!inBot() ? <Outside to={`pal-${id}`} text="Друг зовёт тебя в таблицу рекордов. Она открывается в боте." /> : err ? <section className="panel netpanel"><h2>{err}</h2><Btn onClick={() => go('records')}>Моя таблица</Btn></section> : !p ? <div className="wait">Открываю приглашение…</div>
    : <section className="panel netpanel"><h2>{p.name} зовёт сравнить рекорды 🏆</h2><p>Все в этой таблице увидят твоё имя из Telegram и очки, а ты увидишь их.</p><div className="row"><Btn disabled={busy} onClick={yes}>Вступить</Btn><Btn kind="ghost" sound="back" onClick={() => go('')}>Не сейчас</Btn></div></section>}</main>
}
