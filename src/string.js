// One string: a chain of points held to a line by weak springs and to each other by its length. It is drawn on a single
// canvas that travels with the page, and nothing runs while it lies still.

const STEP = 1 / 120
const FASTEST = 22      // steps of a point in one 120th of a second
const SLACK = 260       // how many points on either side a hand can draw from
const PAD = 140         // canvas above and below the window, so that fast scrolling never shows an edge

export class Rope {
  constructor(canvas, { still = false } = {}) {
    this.canvas = canvas
    this.g = canvas.getContext('2d')
    this.still = still
    this.firm = 105      // how firmly the string wants back to its line
    this.drag = 5.2      // how quickly it comes to rest
    this.max = 0
    this.count = 0
    this.head = 0
    this.pulses = []
    this.grab = null
    this.awake = false
    this.busy = 0        // work that wants frames until this time
    this.frames = []     // how long the last frames took, for tools/frames
    this.onframe = null
    this.frame = this.frame.bind(this)
  }

  /** `line` from path.js, `scenes` with their colours, `letters` the string passes under. */
  lay(line, scenes, letters = []) {
    const first = !this.line
    this.line = line
    this.scenes = scenes
    this.letters = letters
    if (line.n + 1 > this.max) {
      this.max = line.n + 400
      const old = [this.x, this.y, this.px, this.py]
      ;[this.x, this.y, this.px, this.py, this.hx, this.hy, this.wx, this.wy] = Array.from({ length: 8 }, () => new Float64Array(this.max))
      if (old[0]) { this.x.set(old[0]); this.y.set(old[1]); this.px.set(old[2]); this.py.set(old[3]) }
      this.live = new Uint8Array(this.max)
    }
    if (first) this.count = 0
  }

  size(width, height) {
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    this.vw = width; this.vh = height; this.dpr = dpr
    this.ch = height + PAD * 2
    this.canvas.width = Math.round(width * dpr)
    this.canvas.height = Math.round(this.ch * dpr)
    this.canvas.style.width = `${width}px`
    this.canvas.style.height = `${this.ch}px`
    this.wake()
  }

  wake(ms = 0) {
    this.busy = Math.max(this.busy, performance.now() + ms)
    if (this.awake) return
    this.awake = true
    this.last = performance.now()
    this.debt = 0
    this.calm = 0
    requestAnimationFrame(this.frame)
  }

  /** Sends a tug along the string between two steps of its line. */
  pulse(from, to, ms, size, done) {
    if (this.still) { done?.(); return }
    this.pulses.push({ from, to, ms, size, start: performance.now(), done })
    this.wake(ms)
  }

