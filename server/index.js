import bot from '../bot/worker.js'
import RULES from '../src/net/rules.js'
export { Room } from './room.js'
export { Card } from './card.js'
export { Club } from './club.js'
import { who } from './who.js'

const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 16 << 20
const rnd = n => [...crypto.getRandomValues(new Uint8Array(n))].map(b => ABC[b % ABC.length]).join('')
const json = (d, status = 200) => Response.json(d, { status, headers: { 'cache-control': 'no-store' } })
const fail = (text, status = 400) => json({ error: text }, status)
const text = (s, n) => (typeof s === 'string' ? s.trim().slice(0, n) : '')
const TYPE = { media: /^(audio|video)\/[\w.+-]+$/, back: /^image\/(jpeg|png|webp)$/ }

// Короткая ссылка на открытку: в чате видно, что это, а в браузере сразу открывается конверт
const envelope = (site, id) => new Response(`<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Тебе открытка 💌</title><meta property="og:title" content="Тебе открытка 💌"><meta property="og:description" content="Нажми, чтобы открыть конверт"><meta property="og:site_name" content="With friendS"><meta name="theme-color" content="#1d1220"><style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#1d1220;font:20px sans-serif}a{padding:18px 28px;border-radius:32px;background:#f6c445;color:#2a1803;text-decoration:none}</style><a href="${site}/#card-${id}">Открыть открытку 💌</a><script>location.replace(document.querySelector('a').href)</script></html>`, { headers: { 'content-type': 'text/html;charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } })

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url), [, root, kind, id, sub] = url.pathname.split('/')
    if (root === 'bot') return bot.fetch(req, env, ctx)
    if (root !== 'api' && req.method === 'GET') { const m = /^\/(?:c\/|(?:#|%23)?card-)([A-Z2-9]{20})/i.exec(url.pathname); if (m) return envelope(url.origin, m[1].toUpperCase()) }
    if (root !== 'api') return new Response('Не найдено', { status: 404 })
    if (req.method !== 'GET' && req.headers.get('origin') && req.headers.get('origin') !== url.origin) return fail('Чужой сайт', 403)
    const slow = async () => env.LIMIT && !(await env.LIMIT.limit({ key: req.headers.get('cf-connecting-ip') || '-' })).success
    if (kind === 'room') {
      if (!id && req.method === 'POST') {
        if (await slow()) return fail('Слишком часто. Подожди минуту', 429)
        const b = await req.json().catch(() => ({})); if (!Object.hasOwn(RULES, b.game)) return fail('Нет такой игры')
        for (let k = 0; k < 5; k++) { const code = rnd(5); if (await env.ROOM.getByName(code).create(code, b.game, b.opt)) return json({ code }) }
        return fail('Не получилось, попробуй ещё раз', 503)
      }
      if (!/^[A-Z2-9]{5}$/.test(id || '')) return fail('Код из пяти букв и цифр', 404)
      const room = env.ROOM.getByName(id)
      if (sub === 'ws') { if (req.headers.get('origin') !== url.origin) return fail('Чужой сайт', 403); return room.fetch(req) }
      return (await room.exists()) ? json({ ok: true }) : fail('Такой комнаты нет', 404)
    }
    if (kind === 'card') {
      if (!id && req.method === 'POST') {
        if (await slow()) return fail('Слишком часто. Подожди минуту', 429)
        if (!(+req.headers.get('content-length') <= MAX + 65536)) return fail('Файл больше 16 МБ. Запиши короче', 413)
        const f = await req.formData().catch(() => null); let m; try { m = JSON.parse(f.get('meta')) } catch { return fail('Не удалось прочитать') }
        const files = []; let sum = 0
        for (const name of ['media', 'back']) { const b = f.get(name); if (!b || typeof b === 'string') continue; const type = b.type.split(';')[0]; if (!TYPE[name].test(type)) return fail('Такой файл не подходит'); sum += b.size; files.push({ name, type, data: await b.arrayBuffer() }) }
        if (sum > MAX) return fail('Файл больше 16 МБ. Запиши короче', 413)
        const meta = { theme: text(m.theme, 20), look: Math.max(0, Math.min(9, m.look | 0)), to: text(m.to, 40), from: text(m.from, 40), text: text(m.text, 1200), play: /^[a-z]{0,12}$/.test(m.play) ? m.play : '', at: Date.now() }
        if (!meta.text && !files.some(x => x.name === 'media')) return fail('Напиши пару слов или запиши голос')
        const id = rnd(20), key = rnd(24); await env.CARD.getByName(id).write(meta, files, key); return json({ id, key })
      }
      if (!/^[A-Z2-9]{20}$/.test(id || '')) return fail('Открытка не найдена', 404)
      const card = env.CARD.getByName(id)
      if (req.method === 'DELETE') return (await card.drop(url.searchParams.get('key') || '')) ? json({ ok: true }) : fail('Удалить не получилось', 403)
      if (!sub) { const c = await card.read(); return c ? json(c) : fail('Открытка не найдена. Возможно, её удалили', 404) }
      const x = Object.hasOwn(TYPE, sub) && await card.file(sub, req.headers.get('range')); if (!x) return fail('Нет файла', 404)
      if (x.bad) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${x.size}` } })
      return new Response(x.data, { status: x.part ? 206 : 200, headers: { 'content-type': x.type, 'accept-ranges': 'bytes', 'cache-control': 'private, max-age=3600', 'x-content-type-options': 'nosniff', 'content-security-policy': "default-src 'none'; sandbox", ...(x.part && { 'content-range': `bytes ${x.from}-${x.to}/${x.size}` }) } })
    }
    // Игрок из Telegram: сохранение и таблица рекордов
    if (kind === 'me' && req.method === 'POST') {
      if (!(+req.headers.get('content-length') <= 98304)) return fail('Слишком много данных', 413)
      const b = await req.json().catch(() => null), me = b && await who(b.init, env.BOT_TOKEN); if (!me) return fail('Открой игру заново из бота', 401)
      const club = env.CLUB.getByName('all'), code = /^[A-Z2-9]{10}$/.test(b.code) ? b.code : ''
      if (b.act === 'load' || b.act === 'board' || b.act === 'leave' || b.act === 'forget') return json(await club[b.act](me.id))
      if (b.act === 'save') return b.state && typeof b.state === 'object' && !Array.isArray(b.state) && Number.isSafeInteger(b.rev) ? json(await club.save(me.id, me.name, b.rev, b.state)) : fail('Не удалось прочитать')
      if (b.act === 'peek' || b.act === 'join') { const r = code && await club[b.act](me.id, code); return !r ? fail('Приглашение больше не работает', 404) : r.full ? fail('В этой таблице уже нет мест') : json(r) }
    }
    return fail('Не найдено', 404)
  },
}
