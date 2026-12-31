import { useEffect, useRef, useState } from 'react'
import { Btn } from '../ui.jsx'
import { clearDraft, EMPTY, loadImage, MAX_PHOTOS, normalize, publishedGift, readDraft, saveDraft } from '../gift.js'
import { duckMusic } from '../audio.js'
import { toMp3 } from '../record.js'

async function shrink(file, max) {
  const url = URL.createObjectURL(file)
  try {
    const i = await loadImage(url), k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas')
    c.width = Math.round(i.width * k); c.height = Math.round(i.height * k)
    c.getContext('2d').drawImage(i, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', .84)
  } finally { URL.revokeObjectURL(url) }
}

function Crop({ src, done, cancel }) {
  const cv = useRef(), img = useRef(), drag = useRef(), [v, setV] = useState({ z: 1, x: .5, y: .35 })
  const S = 480
  const draw = () => {
    const i = img.current; if (!i) return
    const side = Math.min(i.width, i.height) / v.z, g = cv.current.getContext('2d')
    g.drawImage(i, (i.width - side) * v.x, (i.height - side) * v.y, side, side, 0, 0, S, S)
  }
  useEffect(() => { loadImage(src).then(i => { img.current = i; draw() }) }, [src])
  useEffect(draw, [v])
  const move = e => {
    if (!drag.current) return
    const i = img.current, side = Math.min(i.width, i.height) / v.z, k = side / cv.current.clientWidth, cl = n => Math.max(0, Math.min(1, n))
    const dx = (e.clientX - drag.current[0]) * k, dy = (e.clientY - drag.current[1]) * k
    drag.current = [e.clientX, e.clientY]
    setV(o => ({ ...o, x: i.width > side ? cl(o.x - dx / (i.width - side)) : .5, y: i.height > side ? cl(o.y - dy / (i.height - side)) : .5 }))
  }
  return (
    <div className="veil"><div className="panel crop">
      <h2>Лицо в кружок</h2><p>Двигай фото пальцем или мышкой, приближай ползунком.</p>
      <canvas ref={cv} width={S} height={S} onPointerDown={e => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = [e.clientX, e.clientY] }} onPointerMove={move} onPointerUp={() => { drag.current = null }} onPointerCancel={() => { drag.current = null }} />
      <label>Масштаб<input type="range" min="1" max="5" step="0.05" value={v.z} onChange={e => setV({ ...v, z: +e.target.value })} /></label>
      <div className="row"><Btn onClick={() => done(cv.current.toDataURL('image/jpeg', .88))}>Готово</Btn><Btn kind="ghost" sound="back" onClick={cancel}>Отмена</Btn></div>
    </div></div>
  )
}

