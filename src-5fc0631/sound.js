// 音はファイルを使わず、その場で鳴らす
let ctx = null
export const sound = { on: localStorage.getItem('sound') !== 'off' }
export function setSound(on) { sound.on = on; localStorage.setItem('sound', on ? 'on' : 'off') }
export function wake() { try { ctx ??= new AudioContext(); if (ctx.state === 'suspended') ctx.resume() } catch { /* 音なしで続ける */ } }
function tone(from, to, len, vol, type = 'square', at = 0) { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + len); o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + len) }
function noise(len, vol, freq) { const b = ctx.createBuffer(1, ctx.sampleRate * len, ctx.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length); const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = b; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(ctx.destination); s.start() }
export function play(e) {
  if (!sound.on || ctx?.state !== 'running') return
  if (e.type === 'hit') { if (e.guarded) tone(900, 500, 0.08, 0.06); else { noise(e.heavy ? 0.35 : 0.14, e.heavy ? 0.6 : 0.4, e.heavy ? 900 : 1800); tone(e.heavy ? 160 : 220, 45, e.heavy ? 0.35 : 0.14, 0.35, 'sine') } }
  if (e.type === 'swing') noise(0.07, 0.07, 3500)
  if (e.type === 'jump') tone(260, 520, 0.12, 0.05, 'triangle')
  if (e.type === 'special') { tone(200, 900, 0.3, 0.09, 'sawtooth') }
  if (e.type === 'go' || e.type === 'ko') { tone(1200, 1150, 0.6, 0.12, 'triangle'); tone(1200, 1150, 0.7, 0.12, 'triangle', 0.18) }
  if (e.type === 'over') [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.22, 0.07, 'square', i * 0.13))
}
