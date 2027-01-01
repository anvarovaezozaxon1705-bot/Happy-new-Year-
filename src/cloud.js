import { api } from './net/client.jsx'
import { adopt, clear, getState, onState, setState } from './store.js'
import { merge, plan } from './merge.js'

// Сохранение в Telegram: при входе берём прогресс с сервера, потом тихо отправляем изменения
const KEY = 'with-friends/sync', OLD = 'with-friends/user/'
const read = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* без хранилища играем дальше */ } }
const mine = () => { const { sound, hacker, ...s } = getState(); return s }
let init = '', meta = {}, timer = 0, busy = null, ready = false, quiet = false
export const call = (act, more, opt) => api('me', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ init, act, ...more }), ...opt })
export const inBot = () => !!init
export const saving = () => !meta.off
const keep = p => { meta = { ...meta, ...p }; write(KEY, meta) }
const quietly = f => { quiet = true; f(); quiet = false }

export async function start(app) {
  const uid = String(app.initDataUnsafe?.user?.id || ''); if (!app.initData || !uid) return
  init = app.initData; meta = read(KEY) || {}
  // На этом телефоне играл другой аккаунт: его прогресс откладываем, а не смешиваем
  if (meta.uid && meta.uid !== uid) { write(OLD + meta.uid, { meta, state: mine() }); const was = read(OLD + uid); quietly(() => { clear(); if (was) adopt(was.state) }); meta = was?.meta || {}; write(KEY, meta) }
  onState(() => { if (quiet || meta.off) return; if (!meta.dirty) keep({ dirty: true }); later(15000) })
  addEventListener('pagehide', () => push(true)); document.addEventListener('visibilitychange', () => document.hidden && push(true))
  if (meta.off) return
  await Promise.race([pull(uid), new Promise(ok => setTimeout(ok, 4000))]); late = true
}
let late = false
async function pull(uid) {
  try {
    const c = await call('load'), p = plan(getState(), meta, c)
    // Ответ опоздал, игра уже открыта: подменять прогресс на ходу нельзя, при отправке сервер сам предложит объединить
    if (late && (p === 'take' || p === 'merge')) { keep({ uid, dirty: true }); ready = true; return later(3000) }
    if (p === 'take') quietly(() => adopt(c.state)); if (p === 'merge') quietly(() => setState(merge(getState(), c.state)))
    keep({ uid, rev: c.rev, dirty: p === 'put' || p === 'merge' }); ready = true; if (meta.dirty) later(500)
  } catch { setTimeout(() => pull(uid), 30000) }
}
const later = ms => { if (!timer && ready) timer = setTimeout(() => push(), ms) }
export async function push(last) {
  clearTimeout(timer); timer = 0
  if (!ready || meta.off || !meta.dirty) return; if (busy) return busy
  busy = (async () => {
    for (let i = 0; i < 3; i++) {
      const state = mine(), sent = JSON.stringify(state), r = await call('save', { rev: meta.rev || 0, state }, last ? { keepalive: true } : {})
      if (r.conflict) { if (r.state) quietly(() => setState(merge(getState(), r.state))); keep({ rev: r.rev, dirty: true }); continue }
      keep({ rev: r.rev, dirty: JSON.stringify(mine()) !== sent }); break
    }
  })()
  try { await busy } catch { /* нет связи: отправим позже */ } finally { busy = null; if (meta.dirty) later(30000) }
}
// Удалить всё с сервера. Прогресс остаётся на телефоне, новое не отправляем, пока человек не включит сам.
export async function forget() { if (busy) await busy.catch(() => {}); keep({ off: true }); clearTimeout(timer); timer = 0; try { await call('forget'); keep({ rev: 0 }) } catch (e) { keep({ off: false }); throw e } }
export async function enable() { keep({ off: false, rev: 0, dirty: true }); ready = true; await push() }