export default function Studio({ go, reload }) {
  const [g, setG] = useState(null), [crop, setCrop] = useState(null), [note, setNote] = useState(''), [rec, setRec] = useState(null), [busy, setBusy] = useState(false), [ask, setAsk] = useState(false)
  const recorder = useRef(), touched = useRef(false)
  useEffect(() => { (async () => setG(normalize((await readDraft()) || (await publishedGift()) || EMPTY)))(); return () => { try { recorder.current?.stop() } catch { /* уже остановлен */ } duckMusic(false) } }, [])
  useEffect(() => {
    if (!g || !touched.current) return
    const t = setTimeout(() => saveDraft(g).then(() => setNote('Черновик сохранён на этом устройстве')).catch(() => setNote('Браузер не дал сохранить черновик. Скачай файл, чтобы ничего не потерять')), 400)
    return () => clearTimeout(t)
  }, [g])
  useEffect(() => { if (!rec) return; const t = setInterval(() => setRec(r => r && { ...r, s: Math.floor((Date.now() - r.t) / 1000) }), 300); return () => clearInterval(t) }, [!!rec])
  if (!g) return <div className="wait">LOADING…</div>
  const set = p => { touched.current = true; setG(o => ({ ...o, ...(typeof p === 'function' ? p(o) : p) })) }
  const pick = fn => async e => {
    const files = [...e.target.files]; e.target.value = ''
    if (!files.length) return
    setBusy(true)
    try { await fn(files) } catch { setNote('Не получилось прочитать файл. Попробуй JPG или PNG, а для голоса MP3 или M4A') }
    setBusy(false)
  }
  const record = async () => {
    if (rec) return recorder.current.stop()
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      const r = new MediaRecorder(stream), parts = []
      recorder.current = r
      r.ondataavailable = e => parts.push(e.data)
      r.onstop = async () => {
        stream.getTracks().forEach(t => t.stop()); setRec(null); setBusy(true)
        try { set({ voice: (await toMp3(new Blob(parts, { type: r.mimeType }))).url }) } catch { setNote('Запись не сохранилась. Попробуй ещё раз или загрузи файл из диктофона') }
        setBusy(false); duckMusic(false)
      }
      duckMusic(true); r.start(); setRec({ t: Date.now(), s: 0 })
    } catch { setNote('Нет доступа к микрофону. Разреши его в браузере или загрузи файл из диктофона') }
  }
  const save = () => {
    const a = document.createElement('a'), url = URL.createObjectURL(new Blob([JSON.stringify(g)], { type: 'application/json' }))
    a.href = url; a.download = 'gift.json'; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 5000)
    setNote('Файл gift.json скачан')
  }
  const file = (label, accept, fn, multiple) => <label className={`btn small ${busy ? 'off' : ''}`}>{label}<input type="file" accept={accept} multiple={multiple} disabled={busy} onChange={pick(fn)} /></label>
  return (
    <main className="page studio">
      <header><h1>Студия подарка</h1><p>Эту страницу Тимур не увидит в меню. Всё, что ты добавляешь, остаётся только на твоём устройстве, пока ты не отправишь файл.</p></header>
      <section className="panel">
        <h2>Фото Тимура</h2><p>Станет лицом героя в городе, на дамках и на наградах.</p>
        <div className="row">{g.timur && <img className="face" src={g.timur} alt="Тимур" />}
          {file(g.timur ? 'Заменить фото' : 'Выбрать фото', 'image/*', async ([f]) => setCrop(await shrink(f, 1600)))}
          {g.timur && <Btn kind="small ghost" sound="back" onClick={() => set({ timur: '' })}>Убрать</Btn>}</div>
      </section>
      <section className="panel">
        <h2>Наши фото, до {MAX_PHOTOS}</h2><p>Попадут на экраны на крышах, на загрузку города и в спрятанные воспоминания. Подпись видна под фото, когда его находят.</p>
        <div className="shots">{g.photos.map((p, i) => (
          <div key={i}><img src={p.src} alt={`Фото ${i + 1}`} />
            <input value={p.caption} maxLength={120} placeholder="Подпись к фото" aria-label={`Подпись к фото ${i + 1}`} onChange={e => set(o => ({ photos: o.photos.map((x, j) => (j === i ? { ...x, caption: e.target.value } : x)) }))} />
            <Btn kind="link" sound="back" onClick={() => set(o => ({ photos: o.photos.filter((_, j) => j !== i) }))}>Убрать фото {i + 1}</Btn></div>))}</div>
        {g.photos.length < MAX_PHOTOS && file('Добавить фото', 'image/*', async fs => { for (const f of fs.slice(0, MAX_PHOTOS - g.photos.length)) { const src = await shrink(f, 1100); set(o => ({ photos: [...o.photos, { src, caption: '' }].slice(0, MAX_PHOTOS) })) } }, true)}
      </section>
      <section className="panel">
        <h2>Письмо</h2>
        <textarea rows="12" value={g.letter} aria-label="Текст письма" placeholder="Пиши как есть. Пустая строка начинает новый абзац." onChange={e => set({ letter: e.target.value })} />
        <label className="field">Подпись<input value={g.sign} maxLength={80} placeholder="Например, твоё имя" onChange={e => set({ sign: e.target.value })} /></label>
      </section>
      <section className="panel">
        <h2>Твой голос</h2><p>Прочитай письмо вслух. Запись включится, когда Тимур откроет конверт, а музыка станет тише.</p>
        <div className="row"><Btn kind={`small ${rec ? 'rec' : ''}`} disabled={busy} onClick={record}>{rec ? `Остановить · ${Math.floor(rec.s / 60)}:${String(rec.s % 60).padStart(2, '0')}` : g.voice ? 'Записать заново' : 'Записать голос'}</Btn>
          {!rec && file('Загрузить аудио', 'audio/*,.m4a,.mp3,.ogg,.wav', async ([f]) => set({ voice: (await toMp3(f)).url }))}</div>
        {busy && <p>Обрабатываю…</p>}
        {g.voice && !rec && <><audio controls src={g.voice} /><Btn kind="link" sound="back" onClick={() => set({ voice: '' })}>Удалить запись</Btn></>}
      </section>
      <section className="panel finish">
        <h2>Готово?</h2><p>Сначала посмотри подарок с этого устройства. Потом скачай файл gift.json и пришли его Claude: он вставит его на сайт для Тимура.</p>
        <div className="row"><Btn onClick={async () => { if (touched.current) await saveDraft(g).catch(() => {}); await reload(); go('') }}>Посмотреть подарок</Btn><Btn kind="ghost" onClick={save}>Скачать gift.json</Btn></div>
        <div className="row">{file('Открыть готовый gift.json', '.json,application/json', async ([f]) => set(normalize(JSON.parse(await f.text()))))}
          {ask ? <><span>Удалить черновик с устройства?</span><Btn kind="link" onClick={async () => { await clearDraft(); touched.current = false; setG(normalize((await publishedGift()) || EMPTY)); await reload(); setAsk(false); setNote('Черновик удалён') }}>Да, удалить</Btn><Btn kind="link" onClick={() => setAsk(false)}>Нет</Btn></> : <Btn kind="link" onClick={() => setAsk(true)}>Удалить черновик</Btn>}</div>
        <p className="note" role="status">{note}</p>
      </section>
      {crop && <Crop src={crop} done={timur => { set({ timur }); setCrop(null) }} cancel={() => setCrop(null)} />}
    </main>
  )
}
