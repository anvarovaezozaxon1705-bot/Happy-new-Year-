// Два сохранения одного человека с разных телефонов: рекорды берём лучшие, город — где пройдено больше
const big = (a = {}, b = {}) => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map(k => [k, Math.max(a[k] || 0, b[k] || 0)]))
const rank = w => [w.stage || 0, w.coop?.length || 0, w.cars?.length || 0, w.jobs || 0, w.money || 0]
const further = (a, b) => { if (!a || !b) return a || b; const x = rank(a), y = rank(b), i = x.findIndex((v, k) => v !== y[k]); return i < 0 || x[i] > y[i] ? a : b }
export const merge = (a, b) => ({
  ...b, ...a, started: !!(a.started || b.started), world: further(a.world, b.world),
  ...Object.fromEntries(['checkers', 'games', 'newyear', 'stats'].map(k => [k, big(a[k], b[k])])), predictions: Math.max(a.predictions || 0, b.predictions || 0),
  me: a.me || b.me || '', friends: a.friends?.some(Boolean) ? a.friends : b.friends || [], cards: [...(a.cards || []), ...(b.cards || [])].filter((c, i, l) => l.findIndex(x => x.id === c.id) === i).slice(0, 30),
})
// Что делать при входе: put — отправить своё, take — взять с сервера, merge — объединить
export const plan = (local, meta, cloud) => !cloud.state ? 'put' : meta.uid && meta.rev === cloud.rev ? (meta.dirty ? 'put' : 'keep') : meta.uid ? (meta.dirty ? 'merge' : 'take') : local.started ? 'merge' : 'take'
