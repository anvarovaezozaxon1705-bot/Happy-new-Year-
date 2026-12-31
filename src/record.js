// Любую запись приводим к MP3 (моно): его одинаково понимают iPhone, Android и ПК.
import { Mp3Encoder } from '@breezystack/lamejs'

export async function toMp3(blob) {
  const AC = window.AudioContext || window.webkitAudioContext, ctx = new AC()
  try {
    const src = await ctx.decodeAudioData(await blob.arrayBuffer()), rate = 44100
    const off = new OfflineAudioContext(1, Math.ceil(src.duration * rate), rate), node = off.createBufferSource()
    node.buffer = src; node.connect(off.destination); node.start()
    const pcm = (await off.startRendering()).getChannelData(0)
    let peak = 0
    for (const v of pcm) peak = Math.max(peak, Math.abs(v))
    const gain = peak > .01 ? Math.min(4, .92 / peak) : 1, enc = new Mp3Encoder(1, rate, 80), out = []
    for (let i = 0; i < pcm.length; i += 1152) {
      const part = pcm.subarray(i, i + 1152), int = new Int16Array(part.length)
      for (let j = 0; j < part.length; j++) int[j] = Math.max(-1, Math.min(1, part[j] * gain)) * 32767
      const b = enc.encodeBuffer(int); if (b.length) out.push(new Uint8Array(b))
      if (i % (1152 * 400) === 0) await new Promise(r => setTimeout(r))
    }
    const b = enc.flush(); if (b.length) out.push(new Uint8Array(b))
    return { url: await dataUrl(new Blob(out, { type: 'audio/mpeg' })), seconds: src.duration }
  } finally { ctx.close() }
}
export const dataUrl = blob => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(r.error); r.readAsDataURL(blob) })
