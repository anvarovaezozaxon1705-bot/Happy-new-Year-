import { useEffect, useRef, useState } from 'react'
import { Btn } from '../ui.jsx'
import { getState, setState } from '../store.js'
import { sfx } from '../audio.js'

export const SITE = 'https://with-friends-games.faccoli-alexey.workers.dev'
// Комнаты и открытки живут на сервере. На странице без сервера вместо кнопок даём ссылку на сайт.
export const NET = import.meta.env.DEV || location.hostname.endsWith('.workers.dev') || location.hostname === 'localhost'
export const link = hash => `${NET ? location.origin : SITE}/#${hash}`

export const cardLink = id => `${NET ? location.origin : SITE}/c/${id}`

export async function api(path, opt = {}) {
  let r; try { r = await fetch(`/api/${path}`, opt) } catch { throw new Error('Нет связи. Проверь интернет') }
  const d = await r.json().catch(() => null)
  if (!r.ok || !d) throw new Error(d?.error || 'Сервер не ответил, попробуй ещё раз')
  return d
}
function token() {
  const make = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
  try { return localStorage['with-friends/token'] ||= make() } catch { return (token.mem ||= make()) }
}

export async function share(url, text, say) {
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { return await navigator.share({ url, text }) } catch (e) { if (e.name === 'AbortError') return } }
  try { await navigator.clipboard.writeText(url); say('Ссылка скопирована') } catch { prompt('Скопируй ссылку', url) }
}
// Приглашение через бота: друг нажимает «Старт» и попадает сразу в комнату или к открытке
export function Tell({ start, text, children = 'В Telegram', kind = 'ghost' }) {
  const url = telegram(`https://t.me/With_friendS_games_bot?start=${start}`, text), app = window.Telegram?.WebApp
  return <a className={`btn ${kind}`} href={url} target="_blank" rel="noopener" onClick={e => { sfx('click'); if (app?.initData && app.openTelegramLink) { e.preventDefault(); app.openTelegramLink(url) } }}>{children}</a>
}
export const telegram = (url, text) => `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`

export function OffSite({ what = 'Игра по сети работает' }) { return <><p>{what} на сайте With friendS.</p><a className="btn" href={SITE} target="_blank" rel="noopener">Открыть сайт</a></> }
export function NetPanel({ game, go, title = 'По сети', text = 'Каждый со своего телефона, хоть из разных городов. Создай комнату и отправь ссылку.' }) {
  const [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const make = async () => { setBusy(true); setErr(''); try { go(`room-${(await api('room', { method: 'POST', body: JSON.stringify({ game }) })).code}`) } catch (e) { setErr(e.message); setBusy(false) } }
  return <section className="panel netpanel"><h2>{title}</h2>{NET ? <><p>{text}</p><Btn disabled={busy} onClick={make}>{busy ? 'Создаю…' : 'Создать комнату'}</Btn>{err && <p role="alert">{err}</p>}</> : <OffSite />}</section>
}

// Связь с комнатой. Обрыв чинится сам: место за столом помнит ключ этого телефона.
export function useRoom(code, name) {
  const [room, setRoom] = useState(null), [err, setErr] = useState(null), [live, setLive] = useState(false), [note, setNote] = useState(null), subs = useRef(new Set()), ws = useRef(), off = useRef(0)
  const api_ = useRef({
    send: m => { if (ws.current?.readyState === 1) ws.current.send(JSON.stringify(m)) }, on: f => { subs.current.add(f); return () => subs.current.delete(f) }, now: () => Date.now() + off.current,
  }).current
  useEffect(() => {
    if (!name) return
    let dead = false, timer, tries = 0
    const open = async () => {
      clearTimeout(timer); if (dead || ws.current?.readyState <= 1) return
      if (!tries) { try { await api(`room/${code}`) } catch (e) { if (dead) return; if (!/Нет связи/.test(e.message)) return setErr(e.message) } if (dead || ws.current?.readyState <= 1) return }
      const s = ws.current = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/room/${code}/ws?token=${token()}&name=${encodeURIComponent(name)}`)
      s.onopen = () => { tries = 1; setLive(true) }
      s.onmessage = e => {
        const m = JSON.parse(e.data)
        if (m.t === 'room') { off.current = m.now - Date.now(); api_.room = m; setRoom(m) }
        else if (m.t === 'err') { if (m.fatal) { dead = true; setErr(m.text) } else { sfx('bump'); setNote({ text: m.text }) } }
        else if (m.t === 'say') { sfx('talk'); setNote({ text: `${m.name}: ${SAY[m.k]}` }) } else if (m.t === 'news') { sfx('talk'); setNote({ text: m.text }) }
        subs.current.forEach(f => f(m))
      }
      s.onclose = e => { if (ws.current !== s) return; setLive(false); if (dead) return; if (e.code === 4001) { dead = true; return setErr('Эта комната открыта в другой вкладке') } timer = setTimeout(open, Math.min(8000, 500 * 2 ** tries++)) }
    }
    const wake = () => { if (!document.hidden && !(ws.current?.readyState <= 1)) open() }
    document.addEventListener('visibilitychange', wake); addEventListener('online', wake); open()
    return () => { dead = true; clearTimeout(timer); document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); const s = ws.current; ws.current = null; s?.close() }
  }, [code, name])
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(null), 3200); return () => clearTimeout(t) }, [note])
  return { room, err, live, note: note?.text, say: text => setNote({ text }), link: api_ }
}
export const SAY = ['👋 Привет!', '😂', '🔥 Огонь!', '😱', '🤝 Договорились', '⏳ Ходи уже!', '😭', '👏 Красиво']
export const myName = () => getState().me || ''
export const setMyName = me => setState({ me })
