// Builds the line the string lies on: a smooth curve through points, cut into even steps.

const TAU = Math.PI * 2

/** Points along an SVG path that uses only absolute M and C. */
export function fromSvg(d, step = 6) {
  const out = []
  let x = 0, y = 0
  for (const [, cmd, nums] of d.matchAll(/([MC])([^MC]*)/g)) {
    const v = nums.trim().split(/[\s,]+/).map(Number)
    if (cmd === 'M') { [x, y] = v; out.push([x, y]); continue }
    const [a, b, c, e, f, g] = v
    const n = Math.max(2, Math.ceil((Math.hypot(a - x, b - y) + Math.hypot(c - a, e - b) + Math.hypot(f - c, g - e)) / step))
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t
      out.push([
        u * u * u * x + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * f,
        u * u * u * y + 3 * u * u * t * b + 3 * u * t * t * e + t * t * t * g
      ])
    }
    x = f; y = g
  }
  return out
}

// An overhand knot, laid flat: it goes in at the left, around like a pretzel, and out at the right.
const KNOT = [[-3, 0.1], [-1.9, 0.12], [-1.15, 0.1], [-0.5, -0.1], [0, -0.42], [0.5, -0.82], [1, -0.92], [1.36, -0.5], [1.22, 0.2],
  [0.75, 0.78], [0, 1], [-0.75, 0.78], [-1.22, 0.2], [-1.36, -0.5], [-1, -0.92], [-0.5, -0.82], [0, -0.42], [0.5, -0.1], [1.15, 0.1], [1.9, 0.12], [3, 0.1]]

function catmull(p0, p1, p2, p3, t) {
  // Centripetal, so that it neither overshoots nor loops where points are uneven.
  const d1 = Math.max(1e-4, Math.sqrt(Math.hypot(p1[0] - p0[0], p1[1] - p0[1])))
  const d2 = Math.max(1e-4, Math.sqrt(Math.hypot(p2[0] - p1[0], p2[1] - p1[1])))
  const d3 = Math.max(1e-4, Math.sqrt(Math.hypot(p3[0] - p2[0], p3[1] - p2[1])))
  const out = [0, 0]
  const t2 = t * t, t3 = t2 * t
  for (let k = 0; k < 2; k++) {
    const m1 = d2 * ((p1[k] - p0[k]) / d1 - (p2[k] - p0[k]) / (d1 + d2) + (p2[k] - p1[k]) / d2)
    const m2 = d2 * ((p2[k] - p1[k]) / d2 - (p3[k] - p1[k]) / (d2 + d3) + (p3[k] - p2[k]) / d3)
    out[k] = (2 * t3 - 3 * t2 + 1) * p1[k] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * p2[k] + (t3 - t2) * m2
  }
  return out
}

function spline(pts, per) {
  const out = []
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i - 1] ?? pts[i], b = pts[i], c = pts[i + 1], d = pts[i + 2] ?? c
    for (let j = 0; j < per; j++) out.push(catmull(a, b, c, d, j / per))
  }
  out.push(pts[pts.length - 1].slice(0, 2))
  return out
}

let over
const knotLine = (() => {
  const raw = spline(KNOT, 12)
  const len = [0]
  for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]))
  const total = len[len.length - 1]
  // Where it passes over itself: every other crossing, or it would not hold.
  over = [2, 8, 16].map((i) => [(len[i * 12] - 0.62) / total, (len[i * 12] + 0.62) / total])
  return (u) => {
    const want = Math.min(1, Math.max(0, u)) * total
    let i = 1
    while (i < raw.length - 1 && len[i] < want) i++
    const f = (want - len[i - 1]) / (len[i] - len[i - 1] || 1)
    return [raw[i - 1][0] + (raw[i][0] - raw[i - 1][0]) * f, raw[i - 1][1] + (raw[i][1] - raw[i - 1][1]) * f]
  }
})()

const ease = (t) => t * t * (3 - 2 * t)

