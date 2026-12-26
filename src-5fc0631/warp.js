// 写真の顔をゴムのように動かす。けがには見せず、ギャグの変形だけにする
const N = 144, EYE = [0.32, -0.04], MOUTH = 0.53
/** 表情ごとの目標。ouch: 痛がる / tired: へばる / ko: 目が回る / win: 笑う */
export const FACES = {
  fine: { ouch: 0, tired: 0, ko: 0, win: 0 }, sweat: { ouch: 0, tired: 0.3, ko: 0, win: 0 }, hard: { ouch: 0, tired: 0.65, ko: 0, win: 0 },
  limit: { ouch: 0, tired: 1, ko: 0, win: 0 }, ouch: { ouch: 1, tired: 0.3, ko: 0, win: 0 }, ko: { ouch: 0.2, tired: 0.8, ko: 1, win: 0 }, win: { ouch: 0, tired: 0, ko: 0, win: 1 },
}
/** なめらかに変わる顔の状態。hit で殴られた勢いが入り、ばねのように戻る */
export function makeFace() {
  return {
    ouch: 0, tired: 0, ko: 0, win: 0, push: 0, speed: 0, side: 1,
    hit(power, side) { this.side = side; this.speed = power },
    step(mood, dt) {
      const t = FACES[mood], n = Math.max(1, Math.round(dt * 60))
      for (let i = 0; i < n; i++) {
        this.ouch += (t.ouch - this.ouch) * 0.4
        for (const k of ['tired', 'ko', 'win']) this[k] += (t[k] - this[k]) * 0.12
        this.speed += -this.push * 0.16; this.speed *= 0.86; this.push += this.speed
      }
      return this
    },
  }
}
const cache = new WeakMap()
function sheet(img) {
  let s = cache.get(img)
  if (!s) {
    const from = document.createElement('canvas'), to = document.createElement('canvas')
    from.width = from.height = to.width = to.height = N
    const f = from.getContext('2d', { willReadFrequently: true }); f.drawImage(img, 0, 0, N, N)
    const t = to.getContext('2d'); s = { src: f.getImageData(0, 0, N, N).data, out: t.createImageData(N, N), t, to }
    cache.set(img, s)
  }
  return s
}
/** 変形した顔の絵を返す。何も起きていなければ元の写真のまま */
export function warp(img, a, time) {
  const { ouch, tired, ko, win, side } = a, push = Math.max(-1, Math.min(1, a.push))
  if (ouch + tired + ko + win + Math.abs(push) < 0.03) return img
  const { src, out, t, to } = sheet(img), d = out.data
  // 顔色。へばると赤く、限界では漫画のようにおでこから青くなる
  const pale = Math.max(0, tired - 0.7) * 3.3 * (1 - ko), hot = Math.min(0.65, tired) * 0.2 * (1 - pale) + ouch * 0.12
  const lid = ouch * 2.6 + tired * 0.6 + win * 0.9, open = ouch * 1.3 + tired * 0.35 + ko * 0.8 + win * 0.6
  for (let y = 0, o = 0; y < N; y++) {
    const v0 = (y / N) * 2 - 1
    const blue = pale * Math.max(0, Math.min(0.72, 0.35 - v0 * 0.75)), keep = 1 - blue, addR = 70 * blue, addG = 140 * blue, addB = 245 * blue
    const R = (1 + hot * 0.4) * keep, G = (1 - hot) * keep, B = (1 - hot) * keep
    const wave = tired * 0.055 * Math.sin(v0 * 6 + time * 7) + push * 0.05 * Math.sin(v0 * 11 - time * 34)
    const bend = side * push * 0.42 * Math.exp(-(v0 - 0.2) * (v0 - 0.2) * 2.6)
    for (let x = 0; x < N; x++, o += 4) {
      let u = (x / N) * 2 - 1, v = v0
      // 殴られた側から押されて、反対側へ流れる
      u -= bend + wave
      // 目が回るうずまき
      if (ko > 0.02) { const r = Math.sqrt(u * u + v * v); if (r < 1) { const q = ko * (0.75 + 0.35 * Math.sin(time * 4)) * (1 - r) * (1 - r) * 2.1, cs = Math.cos(q), sn = Math.sin(q), w = u; u = w * cs - v * sn; v = w * sn + v * cs } }
      // 目はぎゅっとつぶり、口は開く
      const ex = Math.abs(u) - EYE[0], ey = v - EYE[1], e = Math.exp(-(ex * ex * 16 + ey * ey * 26)); v += ey * lid * e
      const my = v - MOUTH, m = Math.exp(-(u * u * 7 + my * my * 9)); v -= my * (open / (1 + open)) * m; u -= u * (win * 0.5 - ouch * 0.3) * m
      // 口のはしは、へばると下がり、勝つと上がる
      v += (win * 1.5 - tired * 0.5) * u * u * m
      const fx = Math.max(0, Math.min(N - 1.001, ((u + 1) / 2) * N)), fy = Math.max(0, Math.min(N - 1.001, ((v + 1) / 2) * N))
      const ix = fx | 0, iy = fy | 0, kx = fx - ix, ky = fy - iy, p = (iy * N + ix) * 4, px = ix < N - 1 ? 4 : 0, py = iy < N - 1 ? N * 4 : 0
      const w00 = (1 - kx) * (1 - ky), w10 = kx * (1 - ky), w01 = (1 - kx) * ky, w11 = kx * ky
      d[o] = (src[p] * w00 + src[p + px] * w10 + src[p + py] * w01 + src[p + px + py] * w11) * R + addR
      d[o + 1] = (src[p + 1] * w00 + src[p + px + 1] * w10 + src[p + py + 1] * w01 + src[p + px + py + 1] * w11) * G + addG
      d[o + 2] = (src[p + 2] * w00 + src[p + px + 2] * w10 + src[p + py + 2] * w01 + src[p + px + py + 2] * w11) * B + addB
      d[o + 3] = 255
    }
  }
  t.putImageData(out, 0, 0)
  return to
}
