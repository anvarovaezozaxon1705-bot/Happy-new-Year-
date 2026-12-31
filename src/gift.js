// Личное содержимое подарка: { timur, photos: [{ src, caption }], letter, sign, voice }.
// Источники по порядку: черновик студии на этом устройстве → gift.json рядом с сайтом → заглушка.
import { createContext, useContext } from 'react'

export const EMPTY = { timur: '', photos: [], letter: '', sign: '', voice: '' }
export const MAX_PHOTOS = 6

const db = () => new Promise((ok, no) => {
  const r = indexedDB.open('timur-studio', 1)
  r.onupgradeneeded = () => r.result.createObjectStore('kv')
  r.onsuccess = () => ok(r.result)
  r.onerror = () => no(r.error)
})
const tx = async (mode, fn) => {
  const d = await db()
  return new Promise((ok, no) => {
    const t = d.transaction('kv', mode), r = fn(t.objectStore('kv'))
    t.oncomplete = () => { d.close(); ok(r.result) }
    t.onerror = t.onabort = () => { d.close(); no(t.error) }
  })
}
export const readDraft = () => tx('readonly', s => s.get('gift')).catch(() => null)
export const saveDraft = g => tx('readwrite', s => s.put(g, 'gift'))
export const clearDraft = () => tx('readwrite', s => s.delete('gift'))

const media = (v, kind) => (typeof v === 'string' && v.startsWith(`data:${kind}/`) ? v : '')
export function normalize(g) {
  const str = v => (typeof v === 'string' ? v : '')
  return {
    timur: media(g?.timur, 'image'),
    photos: (Array.isArray(g?.photos) ? g.photos : [])
      .map(p => ({ src: media(p?.src, 'image'), caption: str(p?.caption) }))
      .filter(p => p.src).slice(0, MAX_PHOTOS),
    letter: str(g?.letter), sign: str(g?.sign), voice: media(g?.voice, 'audio'),
  }
}
export async function publishedGift() {
  try {
    const r = await fetch('./gift.json')
    return r.ok ? normalize(await r.json()) : null
  } catch { return null }
}
export async function loadGift() {
  const draft = await readDraft()
  if (draft) return { ...normalize(draft), draft: true }
  return (await publishedGift()) ?? EMPTY
}

export const GiftContext = createContext(EMPTY)
export const useGift = () => useContext(GiftContext)

export const loadImage = src => new Promise((ok, no) => {
  const i = new Image()
  i.onload = () => ok(i); i.onerror = () => no(new Error('Не удалось прочитать картинку'))
  i.src = src
})
export function cover(g, img, x, y, w, h) {
  const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k
  // Чуть выше центра: на портретах лица обычно там.
  g.drawImage(img, (img.width - sw) / 2, (img.height - sh) * 0.35, sw, sh, x, y, w, h)
}

// «Комиксная» обработка для загрузочного экрана города: плоские тона и тёмный контур.
export function comic(img, w, h) {
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const g = c.getContext('2d', { willReadFrequently: true })
  g.filter = 'blur(1px)'
  cover(g, img, 0, 0, w, h)
  const src = g.getImageData(0, 0, w, h), out = g.createImageData(w, h), a = src.data, o = out.data
  const lum = i => a[i] * 0.3 + a[i + 1] * 0.59 + a[i + 2] * 0.11
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4
    const l = lum(i), right = x < w - 2 ? lum(i + 8) : l, down = y < h - 2 ? lum(i + w * 8) : l
    const edge = Math.min(1, Math.max(0, (Math.abs(l - right) + Math.abs(l - down) - 22) / 50))
    const flat = Math.min(255, Math.round((l * 1.12 + 6) / 32) * 32), k = l > 2 ? flat / l : 1
    for (let j = 0; j < 3; j++) {
      const v = l + (a[i + j] - l) * 1.45
      o[i + j] = v * k * (1 - edge * 0.85)
    }
    o[i + 3] = 255
  }
  g.putImageData(out, 0, 0)
  return c
}
