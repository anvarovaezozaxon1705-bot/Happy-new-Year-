// Кто пришёл: Telegram подписывает данные игрока ключом бота, подделать их без ключа нельзя
const enc = new TextEncoder(), AGE = 3 * 86400
const hmac = async (key, text) => new Uint8Array(await crypto.subtle.sign('HMAC', await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), enc.encode(text)))
export async function who(init, token, now = Date.now() / 1000) {
  if (!token || typeof init !== 'string' || init.length > 8192) return null
  const q = new URLSearchParams(init), hash = q.get('hash') || ''; q.delete('hash')
  const mine = [...await hmac(await hmac(enc.encode('WebAppData'), token), [...q].map(([k, v]) => `${k}=${v}`).sort().join('\n'))].map(b => b.toString(16).padStart(2, '0')).join('')
  let bad = hash.length ^ mine.length; for (let i = 0; i < mine.length; i++) bad |= mine.charCodeAt(i) ^ hash.charCodeAt(i)
  if (bad || !(Math.abs(now - q.get('auth_date')) < AGE)) return null
  try { const u = JSON.parse(q.get('user')); return Number.isSafeInteger(u.id) ? { id: String(u.id), name: String(u.first_name || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24) || 'Игрок' } : null } catch { return null }
}
