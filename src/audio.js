// Весь звук синтезируется на лету через Web Audio — ни одного чужого файла.
import { getState, setState } from './store.js'

let ctx, musicBus, sfxBus, timer, step = 0, nextAt = 0, noise

let quiet = false
// Пока звучит голос друга, музыка молчит
export const hush = on => { quiet = on; level() }
const level = () => {
  if (!ctx) return
  const s = getState().sound
  musicBus.gain.setTargetAtTime(s.muted || quiet ? 0 : s.music * 0.42, ctx.currentTime, 0.12)
  sfxBus.gain.setTargetAtTime(s.muted ? 0 : s.sfx * 0.8, ctx.currentTime, 0.02)
}

// Вызывается только из обработчика клика/клавиши: автозвука нет.
export function unlock() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return
    ctx = new AC()
    const limiter = ctx.createDynamicsCompressor()
    limiter.connect(ctx.destination)
    musicBus = ctx.createGain(); musicBus.gain.value = 0; musicBus.connect(limiter)
    sfxBus = ctx.createGain(); sfxBus.gain.value = 0; sfxBus.connect(limiter)
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate)
    const d = noise.getChannelData(0)
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
    nextAt = ctx.currentTime + 0.1
    timer = setInterval(schedule, 60)
    document.addEventListener('visibilitychange', () => (document.hidden ? ctx.suspend() : ctx.resume()))
  }
  if (ctx.state !== 'running') ctx.resume()
  level()
}
export function setSound(patch) {
  setState(s => ({ sound: { ...s.sound, ...patch } }))
  level()
}
const hz = n => 440 * 2 ** ((n - 69) / 12)
function tone(bus, type, freq, at, len, vol, { to, cutoff, attack = 0.005 } = {}) {
  const o = ctx.createOscillator(), g = ctx.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, at)
  if (to) o.frequency.exponentialRampToValueAtTime(to, at + len)
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(vol, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  if (cutoff) {
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'; f.frequency.value = cutoff; f.Q.value = 4
    o.connect(f).connect(g)
  } else o.connect(g)
  g.connect(bus)
  o.start(at); o.stop(at + len + 0.02)
}
function hiss(bus, at, len, vol, freq, type = 'highpass') {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain()
  s.buffer = noise; f.type = type; f.frequency.value = freq
  g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + len)
  s.connect(f).connect(g).connect(bus)
  s.start(at); s.stop(at + len)
}

const CHORDS = [[57, 60, 64, 71], [53, 57, 60, 67], [48, 55, 60, 64], [55, 59, 62, 69]]
const BELLS = [76, 0, 0, 79, 0, 0, 74, 0, 72, 0, 0, 71, 0, 0, 0, 0]
// Новогодний праздник: «Jingle Bells» (1857, народное достояние) на колокольчиках. Шаг — восьмая доля.
const _ = 0, JINGLE = [76, _, 76, _, 76, _, _, _, 76, _, 76, _, 76, _, _, _, 76, _, 79, _, 72, _, _, 74, 76, _, _, _, _, _, _, _, 77, _, 77, _, 77, _, _, 77, 77, _, 76, _, 76, _, 76, 76]
const TUNE = [...JINGLE, 76, _, 74, _, 74, _, 76, _, 74, _, _, _, 79, _, _, _, ...JINGLE, 79, _, 79, _, 77, _, 74, _, 72, _, _, _, _, _, _, _], ROOTS = [48, 48, 48, 48, 53, 48, 50, 55, 48, 48, 48, 48, 53, 48, 55, 48]
let party = false
export const festive = on => { party = on; step = 0 }
function jingle() {
  while (nextAt < ctx.currentTime + 0.2) {
    const s = step % TUNE.length, t = nextAt, root = ROOTS[s >> 3], n = TUNE[s]
    if (s % 2 === 0) hiss(musicBus, t, 0.07, 0.09, 7000)
    if (s % 4 === 0) tone(musicBus, 'triangle', hz(s % 8 ? root + 7 : root), t, 0.34, 0.3)
    if (s % 4 === 2) for (const k of [12, root === 50 ? 15 : 16, 19]) tone(musicBus, 'triangle', hz(root + k), t, 0.2, 0.07)
    if (n) { tone(musicBus, 'sine', hz(n + 12), t, 0.7, 0.2); tone(musicBus, 'sine', hz(n + 31), t, 0.25, 0.04) }
    step++; nextAt += 0.2
  }
}
function schedule() {
  if (ctx.state !== 'running') return
  if (nextAt < ctx.currentTime) nextAt = ctx.currentTime + 0.05
  if (party) return jingle()
  const len = 60 / 92 / 4
  while (nextAt < ctx.currentTime + 0.2) {
    const s = step % 16, bar = (step >> 4) % 8, ch = CHORDS[bar % 4], t = nextAt
    if (s % 8 === 0) tone(musicBus, 'sine', 120, t, 0.24, 0.8, { to: 40 })
    if (s % 8 === 4) hiss(musicBus, t, 0.16, 0.22, 1600, 'bandpass')
    if (s % 2 === 0) hiss(musicBus, t, 0.04, 0.06, 8000)
    if (s % 2 === 0) tone(musicBus, 'sawtooth', hz(ch[0] - 24 + (s % 8 === 6 ? 12 : 0)), t, len * 1.7, 0.34, { cutoff: 420 })
    tone(musicBus, 'square', hz(ch[(s * 3) % 4] + 12), t, len * 1.1, 0.045, { cutoff: 1900 })
    if (s === 0) for (const n of ch) tone(musicBus, 'triangle', hz(n), t, len * 17, 0.09, { attack: 0.4 })
    if (bar >= 4 && BELLS[s]) {
      tone(musicBus, 'sine', hz(BELLS[s] + 12), t, 0.9, 0.09)
      tone(musicBus, 'sine', hz(BELLS[s] + 31), t, 0.4, 0.025)
    }
    step++; nextAt += len
  }
}

