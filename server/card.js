import { DurableObject } from 'cloudflare:workers'
// Поздравление: текст и, если есть, голос или видео и свой фон. Через 60 дней стирается само.
const PART = 1 << 20, LIFE = 60 * 864e5
export class Card extends DurableObject {
  async write(meta, files, key) {
    if (await this.ctx.storage.get('meta')) return false
    for (const f of files) for (let i = 0; i * PART < f.data.byteLength; i++) await this.ctx.storage.put(`${f.name}:${i}`, new Uint8Array(f.data.slice(i * PART, (i + 1) * PART)))
    await this.ctx.storage.put('meta', { ...meta, key, files: Object.fromEntries(files.map(f => [f.name, { type: f.type, size: f.data.byteLength }])) })
    await this.ctx.storage.setAlarm(Date.now() + LIFE); return true
  }
  async read() { const m = await this.ctx.storage.get('meta'); if (!m) return null; const { key, ...rest } = m; return rest }
  async file(name, range) {
    const f = (await this.ctx.storage.get('meta'))?.files[name]; if (!f) return null
    let from = 0, to = f.size - 1; const m = /^bytes=(\d*)-(\d*)$/.exec(range || '')
    if (m && (m[1] || m[2])) { if (m[1]) { from = +m[1]; if (m[2]) to = Math.min(to, +m[2]) } else from = Math.max(0, f.size - +m[2]); if (from > to) return { ...f, bad: true } }
    const out = new Uint8Array(to - from + 1)
    for (let i = Math.floor(from / PART); i * PART <= to; i++) { const b = await this.ctx.storage.get(`${name}:${i}`), s = i * PART, a = Math.max(from, s), z = Math.min(to + 1, s + b.length); out.set(b.subarray(a - s, z - s), a - from) }
    return { ...f, from, to, part: !!m, data: out }
  }
  async drop(key) { const m = await this.ctx.storage.get('meta'); if (!m || m.key !== key) return false; await this.ctx.storage.deleteAll(); return true }
  async alarm() { await this.ctx.storage.deleteAll() }
}
