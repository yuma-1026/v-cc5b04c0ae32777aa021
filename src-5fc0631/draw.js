// 絵をかくところ。体は線を太く重ねたイラスト、顔だけが写真
import { STAGE, MOVES } from './fight.js'
import { warp, makeFace } from './warp.js'
export const INK = '#1d1a2f'
const B = { hip: [0, -74], chest: [5, -122], head: [12, -176], tilt: 0, hb: [32, -118], hf: [50, -132], fb: [-27, 0], ff: [27, 0], rot: 0, drop: 0 }
const P = (o) => ({ ...B, ...o })
const mix = (a, b, k) => (Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k)
export const blend = (a, b, k) => Object.fromEntries(Object.keys(B).map((n) => [n, mix(a[n], b[n], k)]))

export function poseOf(f, time) {
  const s = Math.sin(time * 5), mv = MOVES[f.state], out = mv && f.t >= mv.start && f.t < mv.start + mv.active + 3
  switch (f.state) {
    case 'walk': { const w = Math.sin(f.t * 0.28) * 26; return P({ hip: [0, -76 + Math.abs(w) * 0.12], ff: [w, -Math.max(0, w * 0.4)], fb: [-w, -Math.max(0, -w * 0.4)] }) }
    case 'guard': return P({ hip: [-6, -66], chest: [-3, -112], head: [2, -160], hb: [30, -150], hf: [36, -128], ff: [24, 0], fb: [-30, 0], tilt: -0.05 })
    case 'jump': return P({ ff: [20, -34], fb: [-16, -22], hb: [-20, -150], hf: [44, -150] })
    case 'air': return P({ chest: [10, -118], ff: [86, -42], fb: [-14, -40], hb: [-26, -120], hf: [30, -140], tilt: -0.1 })
    case 'punch': return out ? P({ hip: [10, -72], chest: [24, -118], head: [28, -170], hf: [104, -132], hb: [20, -112], ff: [40, 0], fb: [-34, 0], tilt: 0.08 }) : P({ hf: [14, -122], chest: [0, -120], head: [4, -174] })
    case 'kick': return out ? P({ hip: [6, -78], chest: [-12, -122], head: [-16, -172], ff: [116, -96], fb: [-6, 0], hf: [18, -134], hb: [-44, -108], tilt: -0.18 }) : P({ ff: [30, -46], chest: [-4, -122], head: [-2, -175] })
    case 'ball': return f.t >= mv.start ? P({ hip: [6, -66], chest: [22, -110], head: [22, -160], hf: [82, -100], hb: [76, -88], ff: [46, 0], fb: [-40, 0] }) : P({ hip: [-6, -64], chest: [-8, -110], head: [-4, -162], hf: [-34, -84], hb: [-44, -94], ff: [36, 0], fb: [-36, 0] })
    case 'dash': return f.t >= mv.start ? P({ hip: [0, -66], chest: [34, -100], head: [58, -140], hf: [104, -112], hb: [-20, -90], ff: [40, -8], fb: [-64, -6], tilt: 0.3 }) : P({ hip: [-12, -58], chest: [-8, -104], head: [0, -156], hf: [-20, -96], hb: [-30, -100] })
    case 'upper': return f.t >= mv.start ? P({ chest: [10, -126], head: [6, -178], hf: [34, -246], hb: [-16, -88], ff: [20, -40], fb: [-14, -4], tilt: -0.22 }) : P({ hip: [0, -50], chest: [12, -94], head: [18, -146], hf: [24, -62] })
    case 'hurt': return P({ hip: [-4, -72], chest: [-16, -114], head: [-34, -160], tilt: -0.35, hf: [22, -96], hb: [-34, -92] })
    case 'down': return f.y > 0 ? P({ rot: -1.1, drop: 20, hf: [30, -150], hb: [-30, -150], ff: [30, -8], fb: [-10, 0] }) : P({ rot: -1.5, drop: 50, hf: [10, -84], hb: [-14, -140], ff: [12, -2], fb: [-10, 0] })
    case 'win': return P({ hip: [0, -76 + s * 3], chest: [0, -124 + s * 3], head: [0, -178 + s * 4], hf: [38, -226 + s * 8], hb: [-38, -226 - s * 8], ff: [22, 0], fb: [-22, 0] })
    default: return P({ hip: [0, -73 + s * 1.5], chest: [5, -120 + s * 2.5], head: [12, -173 + s * 3], hf: [50, -130 + s * 4], hb: [32, -116 + s * 3] })
  }
}
function joint(a, b, l1, l2, side) {
  const dx = b[0] - a[0], dy = b[1] - a[1], d = Math.min(Math.hypot(dx, dy) || 1, l1 + l2 - 0.5), base = Math.atan2(dy, dx)
  const c = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))))
  return [a[0] + Math.cos(base + side * c) * l1, a[1] + Math.sin(base + side * c) * l1]
}
function shade(hex, k) { const n = parseInt(hex.slice(1), 16); return `rgb(${[n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v * k)).join(' ')})` }
function limb(c, pts, w, color) {
  c.lineCap = c.lineJoin = 'round'
  const line = () => { c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke() }
  c.strokeStyle = INK; c.lineWidth = w + 7; line(); c.strokeStyle = color; c.lineWidth = w; line()
}
function blob(c, p, r, color) { c.beginPath(); c.arc(p[0], p[1], r, 0, 7); c.fillStyle = color; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke() }

