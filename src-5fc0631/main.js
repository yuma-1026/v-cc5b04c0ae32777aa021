import { BODIES, SPECIALS, newMatch, step, emptyInput } from './fight.js'
import { LEVELS, cpu } from './cpu.js'
import { drawFighter, poseOf, cartoonFace, makeView } from './draw.js'
import { makeFace } from './warp.js'
import { cropper } from './photo.js'
import { allChars, saveChar, removeChar } from './store.js'
import { sound, setSound, wake, play } from './sound.js'

const $ = (id) => document.getElementById(id)
const COLORS = [['赤', '#d9402c'], ['青', '#2f63c9'], ['緑', '#2a8f4d'], ['紫', '#7c4bb0'], ['黒', '#3d3b46'], ['桃', '#e8739c']]
const GUESTS = [
  { id: 'g0', name: 'タケル', body: 'normal', color: '#2f63c9', special: 'ball' },
  { id: 'g1', name: 'アカネ', body: 'slim', color: '#2a8f4d', special: 'upper' },
  { id: 'g2', name: 'ゴンゾウ', body: 'big', color: '#7c4bb0', special: 'dash' },
].map((g, i) => ({ ...g, img: cartoonFace(i) }))
let mine = [], me = localStorage.getItem('me'), foe = localStorage.getItem('foe') ?? 'g1', level = Number(localStorage.getItem('level') ?? 0)
/** キャラ作りの見本で順に見せる表情 */
const MOODS = ['fine', 'sweat', 'hard', 'limit', 'ouch', 'ko', 'win']
const all = () => [...mine, ...GUESTS]
const byId = (id, other) => all().find((c) => c.id === id) ?? other
const readImage = (src) => new Promise((done) => { const i = new Image(); i.onload = () => done(i); i.onerror = () => done(null); i.src = src })
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e }
const faceOf = (c) => { if (c.photo) return el('img', { className: 'face', src: c.photo, alt: '' }); const k = el('canvas', { className: 'face', width: 128, height: 128 }); k.getContext('2d').drawImage(c.img, 0, 0, 128, 128); return k }

async function reload() { mine = await allChars(); await Promise.all(mine.map(async (c) => (c.img = await readImage(c.photo)))) }

/* ---- 画面の切り替え。スマホの戻るボタンでも戻れる ---- */
const SCREENS = { home: 'home', make: 'make', pick: 'pick-screen', fight: 'fight' }
let screen = 'home', editing = null
const go = (name) => { if (location.hash.slice(1) !== name) location.hash = name }
const back = () => (history.state?.inside ? history.back() : go('home'))
function show() {
  const want = location.hash.slice(1).split('/')
  screen = SCREENS[want[0]] ? want[0] : 'home'
  if (screen === 'fight' && !match) { screen = 'pick' ; history.replaceState(history.state, '', '#pick') }
  if (screen !== 'fight') endMatch()
  for (const [k, id] of Object.entries(SCREENS)) $(id).hidden = k !== screen
  scrollTo(0, 0)
  if (screen === 'home') drawHome()
  if (screen === 'make') openMake(want[1])
  if (screen === 'pick') drawPick()
}
addEventListener('hashchange', () => { if (!history.state) history.replaceState({ inside: true }, ''); show() })
document.querySelectorAll('.back').forEach((b) => (b.onclick = back))

/* ---- 立ち絵 ---- */
function stand(canvas, list) {
  const d = Math.min(devicePixelRatio || 1, 2), W = canvas.clientWidth, H = canvas.clientHeight
  if (!W) return
  if (canvas.width !== Math.round(W * d) || canvas.height !== Math.round(H * d)) { canvas.width = Math.round(W * d); canvas.height = Math.round(H * d) }
  const c = canvas.getContext('2d'), s = H / 262, t = performance.now() / 1000
  c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H)
  list.forEach((q, i) => {
    const x = W * (list.length === 1 ? 0.5 : i ? 0.75 : 0.25)
    c.save(); c.translate(x, H - 16 * s); c.scale(s, s); c.fillStyle = 'rgb(29 26 47 / .22)'; c.beginPath(); c.ellipse(0, 3, 56, 10, 0, 0, 7); c.fill()
    drawFighter(c, poseOf({ state: q.pose ?? 'idle', t: 0, y: 0 }, t + i), q.c, i ? -1 : 1, q.c.img, { wide: BODIES[q.c.body].wide, mood: q.mood, time: t, feel: q.feel }); c.restore()
  })
}

/* ---- 最初の画面 ---- */
const lead = () => byId(me, mine[0] ?? GUESTS[0])
function drawHome() {
  $('sound').textContent = sound.on ? '音：あり' : '音：なし'; $('sound').setAttribute('aria-pressed', sound.on)
  $('mine').hidden = !mine.length
  $('chars').replaceChildren(...mine.map((c) => { const b = el('button', { onclick: () => go(`make/${c.id}`) }, faceOf(c), el('span', {}, c.name, el('small', { textContent: `${BODIES[c.body].label}・${SPECIALS[c.special].label}` })), 'なおす'); return el('li', {}, b) }))
}
$('sound').onclick = () => { setSound(!sound.on); wake(); drawHome() }
$('go-fight').onclick = () => go('pick')
$('go-make').onclick = () => go('make')

