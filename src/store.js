import { useSyncExternalStore } from 'react'

const KEY = 'with-friends/v2'
const fresh = () => ({
  started: false,
  sound: { muted: false, music: 0.5, sfx: 0.7 },
  world: { stage: 0, items: [], memories: [], secrets: [], pos: null, car: null, money: 20000, energy: 100, hour: 15.5, cars: ['small'], ride: 'small', paint: { small: '#d9e4ea' }, jobs: 0, coop: [] },
  checkers: { played: 0, won: 0 },
  games: { durak: 0, uno: 0, monopoly: 0, mafia: 0, tictac: 0, ships: 0 },
  newyear: { best: 0 },
  stats: { wins: 0, earned: 0, snow: 0 },
  friends: [],
  me: '',
  cards: [],
  predictions: 0,
  hacker: false,
})

// Сохранение накладываем на свежую основу, чтобы новые поля появлялись и у старых игроков
function lay(saved, base = fresh()) {
  if (saved.started && !saved.stats) saved = { ...saved, stats: { wins: saved.checkers?.won || 0, earned: Math.max(0, (saved.world?.money || 0) - 20000) } }
  for (const k in base)
    if (k in saved) base[k] = base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? { ...base[k], ...saved[k] } : saved[k]
  return base
}
function load() {
  try { return lay(JSON.parse(localStorage.getItem(KEY)) || {}) } catch { return fresh() /* хранилище недоступно — играем без сохранения */ }
}

let state = load()
const subs = new Set()
export const getState = () => state
export function setState(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* то же */ }
  subs.forEach(f => f())
}
export const onState = f => (subs.add(f), () => subs.delete(f))
export const adopt = saved => setState({ ...lay(saved), sound: state.sound, hacker: state.hacker })
export const clear = () => setState({ ...fresh(), sound: state.sound })
export const useStore = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), getState)
export const resetProgress = () => setState({ ...fresh(), sound: state.sound, stats: state.stats, friends: state.friends, me: state.me, cards: state.cards, started: true })
export const resetWorld = () => setState({ world: fresh().world })

export const PREDICTIONS_GOAL = 3
export function sections(s) {
  return {
    world: Math.min(1, s.world.stage / 6),
    checkers: s.checkers.played ? 1 : 0,
    ...Object.fromEntries(Object.entries(s.games).map(([k, n]) => [k, n ? 1 : 0])),
    predictions: Math.min(1, s.predictions / PREDICTIONS_GOAL),
  }
}
export const progress = s => {
  const v = Object.values(sections(s))
  return Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100)
}