export const HEAD = { rx: 39, ry: 47 }
/** 目の高さ。写真はこの高さに目が来るように合わせてもらう */
export const EYE_Y = -2
/** いまの表情。体力が減るほど苦しくなる */
export function moodOf(f) {
  if (f.hp <= 0) return 'ko'
  if (f.state === 'win') return 'win'
  if (f.state === 'hurt' || f.state === 'down') return 'ouch'
  const r = f.hp / f.maxHp
  return r > 0.7 ? 'fine' : r > 0.45 ? 'sweat' : r > 0.2 ? 'hard' : 'limit'
}
/** 顔のまわりの汗だけは絵で足す */
function drawSweat(c, mood, time) {
  if (!['sweat', 'hard', 'limit'].includes(mood)) return
  const slide = (time * 14) % 12
  const drop = (x, y, r) => { c.beginPath(); c.moveTo(x, y - r * 1.9); c.quadraticCurveTo(x + r * 1.5, y + r * 0.2, x, y + r); c.quadraticCurveTo(x - r * 1.5, y + r * 0.2, x, y - r * 1.9); c.fillStyle = '#7fd4ff'; c.fill(); c.lineWidth = 2.2; c.strokeStyle = INK; c.stroke() }
  drop(33, -20 + slide, 6)
  if (mood !== 'sweat') drop(-34, -8 + ((slide + 6) % 12), 5.5)
}
/** 足元が 0,0。wide は体の太さ */
export function drawFighter(c, p, look, face, img, { flash = false, wide = 1, mood = 'fine', time = 0, feel = null } = {}) {
  const cloth = look.color, dark = shade(cloth, 0.62), skin = look.skin ?? '#f0bf98', glove = look.glove ?? '#fff8ec'
  c.save(); c.scale(face, 1); c.translate(0, p.drop)
  if (p.rot) { c.translate(p.hip[0], p.hip[1]); c.rotate(p.rot); c.translate(-p.hip[0], -p.hip[1]) }
  const sh = (o) => [p.chest[0] + o * wide, p.chest[1] - 6], hp = (o) => [p.hip[0] + o * wide, p.hip[1]]
  const leg = (h, f, col) => { limb(c, [h, joint(h, f, 40, 42, -1), [f[0], f[1] - 8]], 20 * wide, col); c.beginPath(); c.ellipse(f[0] + 6, f[1] - 7, 17, 9, 0, 0, 7); c.fillStyle = glove; c.fill(); c.lineWidth = 3.5; c.strokeStyle = INK; c.stroke() }
  const arm = (s, h, col) => { const e = joint(s, h, 36, 40, 1); limb(c, [s, e, h], 14 * wide, skin); limb(c, [s, mix(s, e, 0.6)], 17 * wide, col); blob(c, h, 14, glove) }
  arm(sh(-14), p.hb, dark); leg(hp(-9), p.fb, shade('#3a3550', 0.8))
  leg(hp(9), p.ff, '#3a3550')
  limb(c, [p.hip, p.chest], 42 * wide, cloth)
  // えりと帯
  c.lineWidth = 5; c.strokeStyle = glove; c.beginPath(); c.moveTo(p.chest[0] - 10, p.chest[1] - 18); c.lineTo(mix(p.hip[0], p.chest[0], 0.45) + 8, mix(p.hip[1], p.chest[1], 0.45)); c.lineTo(p.chest[0] + 18, p.chest[1] - 16); c.stroke()
  limb(c, [hp(-17), hp(17)], 7, look.belt ?? '#1d1a2f')
  // 顔。左を向いても写真は裏返さない
  c.save(); c.translate(p.head[0], p.head[1]); c.rotate(p.tilt); c.scale(face, 1)
  // 殴られた勢いで、頭ごと横につぶれて戻る
  if (feel) c.scale(1 - feel.push * 0.24, 1 + feel.push * 0.2)
  c.beginPath(); c.ellipse(0, 0, HEAD.rx, HEAD.ry, 0, 0, 7); c.save(); c.fillStyle = skin; c.fill(); c.clip()
  if (img) c.drawImage(feel ? warp(img, feel, time) : img, -HEAD.ry, -HEAD.ry, HEAD.ry * 2, HEAD.ry * 2)
  if (flash) { c.fillStyle = 'rgb(255 255 255 / .55)'; c.fillRect(-60, -60, 120, 120) }
  c.restore(); c.lineWidth = 4.5; c.strokeStyle = INK; c.stroke(); drawSweat(c, mood, time); c.restore()
  arm(sh(8), p.hf, cloth)
  c.restore()
}