/* ---- キャラを作る ---- */
let draft = null
const sample = makeFace()
const crop = cropper($('crop'), () => { if (draft && crop.has) { draft.img = crop.canvas(); $('zoom').value = crop.view.zoom } })
function choices(box, list, now, pick) { $(box).replaceChildren(...list.map(([key, ...kids]) => { const b = el('button', { type: 'button', onclick: () => { pick(key); for (const o of $(box).children) o.setAttribute('aria-pressed', o === b) } }, ...kids); b.setAttribute('aria-pressed', key === now); return b })) }
function openMake(id) {
  editing = mine.find((c) => c.id === id) ?? null
  draft = editing ? { ...editing } : { name: '', body: 'normal', color: COLORS[0][1], special: 'ball', img: null }
  $('make-title').textContent = editing ? 'キャラをなおす' : 'キャラを作る'; $('name').value = draft.name; $('make-note').textContent = ''; $('remove').hidden = !editing
  $('zoom').value = 1; $('turn').value = 0
  if (editing?.img) crop.keep(editing.img); else crop.clear()
  photoState()
  choices('bodies', Object.entries(BODIES).map(([k, b]) => [k, b.label]), draft.body, (k) => (draft.body = k))
  choices('colors', COLORS.map(([, c]) => [c]), draft.color, (k) => (draft.color = k))
  ;[...$('colors').children].forEach((b, i) => { b.style.setProperty('--c', COLORS[i][1]); b.ariaLabel = COLORS[i][0] })
  choices('specials', Object.entries(SPECIALS).map(([k, s]) => [k, s.label, el('small', { textContent: s.note })]), draft.special, (k) => (draft.special = k))
}
function photoState() { $('pick').hidden = crop.has; $('adjust').hidden = !crop.has; $('photo-help').textContent = crop.has ? '指で動かして、顔を丸の中に、目を点線に合わせてください。' : '写真はこのスマホの中だけで使います。外には送りません。' }
for (const id of ['file', 'file2']) $(id).onchange = async (e) => {
  const f = e.target.files[0]; e.target.value = ''
  if (!f) return
  try { await crop.load(f); $('turn').value = 0; $('make-note').textContent = '' } catch { $('make-note').textContent = 'この写真は開けませんでした。別の写真を選んでください。' }
  photoState()
}
$('zoom').oninput = (e) => crop.zoom(Number(e.target.value))
$('turn').oninput = (e) => crop.turn(Number(e.target.value))
$('save').onclick = async () => {
  const name = $('name').value.trim()
  if (!crop.has) return ($('make-note').textContent = '写真を選んでください。')
  if (!name) { $('make-note').textContent = '名前を入れてください。'; return $('name').focus() }
  const c = { id: editing?.id ?? `c${Date.now().toString(36)}`, made: editing?.made ?? Date.now(), name, body: draft.body, color: draft.color, special: draft.special, photo: crop.canvas().toDataURL('image/jpeg', 0.88) }
  try { await saveChar(c) } catch { return ($('make-note').textContent = '保存できませんでした。スマホの空き容量を確かめてください。') }
  if (!editing) { me = c.id; localStorage.setItem('me', me) }
  await reload(); back()
}
$('remove').onclick = () => $('ask').showModal()
$('ask-no').onclick = () => $('ask').close()
$('ask-yes').onclick = async () => { await removeChar(editing.id); $('ask').close(); await reload(); back() }

/* ---- 対戦の準備 ---- */
function drawPick() {
  me = lead().id; foe = byId(foe, GUESTS[0]).id
  const row = (box, now, pick) => choices(box, all().map((c) => [c.id, faceOf(c), el('span', { textContent: c.name })]), now, pick)
  row('pick-me', me, (id) => (me = id)); row('pick-foe', foe, (id) => (foe = id))
  choices('levels', LEVELS.map((l, i) => [i, l.label]), level, (i) => (level = i))
}
$('start').onclick = () => { for (const [k, v] of Object.entries({ me, foe, level })) localStorage.setItem(k, v); wake(); startMatch(); go('fight') }

