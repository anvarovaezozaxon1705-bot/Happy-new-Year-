import { useEffect, useMemo, useRef, useState } from 'react'
import '@fontsource/marck-script'
import '@fontsource-variable/lora'
import { Btn, Icon, Top } from '../ui.jsx'
import { Seg } from '../games/common.jsx'
import { LOOKS, THEMES } from '../cards/themes.js'
import { PLAY, playOf } from '../cards/play.js'
import { falling, paint } from '../cards/art.js'
import { api, link, myName, NET, OffSite, share, telegram } from '../net/client.jsx'
import { hush, sfx, unlock } from '../audio.js'
import { getState, setState } from '../store.js'

const MAX = 16 << 20, clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src })

function Voice({ src }) {
  const a = useRef(), [on, setOn] = useState(false), [t, setT] = useState(0), [len, setLen] = useState(0), bars = useMemo(() => Array.from({ length: 28 }, (_, i) => 24 + Math.abs(Math.sin(i * 1.9) * 50 + Math.sin(i * .7) * 26)), [])
  useEffect(() => { hush(on); return () => hush(false) }, [on])
  return <div className="voice"><audio ref={a} src={src} preload="metadata" onLoadedMetadata={e => { const d = e.target.duration; if (d === Infinity) { e.target.currentTime = 1e6 } else setLen(d || 0) }} onDurationChange={e => { const d = e.target.duration; if (Number.isFinite(d) && d) { setLen(d); if (!on && e.target.currentTime > 0) e.target.currentTime = 0 } }} onTimeUpdate={e => on && setT(e.target.currentTime)} onPlay={() => setOn(true)} onPause={() => setOn(false)} onEnded={() => { setOn(false); setT(0) }} />
    <button type="button" aria-label={on ? 'Пауза' : 'Слушать'} onClick={() => (on ? a.current.pause() : a.current.play().catch(() => {}))}><Icon n={on ? 'pause' : 'play'} size={26} /></button>
    <span className="bars" aria-hidden="true">{bars.map((h, i) => <i key={i} className={len && t / len > i / bars.length ? 'on' : ''} style={{ height: `${h}%` }} />)}</span><b>{clock(on || t ? t : len)}</b></div>
}
// Сама открытка: одинаковая в редакторе и у получателя
export function Greeting({ d, media, back, still, play }) {
  const box = useRef(), bg = useRef(), air = useRef(), T = THEMES[d.theme] || THEMES.hello, game = playOf(d), pill = game && <><span aria-hidden="true">🎁</span><span><b>Нажми и играй</b><small>{PLAY[game][0]}</small></span></>
  useEffect(() => { let dead = false, photo = null; const draw = () => { const r = box.current; if (!dead && r?.clientWidth) paint(bg.current, d.theme, d.look, r.clientWidth, r.clientHeight, photo) }; const ro = new ResizeObserver(draw); ro.observe(box.current); if (back) load(back).then(i => { photo = i; draw() }).catch(() => {}); return () => { dead = true; ro.disconnect() } }, [d.theme, d.look, back])
  useEffect(() => { if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; return falling(air.current, d.theme, d.look) }, [d.theme, d.look])
  const vid = media?.type.startsWith('video')
  return (
    <div className={`greet look${back ? 9 : d.look} ${game ? 'gift' : ''}`} ref={box} style={{ '--ink': T.ink, '--glow': T.dark[2], '--tape': T.paper[1] }}>
      <canvas ref={bg} aria-hidden="true" /><canvas ref={air} aria-hidden="true" />
      <article className={vid ? 'vid' : ''}><div className="in">
        <h2>{T.title}</h2>{d.to && <p className="to">{d.to}</p>}
        {vid && <video src={media.src} controls playsInline preload="metadata" onPlay={() => hush(true)} onPause={() => hush(false)} />}
        {media && !vid && <Voice src={media.src} />}
        {d.text && <p className="words">{d.text}</p>}{d.from && <p className="from">{d.from}</p>}
      </div></article>
      {game && (play ? <button type="button" className="playpill" onClick={() => { unlock(); sfx('king'); play(PLAY[game][1]) }}>{pill}</button> : still !== false && <div className="playpill">{pill}</div>)}
    </div>
  )
}

