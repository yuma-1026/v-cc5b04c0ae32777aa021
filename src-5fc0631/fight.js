// 対戦の決まりごと。画面には触らず、1回の step が 1/60 秒
export const STAGE = 900
export const ROUND_SECONDS = 60
export const BODIES = {
  normal: { label: 'ふつう', hp: 100, speed: 4.4, power: 1, wide: 1 },
  big: { label: 'がっしり', hp: 103, speed: 3.8, power: 1.02, wide: 1.28 },
  slim: { label: 'すらり', hp: 98, speed: 5, power: 1, wide: 0.82 },
}
export const SPECIALS = {
  ball: { label: '気合い玉', note: '遠くまで飛ばす' },
  dash: { label: '突進', note: '一気に距離をつめる' },
  upper: { label: '昇竜アッパー', note: '跳んだ相手に強い' },
}
// start: 出るまで / active: 当たる間 / end: 全体
export const MOVES = {
  punch: { start: 5, active: 4, end: 18, reach: 88, dmg: 6, stun: 15, push: 5, low: 0, high: 90 },
  kick: { start: 9, active: 5, end: 28, reach: 116, dmg: 9, stun: 21, push: 9, low: 0, high: 90 },
  air: { start: 4, active: 16, end: 40, reach: 92, dmg: 8, stun: 20, push: 6, low: -20, high: 130 },
  ball: { start: 14, active: 0, end: 38, reach: 0, dmg: 18, stun: 30, push: 12, low: 0, high: 90 },
  dash: { start: 9, active: 18, end: 44, reach: 80, dmg: 20, stun: 30, push: 14, low: 0, high: 80 },
  upper: { start: 5, active: 16, end: 50, reach: 84, dmg: 21, stun: 30, push: 9, low: -30, high: 190 },
}
const JUMP = 14.5, GRAVITY = 0.72, NEAR = 84
const isAttack = (f) => f.state in MOVES
export const emptyInput = () => ({ dir: 0, jump: false, guard: false, punch: false, kick: false, special: false })

function fighter(char, side) {
  const body = BODIES[char.body]
  return { char, body, side, wins: 0, maxHp: body.hp, meter: 0, ...fresh(side, body) }
}
const fresh = (side, body) => ({
  hp: body.hp, x: STAGE / 2 + (side ? 130 : -130), y: 0, vx: 0, vy: 0, face: side ? -1 : 1,
  state: 'idle', t: 0, hit: false, stun: 0, safe: 0, want: null, wantFor: 0,
})

export function newMatch(a, b) {
  return { f: [fighter(a, 0), fighter(b, 1)], balls: [], phase: 'ready', t: 0, clock: ROUND_SECONDS * 60, stop: 0, round: 1, winner: null, events: [] }
}
function nextRound(m) {
  for (const f of m.f) Object.assign(f, fresh(f.side, f.body))
  m.balls = []; m.phase = 'ready'; m.t = 0; m.clock = ROUND_SECONDS * 60; m.round++
}
const set = (f, state) => { f.state = state; f.t = 0; f.hit = false }

function strike(m, by, to, move, x, y) {
  const facing = (by.x - to.x) * to.face >= 0
  const guarded = to.state === 'guard' && facing
  const raw = move.dmg * by.body.power
  const dmg = guarded ? raw * 0.15 : raw
  const away = Math.sign(to.x - by.x) || by.face
  to.hp = Math.max(0, to.hp - dmg)
  by.meter = Math.min(100, by.meter + (guarded ? 4 : raw * 1.7))
  to.meter = Math.min(100, to.meter + raw * 1.1)
  to.vx = away * move.push * (guarded ? 0.7 : 1)
  const heavy = move.dmg >= 15
  if (to.hp <= 0) { set(to, 'down'); to.vy = 9; to.vx = away * 7 }
  else if (guarded) { to.stun = 12 }
  else if (heavy || to.y > 0) { set(to, 'down'); to.vy = heavy ? 10 : 6 }
  else { set(to, 'hurt'); to.stun = move.stun }
  m.stop = guarded ? 3 : heavy ? 13 : 7
  m.events.push({ type: 'hit', x, y, guarded, heavy, side: to.side })
}