  /** The steps of the line that lie under each point, counted from the end of the string backwards. */
  #homes(now) {
    const { line, head, count, hx, hy } = this
    const { X, Y, n } = line
    for (let j = 0; j < count; j++) {
      const s = Math.max(0, head - j)
      const i = Math.min(n - 2, Math.floor(s)), f = s - i
      hx[j] = X[i] + (X[i + 1] - X[i]) * f
      hy[j] = Y[i] + (Y[i + 1] - Y[i]) * f
    }
    for (const p of this.pulses) {
      const t = (now - p.start) / p.ms
      const mid = p.from + (p.to - p.from) * Math.min(1, t)
      const from = Math.max(1, Math.floor(head - mid - 40)), to = Math.min(count - 2, Math.ceil(head - mid + 40))
      for (let j = from; j <= to; j++) {
        const d = (head - j - mid) / 11
        const k = Math.exp(-d * d) * p.size * Math.min(1, t * 8, (1 - t) * 8)
        const s = Math.max(0, Math.min(n - 2, Math.round(head - j)))
        const a = Math.max(0, s - 3), b = Math.min(n - 1, s + 3)
        const tx = X[b] - X[a], ty = Y[b] - Y[a], l = Math.hypot(tx, ty) || 1
        hx[j] += -ty / l * k; hy[j] += tx / l * k
      }
    }
    for (let i = this.pulses.length - 1; i >= 0; i--) {
      if (now - this.pulses[i].start >= this.pulses[i].ms) this.pulses.splice(i, 1)[0].done?.()
    }
  }

  /** Puts the end of the string at `head`; `count` points of it are out. Points go with the line, not against it. */
  pull(head, count) {
    if (Math.abs(head - this.head) < 0.001 && count === this.count) return
    const { hx, hy, x, y, px, py } = this
    const old = this.count
    for (let j = 0; j < old; j++) { this.wx[j] = hx[j]; this.wy[j] = hy[j] }
    this.head = head
    this.count = Math.min(count, this.max)
    this.#homes(performance.now())
    for (let j = 0; j < this.count; j++) {
      if (j >= old) { x[j] = px[j] = hx[j]; y[j] = py[j] = hy[j]; continue }
      const dx = hx[j] - this.wx[j], dy = hy[j] - this.wy[j]
      if (Math.abs(dx) + Math.abs(dy) > 160) { x[j] = px[j] = hx[j]; y[j] = py[j] = hy[j]; continue }
      x[j] += dx; y[j] += dy
      // It hangs back a little, so that being pulled is something you can see.
      px[j] += dx * 1.012; py[j] += dy * 1.012
    }
    this.wake()
  }

  /** After the line itself has moved: the string finds its new place by itself. */
  settle() { this.#homes(performance.now()); this.wake(200) }

  snap() {
    this.#homes(performance.now())
    for (let j = 0; j < this.count; j++) { this.x[j] = this.px[j] = this.hx[j]; this.y[j] = this.py[j] = this.hy[j] }
    this.wake()
  }

  near(x, y, reach) {
    let best = -1, dist = 1e9
    for (let j = 0; j < this.count; j++) {
      const dx = this.x[j] - x, dy = this.y[j] - y
      const d = Math.hypot(dx, dy) - this.#wide(j) / 2
      if (d < dist) { dist = d; best = j }
    }
    return dist <= reach ? best : -1
  }

  hold(j, x, y) { this.grab = { j, x, y }; this.wake() }
  move(x, y) { if (this.grab) { this.grab.x = x; this.grab.y = y; this.wake() } }
  drop() { this.grab = null; this.wake() }

  #wide(j) { return this.line.W[Math.max(0, Math.min(this.line.n - 1, Math.round(this.head - j)))] }

  #move(top, bottom) {
    const { x, y, px, py, hx, hy, count, grab, live } = this
    const damp = Math.exp(-(grab ? this.drag * 1.8 : this.drag) * STEP), dt2 = STEP * STEP
    let speed = 0, hand = null
    if (grab) {
      // Near its place the string follows the hand; further out it pulls back.
      const dx = grab.x - hx[grab.j], dy = grab.y - hy[grab.j], d = Math.hypot(dx, dy) || 1, free = this.vh * 0.34
      const far = d <= free ? 1 : (free + (d - free) * 0.55) / d
      hand = [hx[grab.j] + dx * far, hy[grab.j] + dy * far]
    }
    for (let j = 0; j < count; j++) {
      const on = (hy[j] > top && hy[j] < bottom) || (grab && Math.abs(j - grab.j) < SLACK)
      live[j] = on ? 1 : 0
      if (!on) { x[j] = px[j] = hx[j]; y[j] = py[j] = hy[j]; continue }
      let k = this.firm
      if (grab) { const d = (j - grab.j) / 46; k *= 1 - 0.8 * Math.exp(-d * d) }
      let vx = (x[j] - px[j]) * damp, vy = (y[j] - py[j]) * damp
      const v = Math.hypot(vx, vy)
      if (v > FASTEST) { vx *= FASTEST / v; vy *= FASTEST / v }
      px[j] = x[j]; py[j] = y[j]
      x[j] += vx + (hx[j] - x[j]) * k * dt2
      y[j] += vy + (hy[j] - y[j]) * k * dt2
      if (v > speed) speed = v
    }
    // Two neighbours may come closer, but never go further apart than the string is long.
    const tie = (a, b, wa, wb) => {
      const rest = Math.hypot(hx[b] - hx[a], hy[b] - hy[a]) * 1.02
      const dx = x[b] - x[a], dy = y[b] - y[a], d = Math.hypot(dx, dy)
      if (d <= rest || d < 1e-6) return
      const f = (d - rest) / d
      x[a] += dx * f * wa; y[a] += dy * f * wa
      x[b] -= dx * f * wb; y[b] -= dy * f * wb
    }
    const g = grab ? grab.j : -1
    for (let round = grab ? 10 : 3; round > 0; round--) {
      if (grab) {
        x[g] = hand[0]; y[g] = hand[1]
        for (let j = g; j < count - 1 && j < g + SLACK; j++) if (live[j] && live[j + 1]) tie(j, j + 1, j === g ? 0 : 0.5, j === g ? 1 : 0.5)
        for (let j = g; j > 0 && j > g - SLACK; j--) if (live[j] && live[j - 1]) tie(j, j - 1, j === g ? 0 : 0.5, j === g ? 1 : 0.5)
      } else {
        for (let j = 0; j < count - 1; j++) if (live[j] && live[j + 1]) tie(j, j + 1, 0.5, 0.5)
        for (let j = count - 1; j > 0; j--) if (live[j] && live[j - 1]) tie(j, j - 1, 0.5, 0.5)
      }
    }
    if (grab) { x[g] = hand[0]; y[g] = hand[1] }
    return speed
  }

  frame(now) {
    const begun = performance.now()
    const top = window.scrollY - PAD, bottom = window.scrollY + this.vh + PAD
    this.onframe?.(now)
    this.#homes(now)
    let speed = 0, idle = false
    if (this.still) {
      for (let j = 0; j < this.count; j++) { this.x[j] = this.hx[j]; this.y[j] = this.hy[j] }
    } else {
      this.debt = Math.min(this.debt + (now - this.last) / 1000, STEP * 6)
      idle = this.debt < STEP   // on a fast screen some frames come between two steps and say nothing about rest
      while (this.debt >= STEP) { speed = Math.max(speed, this.#move(top - 200, bottom + 200)); this.debt -= STEP }
    }
    this.last = now
    this.draw()
    this.frames.push(performance.now() - begun)
    if (this.frames.length > 600) this.frames.shift()
    if (!idle) this.calm = speed < 0.02 ? this.calm + 1 : 0
    if (this.calm > 8 && now > this.busy && !this.pulses.length && !this.grab) { this.awake = false; return }
    requestAnimationFrame(this.frame)
  }

  draw() {
    const { g, dpr, line, count, y, head } = this
    if (!line) return
    const top = Math.max(0, Math.min(window.scrollY - PAD, document.documentElement.scrollHeight - this.ch))
    this.canvas.style.transform = `translate3d(0,${top}px,0)`
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, this.canvas.width, this.canvas.height)
    if (!count) return
    // Runs of points that can be seen, from the oldest to the end.
    const lo = top - 60, hi = top + this.ch + 60
    const runs = []
    let from = -1
    for (let j = count - 1; j >= 0; j--) {
      const seen = y[j] > lo && y[j] < hi
      if (seen && from < 0) from = j
      if (from >= 0 && (!seen || j === 0)) { runs.push([Math.min(count - 1, from + 1), j]); from = -1 }
    }
    const shown = this.scenes.filter((s) => s.bottom > top && s.top < top + this.ch)
    const seen = (a) => { const j = Math.round(head - a); return j >= 0 && j < count && y[j] > lo && y[j] < hi }
    const overs = line.over.filter((o) => (o.knot ? o.knot.tied > 0.62 : true) && seen((o.a + o.b) / 2))
    for (const s of shown) {
      g.setTransform(dpr, 0, 0, dpr, 0, -top * dpr)
      g.save()
      g.beginPath(); g.rect(0, s.top, this.vw, s.bottom - s.top); g.clip()
      g.lineJoin = 'round'
      for (const [a, b] of runs) { this.#stroke(a, b, s, 0) ; this.#twist(a, b, s, true) }
      for (const o of overs) {
        const a = Math.min(count - 1, Math.round(head - o.a)), b = Math.max(0, Math.round(head - o.b))
        if (a <= b) continue
        g.globalCompositeOperation = 'destination-out'
        this.#stroke(a, b, s, Math.max(3.5, Math.min(6, this.#wide(b) * 0.2)))
        g.globalCompositeOperation = 'source-over'
        const past = o.knot ? 4 : 1
        this.#stroke(Math.min(count - 1, a + past), Math.max(0, b - past), s, 0)
        this.#twist(Math.min(count - 1, a + past), Math.max(0, b - past), s, false)
      }
      g.restore()
    }
    g.setTransform(dpr, 0, 0, dpr, 0, -top * dpr)
    g.globalCompositeOperation = 'destination-out'
    for (const l of this.letters) {
      if (l.y + 400 < top || l.y - 400 > top + this.ch) continue
      g.save()
      g.beginPath(); g.rect(l.clip[0], l.clip[1], l.clip[2], l.clip[3]); g.clip()
      g.font = l.font
      g.fillText(l.text, l.x, l.y)
      g.restore()
    }
    g.globalCompositeOperation = 'source-over'
  }

  #stroke(a, b, scene, more) {
    const { g, x, y } = this
    g.strokeStyle = more ? '#000' : scene.string
    g.lineCap = more ? 'butt' : 'round'
    let j = a
    while (j > b) {
      const w = this.#wide(j)
      g.lineWidth = w + more * 2
      g.beginPath()
      g.moveTo(x[j], y[j])
      let k = j
      while (k > b && Math.abs(this.#wide(k) - w) < 0.5) {
        k--
        if (k > b) g.quadraticCurveTo(x[k], y[k], (x[k] + x[k - 1]) / 2, (y[k] + y[k - 1]) / 2)
        else g.lineTo(x[k], y[k])
      }
      g.stroke()
      j = k
    }
  }

  /** The turns of the string, which show it being pulled along. */
  #twist(a, b, scene, skip) {
    const { g, x, y, head, line } = this
    g.strokeStyle = scene.twist
    g.lineCap = 'round'
    let width = 0
    g.beginPath()
    for (let j = a - 1; j > b; j--) {
      const at = Math.round(head - j)
      const w = this.#wide(j)
      const dense = line.dens[at]
      if (j % (dense > 1 ? 10 : Math.max(2, Math.round(w * 0.42 / line.step))) !== 0) continue
      if (skip && line.hide[at]) continue
      if (Math.abs(w - width) > 1.5) {
        if (width) g.stroke()
        width = w
        g.lineWidth = Math.max(1.2, w * 0.1)
        g.beginPath()
      }
      let tx = x[j - 1] - x[j + 1], ty = y[j - 1] - y[j + 1]
      const l = Math.hypot(tx, ty)
      if (l < (dense > 1 ? 0.5 : line.step * 1.2)) continue   // where it folds back
      tx *= w / l; ty *= w / l
      const nx = -ty, ny = tx
      g.moveTo(x[j] - nx * 0.4 - tx * 0.3, y[j] - ny * 0.4 - ty * 0.3)
      g.bezierCurveTo(x[j] - nx * 0.1 - tx * 0.22, y[j] - ny * 0.1 - ty * 0.22, x[j] + nx * 0.1 + tx * 0.22, y[j] + ny * 0.1 + ty * 0.22, x[j] + nx * 0.4 + tx * 0.3, y[j] + ny * 0.4 + ty * 0.3)
    }
    if (width) g.stroke()
  }
}