/** 写真がない相手の顔 */
export function cartoonFace(kind) {
  const k = document.createElement('canvas'); k.width = k.height = 256
  const c = k.getContext('2d'), F = [{ skin: '#f3c39b', hair: '#2a2338' }, { skin: '#e9b184', hair: '#b8431f' }, { skin: '#f7d3b3', hair: '#51617a' }][kind]
  c.fillStyle = F.skin; c.fillRect(0, 0, 256, 256); c.fillStyle = F.hair; c.beginPath()
  if (kind === 0) { c.moveTo(0, 0); c.lineTo(256, 0); c.lineTo(256, 90); c.lineTo(205, 62); c.lineTo(180, 100); c.lineTo(140, 60); c.lineTo(105, 100); c.lineTo(80, 60); c.lineTo(0, 100) }
  if (kind === 1) { c.moveTo(0, 0); c.lineTo(256, 0); c.lineTo(256, 190); c.quadraticCurveTo(205, 150, 196, 78); c.quadraticCurveTo(110, 96, 62, 70); c.quadraticCurveTo(58, 150, 0, 190) }
  if (kind === 2) { c.ellipse(128, 20, 110, 52, 0, 0, 7) }
  c.fill(); c.strokeStyle = c.fillStyle = INK; c.lineWidth = 9; c.lineCap = 'round'
  for (const s of [-1, 1]) {
    c.beginPath(); c.ellipse(128 + s * 40, 134, 10, kind === 1 ? 15 : 11, 0, 0, 7); c.fill()
    c.beginPath(); c.moveTo(128 + s * 62, kind === 2 ? 112 : 104); c.lineTo(128 + s * 20, kind === 2 ? 108 : 116); c.stroke()
  }
  c.beginPath(); if (kind === 1) c.arc(128, 172, 24, 0.2, 2.9); else { c.moveTo(104, 192); c.lineTo(152, 188) } c.stroke()
  if (kind === 2) { c.fillStyle = F.hair; c.beginPath(); c.moveTo(82, 178); c.quadraticCurveTo(128, 146, 174, 178); c.quadraticCurveTo(128, 170, 82, 178); c.fill() }
  return k
}