// Мотор: один негромкий тон, выше скорость — выше звук. 0 — выключить.
let motor
export function engine(k) {
  if (!ctx || ctx.state !== 'running') return
  if (!motor) {
    if (!k) return
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain()
    o.type = 'sawtooth'; o2.type = 'triangle'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(sfxBus); o.start(); o2.start(); motor = { o, o2, f, g }
  }
  const t = ctx.currentTime; motor.g.gain.setTargetAtTime(k ? .05 + k * .07 : 0, t, .08)
  if (k) { const hz = 38 + ((k * 3.2) % 1) * 45 + k * 40; motor.o.frequency.setTargetAtTime(hz, t, .07); motor.o2.frequency.setTargetAtTime(hz / 2, t, .07); motor.f.frequency.setTargetAtTime(180 + k * 700, t, .1) }
}

const run = (notes, gap, type = 'square', vol = 0.13, len = 0.16) =>
  notes.forEach((n, i) => tone(sfxBus, type, hz(n), ctx.currentTime + i * gap, len, vol))
const SFX = {
  click: () => tone(sfxBus, 'square', 620, ctx.currentTime, 0.06, 0.1, { to: 940 }),
  back: () => tone(sfxBus, 'square', 700, ctx.currentTime, 0.08, 0.1, { to: 380 }),
  step: () => hiss(sfxBus, ctx.currentTime, 0.05, 0.09, 1500, 'bandpass'),
  talk: () => run([64, 67], 0.05, 'triangle', 0.16, 0.08),
  pickup: () => run([76, 81, 88], 0.06),
  secret: () => run([69, 73, 76, 81, 85], 0.08, 'triangle', 0.25, 0.3),
  move: () => tone(sfxBus, 'triangle', 220, ctx.currentTime, 0.09, 0.4, { to: 130 }),
  capture: () => { hiss(sfxBus, ctx.currentTime, 0.12, 0.3, 900, 'bandpass'); tone(sfxBus, 'sawtooth', 300, ctx.currentTime, 0.18, 0.15, { to: 70 }) },
  king: () => run([72, 76, 79, 84], 0.07),
  win: () => run([60, 64, 67, 72, 76, 79, 84], 0.1, 'square', 0.13, 0.35),
  lose: () => run([64, 60, 57, 52], 0.16, 'triangle', 0.25, 0.3),
  throw: () => hiss(sfxBus, ctx.currentTime, 0.2, 0.12, 1200, 'bandpass'),
  splat: () => { hiss(sfxBus, ctx.currentTime, 0.16, 0.4, 700, 'lowpass'); run([79, 84], 0.07, 'triangle', 0.25, 0.2) },
  car: () => tone(sfxBus, 'sawtooth', 55, ctx.currentTime, 0.7, 0.3, { to: 130, cutoff: 700 }),
  horn: () => { tone(sfxBus, 'square', 392, ctx.currentTime, 0.25, 0.07); tone(sfxBus, 'square', 494, ctx.currentTime, 0.25, 0.07) },
  bump: () => hiss(sfxBus, ctx.currentTime, 0.12, 0.35, 300, 'lowpass'),
  boom: () => { hiss(sfxBus, ctx.currentTime, 0.45, 0.25, 500, 'lowpass'); hiss(sfxBus, ctx.currentTime + 0.1, 0.35, 0.05, 5000) },
}
export function sfx(name) {
  if (ctx?.state === 'running' && !getState().sound.muted) SFX[name]()
}