export class Line {
  constructor(step) {
    this.step = step
    this.raw = []       // [x, y, width, density]
    this.names = {}
    this.knots = []
    this.w = 16
    this.dense = 1
  }

  width(w) { this.w = w; return this }

  to(...pts) {
    for (const p of pts) this.raw.push([p[0], p[1], this.w, this.dense])
    return this
  }

  /** Part of an ellipse, from one angle to another, in turns (0 is right, 0.25 is down). */
  arc(cx, cy, rx, ry, from, to, tilt = 0) {
    const n = Math.max(3, Math.ceil(Math.abs(to - from) * 14))
    const c = Math.cos(tilt * TAU), s = Math.sin(tilt * TAU)
    for (let i = 0; i <= n; i++) {
      const a = (from + (to - from) * i / n) * TAU
      const x = Math.cos(a) * rx, y = Math.sin(a) * ry
      this.to([cx + x * c - y * s, cy + x * s + y * c])
    }
    return this
  }

  mark(name) { this.names[name] = this.raw.length - 1; return this }

  /** A place for a knot. `dir` is the way the string runs there, `half` how much of it the knot may use. */
  knot(name, x, y, dir, half, size, tied) {
    const c = Math.cos(dir * TAU), s = Math.sin(dir * TAU)
    this.to([x - c * half, y - s * half])
    const a = this.raw.length - 1
    this.dense = 5
    this.raw[a][3] = 5
    this.to([x, y])
    this.dense = 1
    this.to([x + c * half, y + s * half])
    this.knots.push({ name, x, y, c, s, half, size, tied, rawA: a, rawB: a + 2 })
    return this
  }