/** 商店街の夕方。奥ほどゆっくり動く */
function backdrop(c, left, top, vw, vh, shift) {
  const g = c.createLinearGradient(0, -420, 0, 0); g.addColorStop(0, '#2b6c9c'); g.addColorStop(0.55, '#f2a65a'); g.addColorStop(1, '#f7d070')
  c.fillStyle = g; c.fillRect(left, top, vw, vh)
  c.fillStyle = '#fff1c4'; c.beginPath(); c.arc(STAGE * 0.68 + shift * 0.8, -215, 58, 0, 7); c.fill()
  c.fillStyle = '#7d5a86'; for (let i = -4; i < 16; i++) { const h = 150 + ((i * 53 + 400) % 90); c.fillRect(i * 95 + shift * 0.6, -h, 88, h) }
  const colors = ['#d9482f', '#1f8a84', '#e9a21c', '#7a4fa3']
  for (let i = -2; i < 7; i++) {
    const x = i * 200 + shift * 0.25
    c.fillStyle = '#463a5e'; c.fillRect(x, -158, 192, 158); c.fillStyle = '#ffdf8c'; c.fillRect(x + 14, -84, 100, 60); c.fillStyle = '#2f2744'; c.fillRect(x + 128, -88, 46, 88)
    for (let j = 0; j < 8; j++) { c.fillStyle = j % 2 ? '#fff4dc' : colors[(i + 4) % 4]; c.fillRect(x + j * 24, -124, 24, 26); c.beginPath(); c.arc(x + j * 24 + 12, -98, 12, 0, Math.PI); c.fill() }
  }
  c.strokeStyle = INK; c.lineWidth = 2.5; c.beginPath(); c.moveTo(left, -232); c.lineTo(left + vw, -232); c.stroke()
  for (let x = Math.floor(left / 90) * 90; x < left + vw + 40; x += 90) { c.fillStyle = '#e8432e'; c.beginPath(); c.ellipse(x, -208, 17, 21, 0, 0, 7); c.fill(); c.stroke(); c.fillStyle = INK; c.fillRect(x - 8, -232, 16, 5); c.fillRect(x - 8, -189, 16, 5) }
  c.fillStyle = '#c98f5a'; c.fillRect(left, 0, vw, 400); c.fillStyle = '#b57a48'; for (let i = -6; i < 26; i++) { c.beginPath(); c.moveTo(i * 70, 0); c.lineTo(i * 70 + 6, 0); c.lineTo((i * 70 - STAGE / 2) * 1.7 + STAGE / 2 + 10, 200); c.lineTo((i * 70 - STAGE / 2) * 1.7 + STAGE / 2, 200); c.fill() }
  c.fillStyle = INK; c.fillRect(left, -2, vw, 5)
}

