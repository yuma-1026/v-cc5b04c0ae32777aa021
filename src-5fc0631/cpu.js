import { MOVES, emptyInput } from './fight.js'
// 相手の強さ。wait: 次に考えるまで / guard: 防ぐ割合 / attack: 攻める割合 / link: つなげる割合
export const LEVELS = [
  { label: 'よわい', wait: 34, guard: 0.1, attack: 0.38, link: 0, special: 0.25 },
  { label: 'ふつう', wait: 20, guard: 0.38, attack: 0.6, link: 0.35, special: 0.55 },
  { label: 'つよい', wait: 10, guard: 0.72, attack: 0.78, link: 0.85, special: 0.9 },
]
export function cpu(level, random = Math.random) {
  const L = LEVELS[level]
  let left = 0, plan = emptyInput(), seen = null, block = 0, linked = false
  return (m, side) => {
    const me = m.f[side], o = m.f[1 - side], d = Math.abs(o.x - me.x), to = o.x >= me.x ? 1 : -1
    const out = { ...plan, punch: false, kick: false, special: false, jump: false }
    const threat = (o.state in MOVES && d < 190) || m.balls.some((s) => s.by !== side && Math.abs(s.x - me.x) < 190)
    if (threat && !seen) { seen = true; if (random() < L.guard) block = 22 } else if (!threat) seen = null
    if (block > 0) { block--; return { ...emptyInput(), guard: true } }
    if (me.hit && ['punch', 'kick'].includes(me.state)) {
      if (!linked) { linked = true; if (random() < L.link) { if (me.meter >= 100) out.special = true; else if (me.state === 'punch') out.kick = true } }
      return out
    }
    linked = false
    if (--left > 0) return out
    left = Math.round(L.wait * (0.6 + random() * 0.8))
    plan = emptyInput()
    const next = emptyInput(), r = random()
    if (o.state === 'down') { plan.dir = d < 150 ? -to : 0; return { ...plan } }
    if (me.meter >= 100 && random() < L.special * 0.5 && (d < 130 || (d < 260 && me.char.special === 'dash') || me.char.special === 'ball')) next.special = true
    else if (d < 100) { if (r < L.attack) next[random() < 0.6 ? 'punch' : 'kick'] = true; else if (r < L.attack + 0.12) plan.dir = -to }
    else if (d < 135) { if (r < L.attack * 0.8) next.kick = true; else plan.dir = to }
    else { plan.dir = r < 0.85 ? to : 0; if (random() < 0.1) next.jump = true }
    return { ...next, dir: plan.dir }
  }
}
