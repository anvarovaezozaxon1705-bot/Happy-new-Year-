import { DurableObject } from 'cloudflare:workers'
// Сохранения игроков из Telegram и таблицы рекордов. Друг видит имя и три числа, само сохранение отдаём только хозяину.
const ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', MAX = 100
const code = () => [...crypto.getRandomValues(new Uint8Array(10))].map(b => ABC[b % ABC.length]).join('')
const num = x => (Number.isFinite(x) && x > 0 ? Math.min(Math.floor(x), 1e12) : 0)
export class Club extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env); this.sql = ctx.storage.sql
    this.sql.exec('CREATE TABLE IF NOT EXISTS player(id TEXT PRIMARY KEY, name TEXT, state TEXT, rev INTEGER, wins INTEGER, earned INTEGER, snow INTEGER, at INTEGER); CREATE TABLE IF NOT EXISTS club(code TEXT PRIMARY KEY, owner TEXT UNIQUE); CREATE TABLE IF NOT EXISTS member(code TEXT, id TEXT, PRIMARY KEY(code, id)); CREATE INDEX IF NOT EXISTS of ON member(id)')
  }
  one(q, ...a) { return this.sql.exec(q, ...a).toArray()[0] }
  load(id) { const p = this.one('SELECT rev, state FROM player WHERE id=?', id); return p ? { rev: p.rev, state: JSON.parse(p.state) } : { rev: 0 } }
  // Сохраняем, только если телефон видел последнюю версию. Иначе отдаём её, и телефон объединит обе.
  save(id, name, rev, state) {
    const p = this.one('SELECT rev FROM player WHERE id=?', id), now = p?.rev || 0
    if (rev !== now) return { conflict: true, ...this.load(id) }
    const s = state.stats || {}
    this.sql.exec('INSERT INTO player VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name, state=excluded.state, rev=excluded.rev, wins=excluded.wins, earned=excluded.earned, snow=excluded.snow, at=excluded.at', id, name, JSON.stringify(state), now + 1, num(s.wins), num(s.earned), num(s.snow), Date.now())
    return { rev: now + 1 }
  }
  board(id) {
    let c = this.one('SELECT code FROM club WHERE owner=?', id)?.code
    if (!c) { c = code(); this.sql.exec('INSERT INTO club VALUES(?,?)', c, id); this.sql.exec('INSERT OR IGNORE INTO member VALUES(?,?)', c, id) }
    const rows = this.sql.exec('SELECT DISTINCT p.id, p.name, p.wins, p.earned, p.snow FROM member a JOIN member b ON a.code=b.code JOIN player p ON p.id=b.id WHERE a.id=? LIMIT 300', id).toArray()
    return { code: c, rows: rows.map(({ id: x, ...r }) => ({ ...r, me: x === id })) }
  }
  peek(id, c) { const o = this.one('SELECT c.owner, p.name FROM club c JOIN player p ON p.id=c.owner WHERE c.code=?', c); return o ? { name: o.name, mine: o.owner === id, joined: !!this.one('SELECT 1 x FROM member WHERE code=? AND id=?', c, id) } : null }
  join(id, c) {
    if (!this.peek(id, c)) return null
    if (this.one('SELECT count(*) n FROM member WHERE code=?', c).n >= MAX) return { full: true }
    this.sql.exec('INSERT OR IGNORE INTO member VALUES(?,?)', c, id); return { ok: true }
  }
  // Уйти из всех таблиц. Своя тоже закрывается, старое приглашение больше не работает.
  leave(id) { this.sql.exec('DELETE FROM member WHERE id=? OR code IN (SELECT code FROM club WHERE owner=?)', id, id); this.sql.exec('DELETE FROM club WHERE owner=?', id); return { ok: true } }
  forget(id) { this.leave(id); this.sql.exec('DELETE FROM player WHERE id=?', id); return { ok: true } }
}