  /** Cuts the curve into steps and works out where it crosses itself. */
  build(sections) {
    const { raw, step } = this
    const X = [], Y = [], W = [], D = [], at = new Array(raw.length).fill(0)
    let left = 0
    for (let i = 0; i < raw.length - 1; i++) {
      const a = raw[i - 1] ?? raw[i], b = raw[i], c = raw[i + 1], d = raw[i + 2] ?? c
      const ds = step / b[3]
      const n = Math.max(1, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / Math.min(4, ds)))
      if (i === 0) { X.push(b[0]); Y.push(b[1]); W.push(b[2]); D.push(b[3]) }
      at[i] = X.length - 1
      let px = b[0], py = b[1]
      for (let j = 1; j <= n; j++) {
        const [x, y] = catmull(a, b, c, d, j / n)
        const seg = Math.hypot(x - px, y - py)
        let pos = ds - left
        while (pos <= seg) {
          const f = pos / seg
          X.push(px + (x - px) * f); Y.push(py + (y - py) * f); W.push(b[2] + (c[2] - b[2]) * (j / n)); D.push(b[3])
          pos += ds
        }
        left = seg - (pos - ds)
        px = x; py = y
      }
      if (left >= ds) left = 0
    }
    at[raw.length - 1] = X.length - 1
    this.n = X.length
    this.X = Float32Array.from(X); this.Y = Float32Array.from(Y); this.W = Float32Array.from(W); this.dens = Uint8Array.from(D)
    this.at = Object.fromEntries(Object.entries(this.names).map(([k, i]) => [k, at[i]]))
    this.over = []
    this.hide = new Uint8Array(this.n)
    for (const k of this.knots) {
      k.a = at[k.rawA]; k.b = at[k.rawB]
      for (const [f, t] of over) this.over.push({ a: Math.round(k.a + (k.b - k.a) * f), b: Math.round(k.a + (k.b - k.a) * t), knot: k })
      this.tie(k, k.tied)
    }
    this.#cross()
    this.#pace(sections)
    return this
  }

  /** Lays a knot's piece of string: 0 is straight, 1 is tied and pulled tight. */
  tie(k, how) {
    k.tied = how
    const n = k.b - k.a
    const curl = ease(Math.min(1, how / 0.62))
    const pull = ease(Math.max(0, (how - 0.5) / 0.5))
    const q = k.size * (1.9 - 0.9 * pull)
    for (let i = 0; i <= n; i++) {
      const u = i / n
      const flat = (u * 2 - 1) * k.half
      const [kx, ky] = knotLine(u)
      // The two ends of the knot reach out to where the string goes on.
      const reach = Math.max(0, (Math.abs(kx) - 1.9) / 1.1)
      const tx = kx * q + Math.sign(kx) * reach * (k.half - 3 * q)
      const ty = ky * q * (1 - reach)
      const lx = flat + (tx - flat) * curl, ly = ty * curl
      this.X[k.a + i] = k.x + lx * k.c - ly * k.s
      this.Y[k.a + i] = k.y + lx * k.s + ly * k.c
    }
  }

  #cross() {
    const { X, Y, W, n } = this
    const cell = 48, grid = new Map()
    const inKnot = new Uint8Array(n)
    for (const k of this.knots) for (let i = k.a - 2; i <= k.b + 2; i++) if (i >= 0 && i < n) inKnot[i] = 1
    let last = -99
    for (let i = 0; i < n - 1; i++) {
      if (inKnot[i]) continue
      const key = `${Math.floor(X[i] / cell)},${Math.floor(Y[i] / cell)}`
      const gx = Math.floor(X[i] / cell), gy = Math.floor(Y[i] / cell)
      let hit = false
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        for (const j of grid.get(`${gx + a},${gy + b}`) ?? []) {
          if (i - j < 6) continue
          const d = Math.hypot(X[i] - X[j], Y[i] - Y[j])
          if (d < W[i] * 0.55) this.hide[j] = 1
          if (hit || i - last < 5) continue
          const ax = X[i + 1] - X[i], ay = Y[i + 1] - Y[i], bx = X[j + 1] - X[j], by = Y[j + 1] - Y[j]
          const cr = ax * by - ay * bx
          if (Math.abs(cr) < 0.42 * Math.hypot(ax, ay) * Math.hypot(bx, by)) continue
          const t = ((X[j] - X[i]) * by - (Y[j] - Y[i]) * bx) / cr
          const u = ((X[j] - X[i]) * ay - (Y[j] - Y[i]) * ax) / cr
          if (t < 0 || t > 1 || u < 0 || u > 1) continue
          const sin = Math.abs(cr) / (Math.hypot(ax, ay) * Math.hypot(bx, by))
          const reach = Math.ceil((W[i] * 0.5 / sin + 8) / this.step)
          this.over.push({ a: Math.max(0, i - reach), b: Math.min(n - 1, i + 1 + reach) })
          hit = true; last = i
        }
      }
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push(i)
    }
  }

  /** When the end of the string gets to each step: at about its own height, a little slower where it runs sideways. */
  #pace(sections) {
    const { X, Y, n } = this
    const T = this.T = new Float32Array(n)
    let i = 0
    for (const s of sections) {
      const from = i
      let run = 0, deep = s.top
      const part = []
      const stop = s === sections[sections.length - 1] ? n : (this.at[s.name] ?? n - 1) + 1
      for (; i < stop; i++) {
        const d = i ? Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]) : 0
        run += Math.max(0, Y[i] - deep) + d * s.slow
        deep = Math.max(deep, Y[i])
        part.push(run)
      }
      for (let k = 0; k < part.length; k++) T[from + k] = s.top + (s.bottom - s.top) * (part[k] / (run || 1))
    }
  }

  /** The step the end of the string has reached when the reader is at height t. */
  find(t) {
    const { T, n } = this
    if (t <= T[0]) return 0
    if (t >= T[n - 1]) return n - 1
    let a = 0, b = n - 1
    while (b - a > 1) { const m = (a + b) >> 1; if (T[m] <= t) a = m; else b = m }
    return a + (t - T[a]) / (T[b] - T[a] || 1)
  }

  /**
   * Where the end of the string belongs when the reader sees down to `depth`. The name at the top is always written to
   * its last letter, also in a window lower than the word, such as a small phone on its side.
   */
  goal(depth) { return Math.max(this.at.word ?? 0, this.find(depth)) }
}