const VOICE = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'], VIDEO = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm']
function Recorder({ kind, done, close }) {
  const [state, setState_] = useState('wait'), [err, setErr] = useState(''), [t, setT] = useState(0), v = useRef(), st = useRef(), rec = useRef(), max = kind === 'video' ? 60 : 180
  useEffect(() => {
    let dead = false; hush(true)
    const start = async () => { try { if (!navigator.mediaDevices || !window.MediaRecorder) throw 0; const s = await navigator.mediaDevices.getUserMedia({ audio: true, video: kind === 'video' && { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } } }); if (dead) return s.getTracks().forEach(x => x.stop()); st.current = s; if (v.current) v.current.srcObject = s; setState_('ready') } catch (e) { setErr(e?.name === 'NotAllowedError' ? 'Нет доступа. Разреши микрофон и камеру в настройках браузера или загрузи готовый файл.' : 'Здесь запись не работает. Запиши на телефон и загрузи файл.') } }; start()
    return () => { dead = true; hush(false); if (rec.current?.state === 'recording') { rec.current.onstop = null; rec.current.stop() } st.current?.getTracks().forEach(x => x.stop()) }
  }, [])
  useEffect(() => { if (state !== 'rec') return; const t0 = Date.now(), k = setInterval(() => { const s = (Date.now() - t0) / 1000; setT(s); if (s >= max) stop() }, 200); return () => clearInterval(k) }, [state])
  const begin = () => { const type = (kind === 'video' ? VIDEO : VOICE).find(x => MediaRecorder.isTypeSupported(x)), r = rec.current = new MediaRecorder(st.current, { ...(type && { mimeType: type }), audioBitsPerSecond: 64000, ...(kind === 'video' && { videoBitsPerSecond: 1300000 }) }), parts = []; r.ondataavailable = e => e.data.size && parts.push(e.data); r.onstop = () => done(new Blob(parts, { type: (r.mimeType || type || `${kind}/webm`).split(';')[0] })); r.start(1000); setT(0); setState_('rec') }
  const stop = () => { if (rec.current?.state === 'recording') rec.current.stop() }
  return <div className="veil"><div className="panel rec"><h2>{kind === 'video' ? 'Видео' : 'Голосовое'}</h2>{kind === 'video' && !err && <video ref={v} autoPlay muted playsInline />}{err ? <p role="alert">{err}</p> : <div className={`timer ${state === 'rec' ? 'live' : ''}`}>{clock(t)}<small> из {clock(max)}</small></div>}
    <div className="row">{state === 'ready' && <Btn kind="rec" onClick={begin}>Записать</Btn>}{state === 'rec' && <button type="button" className="btn rec" onClick={stop}>Готово</button>}<Btn kind="ghost" sound="back" onClick={close}>Закрыть</Btn></div></div></div>
}

