import { shuffle } from './durak.js'
export const MIN = 5, MAX = 12
export const ROLES = {
  mafia: ['Мафия', 'Ночью вместе с напарниками выбираешь жертву. Днём делаешь вид, что ни при чём.'],
  doctor: ['Доктор', 'Каждую ночь спасаешь одного человека, можно себя. Одного и того же дважды подряд нельзя.'],
  cop: ['Комиссар', 'Каждую ночь проверяешь одного человека и узнаёшь, мафия ли это.'],
  town: ['Мирный житель', 'Ночью просто думаешь, кого подозреваешь. Твоя сила — днём: спорь и голосуй.'],
}
export const mafiaCount = n => (n < 7 ? 1 : n < 10 ? 2 : 3)
export function start(names, rnd = Math.random) {
  const n = names.length, m = mafiaCount(n), roles = shuffle([...Array(m).fill('mafia'), 'doctor', 'cop', ...Array(n - m - 2).fill('town')], rnd)
  return { players: names.map((name, i) => ({ name, role: roles[i], alive: true })), night: 1, choice: {}, healed: null, news: null, winner: null }
}
export const living = s => s.players.flatMap((p, i) => (p.alive ? [i] : []))
export function targets(s, i) {
  const role = s.players[i].role, all = living(s)
  if (role === 'mafia') return all.filter(j => s.players[j].role !== 'mafia')
  if (role === 'doctor') return all.filter(j => j !== s.healed)
  return all.filter(j => j !== i)
}
function check(s) {
  const l = living(s), m = l.filter(i => s.players[i].role === 'mafia').length
  s.winner = m === 0 ? 'town' : m * 2 >= l.length ? 'mafia' : null
  return s
}
export function choose(state, i, j) {
  if (!targets(state, i).includes(j)) throw new Error('Так выбрать нельзя')
  return { ...state, choice: { ...state.choice, [i]: j } }
}
// Утро: чаще всего названная мафией жертва погибает, если её не спас доктор. При равенстве решает последний голос.
export function dawn(state) {
  const s = structuredClone(state), votes = {}; let victim = null, heal = null
  for (const i of living(s)) { const j = s.choice[i]; if (j === undefined) continue; if (s.players[i].role === 'doctor') heal = j; if (s.players[i].role === 'mafia') { votes[j] = (votes[j] || 0) + 1; if (victim === null || votes[j] >= votes[victim]) victim = j } }
  const saved = victim !== null && victim === heal
  if (victim !== null && !saved) s.players[victim].alive = false
  s.healed = heal; s.news = { victim: saved ? null : victim, saved }; s.choice = {}
  return check(s)
}
export function expel(state, j) {
  const s = structuredClone(state); s.night++; s.news = null
  if (j !== null) s.players[j].alive = false
  return check(s)
}