export function makeView(canvas, looks, images) {
  const c = canvas.getContext('2d'), poses = [null, null], feels = [makeFace(), makeFace()]
  let cam = STAGE / 2, zoomW = 560, parts = [], words = [], shake = 0, kick = 0, flash = [0, 0], time = 0
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  return {
    event(e, m) {
      if (e.type !== 'hit') return
      if (e.side !== undefined) feels[e.side].hit(e.guarded ? 0.08 : e.heavy ? 0.5 : 0.32, -m.f[e.side].face)
      const n = e.guarded ? 5 : e.heavy ? 20 : 11
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.3, v = 2 + Math.random() * (e.heavy ? 9 : 6); parts.push({ x: e.x, y: -e.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, t: 0, r: 5 + Math.random() * 7, col: e.guarded ? '#bfe9ff' : ['#ffd23f', '#fff', '#ff7a2f'][i % 3] }) }
      // 汗が殴られた向きへ飛ぶ
      if (!e.guarded && e.side !== undefined) for (let i = 0, f = m.f[e.side]; i < (e.heavy ? 14 : 7); i++) parts.push({ x: f.x, y: -f.y - 175 - Math.random() * 30, vx: -f.face * (2 + Math.random() * (e.heavy ? 11 : 7)), vy: -1 - Math.random() * 5, t: 0, r: 3 + Math.random() * 4, col: '#8fdcff' })
      if (!e.guarded && !calm) kick = e.heavy ? 0.12 : 0.05
      const list = e.guarded ? ['カンッ'] : e.heavy ? ['ドカーン!', 'ズドン!'] : ['バシッ', 'ドン!', 'ポカッ']
      words.push({ x: e.x, y: -e.y - 40, t: 0, text: list[Math.floor(Math.random() * list.length)], size: e.guarded ? 24 : e.heavy ? 50 : 36, rot: (Math.random() - 0.5) * 0.4 })
      if (!e.guarded) { flash[e.side] = 5; if (!calm) shake = e.heavy ? 14 : 6 }
    },
    draw(m, dt) {
      time += dt
      const dpr = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight
      if (canvas.width !== Math.round(W * dpr)) canvas.width = Math.round(W * dpr)
      if (canvas.height !== Math.round(H * dpr)) canvas.height = Math.round(H * dpr)
      if (!W || !H) return
      const [a, b] = m.f, need = Math.max(W / H > 1.2 ? 740 : 385, Math.abs(a.x - b.x) + (a.state === 'down' || b.state === 'down' ? 330 : 170), (W / H) * 330)
      zoomW += (need - zoomW) * 0.08
      kick *= 0.88
      const span = zoomW * (1 - kick), s = W / span, vh = H / s, floor = Math.min(vh * 0.24, 110)
      let to = (a.x + b.x) / 2; const lim = Math.max(0, STAGE / 2 + 110 - zoomW / 2); to = Math.max(STAGE / 2 - lim, Math.min(STAGE / 2 + lim, to)); cam += (to - cam) * 0.12
      shake *= 0.86; const sx = (Math.random() - 0.5) * shake, sy = (Math.random() - 0.5) * shake, left = cam - span / 2
      c.setTransform(s * dpr, 0, 0, s * dpr, (-left + sx) * s * dpr, (vh - floor + sy) * s * dpr)
      backdrop(c, left - 20, floor - vh - 20, zoomW + 40, vh + 40, cam - STAGE / 2)
      for (const f of m.f) { c.fillStyle = 'rgb(29 26 47 / .28)'; c.beginPath(); c.ellipse(f.x, 8, 48 - Math.min(24, f.y * 0.1), 10, 0, 0, 7); c.fill() }
      const order = m.f[0].state in MOVES ? [1, 0] : [0, 1]
      for (const i of order) {
        const f = m.f[i], want = poseOf(f, time + i), quick = f.state in MOVES ? 0.5 : f.state === 'hurt' ? 0.55 : 0.3
        poses[i] = poses[i] ? blend(poses[i], want, m.stop ? 0.15 : Math.min(1, quick * dt * 60)) : want
        if (flash[i] > 0) flash[i]--
        c.save(); c.translate(f.x + (m.stop && f.state === 'hurt' ? (m.stop % 2 ? 4 : -4) : 0), 8 - f.y)
        if (f.safe && Math.floor(f.safe / 4) % 2) c.globalAlpha = 0.5
        if (f.meter >= 100) { c.fillStyle = `rgb(255 210 63 / ${0.22 + Math.sin(time * 9) * 0.1})`; c.beginPath(); c.ellipse(0, -110, 78, 134, 0, 0, 7); c.fill() }
        drawFighter(c, poses[i], looks[i], f.face, images[i], { flash: flash[i] > 0, wide: f.body.wide, mood: moodOf(f), time, feel: feels[i].step(moodOf(f), dt) }); c.restore()
        if (f.state === 'down' && f.hp <= 0 && f.y <= 0) for (let k = 0; k < 3; k++) star(c, f.x - f.face * 90 + Math.cos(time * 4 + k * 2.1) * 42, -78 + Math.sin(time * 4 + k * 2.1) * 12, 11)
      }
      for (const q of m.balls) { const r = 26 + Math.sin(q.t * 0.6) * 4; c.fillStyle = 'rgb(255 122 47 / .4)'; c.beginPath(); c.arc(q.x, -q.y, r + 12, 0, 7); c.fill(); blob(c, [q.x, -q.y], r, '#ffd23f'); c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x - 6, -q.y - 7, 9, 0, 7); c.fill() }
      parts = parts.filter((p) => p.t < 26); for (const p of parts) { p.t++; p.x += p.vx; p.y += p.vy; p.vy += 0.3; c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.r * (1 - p.t / 26), 0, 7); c.fill() }
      words = words.filter((w) => w.t < 34); c.textAlign = 'center'; c.lineJoin = 'round'
      for (const w of words) { w.t++; const k = Math.min(1, w.t / 5); c.save(); c.translate(w.x, w.y - w.t * 0.7); c.rotate(w.rot); c.scale(1.5 - k * 0.5, 1.5 - k * 0.5); c.globalAlpha = Math.min(1, (34 - w.t) / 10); c.font = `900 ${w.size}px sans-serif`; c.lineWidth = 10; c.strokeStyle = INK; c.strokeText(w.text, 0, 0); c.fillStyle = '#ffd23f'; c.fillText(w.text, 0, 0); c.restore() }
    },
  }
}
function star(c, x, y, r) { c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r * 0.45 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } c.closePath(); c.fillStyle = '#ffd23f'; c.fill(); c.lineWidth = 2.5; c.strokeStyle = INK; c.stroke() }
