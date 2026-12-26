import { HEAD, INK, EYE_Y } from './draw.js'
// 写真の顔を楕円に合わせる。OUT が保存する大きさ
const OUT = 256, SHOW = 1.22
export function cropper(canvas, onChange) {
  const c = canvas.getContext('2d'), S = canvas.width, face = S / SHOW
  let img = null, fit = 1, v = { x: 0, y: 0, zoom: 1, turn: 0 }
  const paint = (k, size) => { const s = size / face; k.save(); k.translate(size / 2 + v.x * s, size / 2 + v.y * s); k.rotate((v.turn * Math.PI) / 180); k.scale(fit * v.zoom * s, fit * v.zoom * s); k.drawImage(img, -img.width / 2, -img.height / 2); k.restore() }
  function draw() {
    c.clearRect(0, 0, S, S)
    if (img) { c.save(); c.translate((S - face) / 2, (S - face) / 2); paint(c, face); c.restore() }
    c.beginPath(); c.rect(0, 0, S, S); c.moveTo(S / 2 + (face / 2) * (HEAD.rx / HEAD.ry), S / 2); c.ellipse(S / 2, S / 2, (face / 2) * (HEAD.rx / HEAD.ry), face / 2, 0, 0, 7, true)
    c.fillStyle = img ? 'rgb(29 26 47 / .62)' : '#efe6cf'; c.fill('evenodd')
    c.beginPath(); c.ellipse(S / 2, S / 2, (face / 2) * (HEAD.rx / HEAD.ry), face / 2, 0, 0, 7); c.lineWidth = 7; c.strokeStyle = img ? '#ffc928' : INK; c.setLineDash(img ? [] : [18, 14]); c.stroke(); c.setLineDash([])
    if (img) { const y = S / 2 + (EYE_Y / HEAD.ry) * (face / 2), w = (face / 2) * (HEAD.rx / HEAD.ry); c.lineWidth = 4; c.setLineDash([12, 10]); c.beginPath(); c.moveTo(S / 2 - w, y); c.lineTo(S / 2 + w, y); c.stroke(); c.setLineDash([]); c.font = '900 24px sans-serif'; c.textAlign = 'left'; c.fillStyle = '#ffc928'; c.fillText('目', S / 2 + w + 10, y + 9) }
    if (!img) { c.fillStyle = INK; c.font = '900 30px sans-serif'; c.textAlign = 'center'; c.fillText('ここに顔が入ります', S / 2, S * 0.42) }
    onChange()
  }
  const at = new Map()
  const spread = () => { const [a, b] = [...at.values()]; return Math.hypot(a.x - b.x, a.y - b.y) }
  canvas.addEventListener('pointerdown', (e) => { if (img) { canvas.setPointerCapture(e.pointerId); at.set(e.pointerId, { x: e.clientX, y: e.clientY }) } })
  canvas.addEventListener('pointermove', (e) => {
    const p = at.get(e.pointerId); if (!p) return
    const k = S / canvas.clientWidth / at.size, was = at.size === 2 ? spread() : 0
    v.x += (e.clientX - p.x) * k; v.y += (e.clientY - p.y) * k; p.x = e.clientX; p.y = e.clientY
    if (at.size === 2 && was) api.zoom(v.zoom * (spread() / was))
    limit(); draw()
  })
  for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, (e) => at.delete(e.pointerId))
  const limit = () => { const w = (img.width * fit * v.zoom) / 2, h = (img.height * fit * v.zoom) / 2; v.x = Math.max(-w, Math.min(w, v.x)); v.y = Math.max(-h, Math.min(h, v.y)) }
  const api = {
    async load(file) {
      let bmp = await createImageBitmap(file)
      const k = 1400 / Math.max(bmp.width, bmp.height)
      if (k < 1) { const small = document.createElement('canvas'); small.width = Math.round(bmp.width * k); small.height = Math.round(bmp.height * k); small.getContext('2d').drawImage(bmp, 0, 0, small.width, small.height); bmp.close(); bmp = small }
      img = bmp; fit = face / Math.min(img.width, img.height); v = { x: 0, y: 0, zoom: 1, turn: 0 }; draw()
    },
    keep(image) { img = image; fit = face / image.width; v = { x: 0, y: 0, zoom: 1, turn: 0 }; draw() },
    clear() { img = null; draw() },
    zoom(z) { v.zoom = Math.max(1, Math.min(6, z)); if (img) { limit(); draw() } }, turn(d) { v.turn = d; if (img) draw() },
    get view() { return v }, get has() { return !!img },
    canvas() { const k = document.createElement('canvas'); k.width = k.height = OUT; const q = k.getContext('2d'); q.fillStyle = '#f0bf98'; q.fillRect(0, 0, OUT, OUT); if (img) paint(q, OUT); return k },
  }
  draw(); return api
}