export default function Cards({ go }) {
  const [d, setD] = useState({ theme: 'newyear', look: 1, to: '', from: myName(), text: '' }), [media, setMedia] = useState(null), [back, setBack] = useState(null), [rec, setRec] = useState(''), [err, setErr] = useState(''), [busy, setBusy] = useState(false), [made, setMade] = useState(null), [note, setNote] = useState(''), hint = useRef(0), sent = getState().cards
  const T = THEMES[d.theme], set = p => { setMade(null); setD(o => ({ ...o, ...p })) }
  const keep = (blob, put) => { setErr(''); setMade(null); put(o => { if (o) URL.revokeObjectURL(o.src); return blob ? { blob, type: blob.type.split(';')[0], src: URL.createObjectURL(blob) } : null }) }
  const file = e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; if (!/^(audio|video)\//.test(f.type)) return setErr('Нужен файл со звуком или видео'); if (f.size > MAX - (back?.blob.size || 0)) return setErr('Файл больше 16 МБ. Запиши короче'); keep(f, setMedia) }
  // Картинку уменьшаем прямо в телефоне: заодно пропадает место съёмки
  const picture = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; const u = URL.createObjectURL(f); try { const i = await load(u), k = Math.min(1, 1600 / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); c.toBlob(b => keep(b, setBack), 'image/jpeg', .85) } catch { setErr('Эту картинку открыть не получилось. Попробуй JPG или PNG') } finally { URL.revokeObjectURL(u) } }
  useEffect(() => { if (!note) return; const t = setTimeout(() => setNote(''), 2500); return () => clearTimeout(t) }, [note])
  const send = async () => {
    if (!d.text.trim() && !media) return setErr('Напиши пару слов или запиши голос'); setBusy(true); setErr('')
    try { const f = new FormData(); f.append('meta', JSON.stringify({ ...d, play: playOf(d) })); if (media) f.append('media', new Blob([media.blob], { type: media.type }), 'media'); if (back) f.append('back', back.blob, 'back.jpg'); const r = await api('card', { method: 'POST', body: f }); setMade(r); setState(s => ({ cards: [{ id: r.id, key: r.key, to: d.to, theme: d.theme }, ...s.cards].slice(0, 30) })); sfx('king') } catch (e) { setErr(e.message) } finally { setBusy(false) }
  }
  const remove = async c => { try { await api(`card/${c.id}?key=${c.key}`, { method: 'DELETE' }); setNote('Открытка удалена') } catch (e) { return setNote(e.message) } setState(s => ({ cards: s.cards.filter(x => x.id !== c.id) })); if (made?.id === c.id) setMade(null) }
  const url = made && link(`card-${made.id}`), say = `${d.from.trim() || 'Друг'}: ${T.title}${playOf(d) ? ' Открой конверт, внутри поздравление и игра 🎁' : ''}`
  return (
    <main className="page cardmaker">
      <Top title="Поздравления" sub="Текст, голос, видео и игра внутри" go={go} />
      <div className="maker">
        <div className="stage"><Greeting d={{ ...d, text: d.text || (media ? '' : T.texts[0]) }} media={media} back={back?.src} /></div>
        <div className="form">
          <h3>Праздник</h3><div className="chips">{Object.entries(THEMES).map(([k, x]) => <button type="button" key={k} aria-pressed={d.theme === k} onClick={() => { sfx('click'); set({ theme: k }) }}>{x.name}</button>)}</div>
          <h3>Фон</h3>{!back && <Seg label="Стиль фона" value={d.look} set={look => set({ look })} items={LOOKS.map((n, i) => [i, n])} />}
          <div className="row"><label className="btn small ghost">{back ? 'Другая картинка' : 'Своя картинка'}<input type="file" accept="image/*" onChange={picture} /></label>{back && <Btn kind="small ghost" onClick={() => keep(null, setBack)}>Вернуть наш фон</Btn>}</div>
          {!back && <p className="fine">Сохрани понравившийся фон из Pinterest в телефон и загрузи сюда.</p>}
          <div className="two"><label>Кому<input value={d.to} maxLength={40} onChange={e => set({ to: e.target.value })} placeholder="Имя" /></label><label>От кого<input value={d.from} maxLength={40} onChange={e => set({ from: e.target.value })} placeholder="Твоё имя" /></label></div>
          <label>Слова<textarea rows="4" maxLength={1200} value={d.text} onChange={e => set({ text: e.target.value })} placeholder={T.texts[0]} /></label>
          <Btn kind="small ghost" onClick={() => set({ text: T.texts[hint.current++ % T.texts.length] })}>Подсказать слова</Btn>
          <h3>Голос или видео</h3>
          {media ? <div className="row"><span>{media.type.startsWith('video') ? 'Видео' : 'Голосовое'} добавлено</span><Btn kind="small ghost" onClick={() => keep(null, setMedia)}>Убрать</Btn></div>
            : <div className="row"><Btn kind="small" onClick={() => setRec('audio')}>Записать голос</Btn><Btn kind="small" onClick={() => setRec('video')}>Записать видео</Btn><label className="btn small ghost">Загрузить файл<input type="file" accept="audio/*,video/*" onChange={file} /></label></div>}
          <h3>Игра внутри</h3><div className="chips">{[['', 'Без игры'], ...Object.entries(PLAY).map(([k, [n]]) => [k, n])].map(([k, n]) => <button type="button" key={k} aria-pressed={playOf(d) === k} onClick={() => { sfx('click'); set({ play: k }) }}>{n}</button>)}</div>
          <p className="fine">{playOf(d) ? 'Друг откроет конверт, прочитает поздравление, нажмёт кнопку и начнёт играть.' : 'В открытке будет только поздравление.'}</p>
          {err && <p role="alert">{err}</p>}
          {!NET ? <OffSite what="Отправить открытку можно" /> : made ? <div className="made"><h3>Открытка готова</h3><div className="row"><Btn onClick={() => share(url, say, setNote)}>Отправить ссылку</Btn><a className="btn ghost" href={telegram(url, say)} target="_blank" rel="noopener">В Telegram</a></div><Btn kind="link" onClick={() => go(`card-${made.id}`)}>Посмотреть, как увидит друг</Btn></div>
            : <Btn kind="big" sound="click" disabled={busy} onClick={send}>{busy ? 'Сохраняю…' : 'Получить ссылку'}</Btn>}
          <p className="fine">Открытку увидит каждый, у кого есть ссылка. Через 60 дней она сотрётся сама.</p>
          {sent.length > 0 && <details><summary>Мои открытки: {sent.length}</summary>{sent.map(c => <div className="row" key={c.id}><span>{THEMES[c.theme]?.name}{c.to && `, ${c.to}`}</span><Btn kind="link" onClick={() => share(link(`card-${c.id}`), 'Тебе открытка', setNote)}>Ссылка</Btn><Btn kind="link" sound="back" onClick={() => remove(c)}>Удалить</Btn></div>)}</details>}
        </div>
      </div>
      {rec && <Recorder kind={rec} close={() => setRec('')} done={b => { setRec(''); if (b.size > MAX - (back?.blob.size || 0)) setErr('Получилось больше 16 МБ. Запиши короче'); else if (b.size) keep(b, setMedia) }} />}
      <div className={`toast ${note ? 'on' : ''}`} role="status">{note}</div>
    </main>
  )
}