/* ---- 対戦 ---- */
let match = null, view = null, brain = null, paused = false, callFor = 0
const held = emptyInput(), pressed = emptyInput()
function startMatch() {
  const a = byId(me, GUESTS[0]), b = byId(foe, GUESTS[0])
  // 同じキャラどうしなら、相手の服の色を変える
  const other = a.color === b.color ? { ...b, color: COLORS.find(([, c]) => c !== a.color)[1] } : b
  match = newMatch(a, other); view = makeView($('stage'), [a, other], [a.img, b.img]); brain = cpu(level); paused = false; $('menu').hidden = true
  Object.assign(held, emptyInput()); Object.assign(pressed, emptyInput())
  document.querySelectorAll('.side b').forEach((e, i) => (e.textContent = match.f[i].char.name)); call('ラウンド1', 60)
}
function endMatch() { match = null; $('menu').hidden = true }
function call(text, frames) { $('call').textContent = text; callFor = frames }
function onEvent(e) {
  view.event(e, match); play(e)
  if (e.type === 'go') call('はじめ!', 45)
  if (e.type === 'ko') call(e.byTime ? '時間切れ' : 'KO!', 110)
  if (e.type === 'hit' && !e.guarded && e.side === 0) navigator.vibrate?.(e.heavy ? 60 : 20)
  if (e.type === 'over') menu(true)
}
function menu(over) {
  $('menu').hidden = false; $('resume').hidden = over; $('rematch').hidden = !over
  const w = match.winner
  $('menu-title').textContent = !over ? '一時停止' : w === null ? '引き分け' : `${match.f[w].char.name}の勝ち!`
  $('menu-text').textContent = !over ? '' : w === 0 ? (level < 2 ? '次は相手を強くしてみましょう。' : '一番強い相手に勝ちました。') : w === 1 ? '相手が動いたらガード。ゲージがたまったら必殺技です。' : ''
}
const pause = () => { if (match && match.phase !== 'over' && !paused) { paused = true; menu(false) } }
$('pause').onclick = pause
$('resume').onclick = () => { paused = false; $('menu').hidden = true }
$('rematch').onclick = startMatch
$('quit').onclick = back
document.addEventListener('visibilitychange', () => { if (document.hidden) pause() })
$('fight').addEventListener('contextmenu', (e) => e.preventDefault())

const hud = [...document.querySelectorAll('.side')].map((s) => ({ hp: s.querySelector('.hp'), meter: s.querySelector('.meter'), wins: s.querySelector('.wins') }))
function drawHud() {
  match.f.forEach((f, i) => {
    const h = hud[i], r = f.hp / f.maxHp
    h.hp.firstChild.style.transform = `scaleX(${r})`; h.hp.classList.toggle('low', r < 0.3)
    h.meter.firstChild.style.transform = `scaleX(${f.meter / 100})`; h.meter.classList.toggle('full', f.meter >= 100)
    const w = '★'.repeat(Math.min(2, f.wins)); if (h.wins.textContent !== w) h.wins.textContent = w
  })
  const s = String(Math.max(0, Math.ceil(match.clock / 60))); if ($('clock').textContent !== s) $('clock').textContent = s
  document.querySelector('.special').classList.toggle('ready', match.f[0].meter >= 100)
}

/* 十字の代わりの左右パッド。指をすべらせても切り替わる */
const pad = $('pad')
let padId = null
const steer = (e) => { const r = pad.getBoundingClientRect(); held.dir = e.clientX < r.left + r.width / 2 ? -1 : 1; pad.children[0].className = held.dir < 0 ? 'on' : ''; pad.children[1].className = held.dir > 0 ? 'on' : '' }
pad.addEventListener('pointerdown', (e) => { padId = e.pointerId; pad.setPointerCapture(padId); steer(e) })
pad.addEventListener('pointermove', (e) => { if (e.pointerId === padId) steer(e) })
for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(n, (e) => { if (e.pointerId === padId) { padId = null; held.dir = 0; for (const s of pad.children) s.className = '' } })
for (const b of document.querySelectorAll('.key')) {
  const k = b.dataset.k ?? 'jump'
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); held[k] = pressed[k] = true; b.classList.add('on') })
  for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, () => { held[k] = false; b.classList.remove('on') })
}

/* ---- 時間を進める ---- */
let last = performance.now(), rest = 0
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.1, (now - last) / 1000); last = now
  if (screen === 'home') stand($('hero'), [{ c: lead(), pose: 'idle' }, { c: byId(foe === lead().id ? 'g1' : foe, GUESTS[1]), pose: 'guard' }])
  if (screen === 'make' && draft) {
    const mood = crop.has ? MOODS[Math.floor(now / 1300) % MOODS.length] : 'fine'
    if (mood === 'ouch' && sample.mood !== mood) sample.hit(0.45, -1)
    sample.mood = mood; stand($('preview'), [{ c: draft, mood, feel: sample.step(mood, dt) }])
  }
  if (screen === 'pick') stand($('versus'), [{ c: byId(me, GUESTS[0]) }, { c: byId(foe, GUESTS[0]) }])
  if (screen !== 'fight' || !match) return
  if (!paused) for (rest += dt; rest >= 1 / 60; rest -= 1 / 60) {
    const input = { dir: held.dir, guard: held.guard, jump: held.jump || pressed.jump, punch: pressed.punch, kick: pressed.kick, special: pressed.special }
    Object.assign(pressed, emptyInput())
    const round = match.round
    step(match, [input, brain(match, 1)])
    match.events.forEach(onEvent)
    if (match.round !== round) call(`ラウンド${match.round}`, 60)
    if (callFor > 0 && --callFor === 0) $('call').textContent = ''
  }
  view.draw(match, paused ? 0 : dt); drawHud()
}
await reload().catch(() => { mine = [] })
if (!history.state) history.replaceState({ inside: false }, '')
show(); requestAnimationFrame(frame)
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js')
