import { useSyncExternalStore } from 'react'

const KEY = 'with-friends/v2'
const fresh = () => ({
  started: false,
  sound: { muted: false, music: 0.5, sfx: 0.7 },
  world: { stage: 0, items: [], memories: [], secrets: [], pos: null, car: null, money: 20000, energy: 100, hour: 15.5, cars: ['small'], ride: 'small', paint: { small: '#d9e4ea' }, jobs: 0, coop: [] },
  checkers: { played: 0, won: 0 },
  games: { durak: 0, uno: 0, monopoly: 0, mafia: 0, tictac: 0, ships: 0 },
  newyear: { best: 0 },
  friends: [],
  me: '',
  cards: [],
  predictions: 0,
  hacker: false,
})

function load() {
  const base = fresh()
  try {
    const saved = JSON.parse(localStorage.getItem(KEY)) || {}
    for (const k in base)
      if (k in saved) base[k] = base[k] && typeof base[k] === 'object' && !Array.isArray(base[k]) ? { ...base[k], ...saved[k] } : saved[k]
  } catch { /* хранилище недоступно — играем без сохранения */ }
  return base
}

let state = load()
const subs = new Set()
export const getState = () => state
export function setState(patch) {
  state = { ...state, ...(typeof patch === 'function' ? patch(state) : patch) }
  try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* то же */ }
  subs.forEach(f => f())
}
export const useStore = () => useSyncExternalStore(f => (subs.add(f), () => subs.delete(f)), getState)
export const resetProgress = () => setState({ ...fresh(), sound: state.sound, friends: state.friends, me: state.me, cards: state.cards, started: true })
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