export function CardPage({ go, id }) {
  const [d, setD] = useState(null), [err, setErr] = useState(''), [open, setOpen] = useState(false)
  useEffect(() => { if (NET) api(`card/${id}`).then(setD, e => setErr(e.message)) }, [id])
  if (!NET || err) return <main className="page"><Top title="Открытка" go={go} /><section className="panel netpanel">{err ? <><h2>{err}</h2><Btn onClick={() => go('cards')}>Сделать свою</Btn></> : <OffSite what="Открытки открываются" />}</section></main>
  if (!d) return <div className="wait">Несу открытку…</div>
  const f = k => d.files[k] && { type: d.files[k].type, src: `/api/card/${id}/${k}` }
  return <main className="cardpage"><Greeting d={d} media={open ? f('media') : null} back={f('back')?.src} still={false} play={open && go} />{!open ? <button type="button" className="envelope" onClick={() => { unlock(); sfx('secret'); setOpen(true) }}><span><i /><u>♥</u></span><b>{d.to ? `${d.to}, тебе открытка` : 'Тебе открытка'}</b><em>Нажми, чтобы открыть</em></button> : <div className="after"><Btn kind="small" onClick={() => go('cards')}>Сделать свою</Btn><Btn kind="small ghost" sound="back" onClick={() => go('')}>Игры</Btn></div>}</main>
}