function act(m, f, o, input) {
  f.t++
  if (f.safe > 0) f.safe--
  for (const k of ['punch', 'kick', 'special']) if (input[k]) { f.want = k; f.wantFor = 9 }
  if (f.wantFor > 0 && --f.wantFor === 0) f.want = null
  if (f.stun > 0) f.stun--
  const ground = f.y <= 0
  const free = ['idle', 'walk', 'guard'].includes(f.state) && !f.stun
  if (free) {
    f.face = o.x >= f.x ? 1 : -1
    if (f.want === 'special' && f.meter < 100) f.want = null
    if (f.want) startMove(m, f)
    else if (input.guard) { if (f.state !== 'guard') set(f, 'guard'); f.vx = 0 }
    else if (input.jump) { set(f, 'jump'); f.vy = JUMP; f.vx = input.dir * f.body.speed * 1.15; m.events.push({ type: 'jump' }) }
    else if (input.dir) { if (f.state !== 'walk') set(f, 'walk'); f.vx = input.dir * f.body.speed * (input.dir === f.face ? 1 : 0.8) }
    else { if (f.state !== 'idle') set(f, 'idle'); f.vx = 0 }
  } else if (f.state === 'jump') {
    if (f.want === 'punch' || f.want === 'kick') { f.want = null; set(f, 'air'); m.events.push({ type: 'swing' }) }
  } else if (isAttack(f)) {
    const mv = MOVES[f.state]
    // 当たったパンチはキックへ、キックは必殺技へつながる
    const link = (f.state === 'punch' && f.want === 'kick') || (['punch', 'kick'].includes(f.state) && f.want === 'special' && f.meter >= 100)
    if (f.hit && link && f.t >= mv.start + mv.active) startMove(m, f)
    else if (f.state === 'dash') f.vx = f.t >= mv.start && f.t < mv.start + mv.active && !f.hit ? f.face * 13 : f.vx * 0.8
    else if (f.state === 'upper') { if (f.t === mv.start) { f.vy = 13; f.vx = f.face * 4 } }
    else if (f.state === 'ball') { f.vx = 0; if (f.t === mv.start) m.balls.push({ x: f.x + f.face * 60, y: 95, v: f.face * 9.5, by: f.side, t: 0 }) }
    else if (f.state !== 'air') f.vx *= 0.7
    if (f.t >= mv.end && (f.y <= 0 || f.state === 'upper')) set(f, f.y > 0 ? 'jump' : 'idle')
  } else if (f.state === 'hurt') {
    f.vx *= 0.86
    if (!f.stun) set(f, 'idle')
  } else if (f.state === 'down') {
    if (ground) f.vx *= 0.8
    if (f.hp > 0 && ground && f.t > 48) { set(f, 'idle'); f.safe = 28; f.vx = 0 }
  }
  if (f.state === 'guard' && f.stun) f.vx *= 0.8
}
function startMove(m, f) {
  let k = f.want
  f.want = null
  if (k === 'special') { k = f.char.special; f.meter = 0; m.events.push({ type: 'special', side: f.side }) }
  else m.events.push({ type: 'swing' })
  set(f, k)
}
function move(f) {
  f.x += f.vx
  if (f.y > 0 || f.vy > 0) {
    f.y += f.vy; f.vy -= GRAVITY
    if (f.y <= 0) { f.y = 0; f.vy = 0; if (f.state === 'jump' || f.state === 'air') set(f, 'idle') }
  }
}
const open = (f) => f.state !== 'down' && !f.safe

export function step(m, inputs) {
  m.events = []
  if (m.stop > 0) {
    m.stop--
    m.f.forEach((f, i) => { for (const k of ['punch', 'kick', 'special']) if (inputs[i][k]) { f.want = k; f.wantFor = 9 } })
    return m
  }
  m.t++
  if (m.phase === 'over') return m
  if (m.phase === 'ready') { if (m.t >= 100) { m.phase = 'fight'; m.t = 0; m.events.push({ type: 'go' }) } return m }
  const live = m.phase === 'fight'
  const none = emptyInput()
  m.f.forEach((f, i) => act(m, f, m.f[1 - i], live ? inputs[i] : none))
  m.f.forEach(move)
  const [a, b] = m.f
  // 重ならないように押し合う
  if (a.state !== 'down' && b.state !== 'down' && Math.abs(a.y - b.y) < 110) {
    const gap = b.x - a.x, over = NEAR - Math.abs(gap)
    if (over > 0) { const s = gap >= 0 ? 1 : -1; a.x -= (s * over) / 2; b.x += (s * over) / 2 }
  }
  for (const f of m.f) f.x = Math.max(45, Math.min(STAGE - 45, f.x))
  if (live) {
    // 同時に当たったら両方に入るよう、先に判定だけ済ませる
    const hits = m.f.filter((f) => {
      const o = m.f[1 - f.side], mv = MOVES[f.state]
      if (!mv || !mv.active || f.hit || !open(o) || f.t < mv.start || f.t >= mv.start + mv.active) return false
      const d = (o.x - f.x) * f.face, dy = o.y - f.y
      return d > -25 && d < mv.reach + 22 && dy >= mv.low - 100 && dy <= mv.high
    }).map((f) => [f, MOVES[f.state]])
    for (const [f, mv] of hits) { f.hit = true; const o = m.f[1 - f.side]; strike(m, f, o, mv, (f.x + o.x) / 2 + f.face * 12, o.y + 115) }
    for (const s of m.balls) {
      s.x += s.v; s.t++
      const o = m.f[1 - s.by]
      if (open(o) && Math.abs(s.x - o.x) < 42 && o.y < 80) { s.gone = true; strike(m, m.f[s.by], o, MOVES.ball, s.x, 105) }
    }
    if (m.balls.length === 2 && m.balls[0].by !== m.balls[1].by && Math.abs(m.balls[0].x - m.balls[1].x) < 40) { m.events.push({ type: 'hit', x: m.balls[0].x, y: 95, guarded: true }); m.balls = [] }
    m.balls = m.balls.filter((s) => !s.gone && s.x > -60 && s.x < STAGE + 60)
    m.clock--
    if (a.hp <= 0 || b.hp <= 0 || m.clock <= 0) {
      const ra = a.hp / a.maxHp, rb = b.hp / b.maxHp
      m.last = ra === rb ? null : ra > rb ? 0 : 1
      if (m.last === null) { a.wins++; b.wins++ } else m.f[m.last].wins++
      m.byTime = a.hp > 0 && b.hp > 0
      m.phase = 'end'; m.t = 0; m.balls = []
      m.events.push({ type: 'ko', byTime: m.byTime })
    }
  } else if (m.phase === 'end') {
    if (m.t === 70 && m.last !== null) { const w = m.f[m.last]; if (w.y <= 0) { set(w, 'win'); w.vx = 0 } }
    if (m.t >= 170) {
      if (a.wins >= 2 || b.wins >= 2) { m.phase = 'over'; m.winner = a.wins === b.wins ? null : a.wins > b.wins ? 0 : 1; m.events.push({ type: 'over' }) }
      else nextRound(m)
    }
  }
  return m
}
