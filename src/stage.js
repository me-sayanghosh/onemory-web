// Puts the string on a page: measures the page, lets the end of the string follow the reader, and lets go of the work
// when nothing moves.
import { Rope } from './string.js'
import { hands } from './hands.js'

const root = document.documentElement
const clamp = (v) => Math.min(1, Math.max(0, v))
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v) }

/**
 * `route` measures the page and returns the line and its scenes. `write` is how long the first part takes to be
 * written, `ahead` how far down the window the end of the string is once the reader is under way.
 */
export async function stage({ route, write = 1900, ahead = 0.78, first = 1.05, tune = {} }) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const rope = Object.assign(new Rope(document.getElementById('string'), { still }), tune)
  let line, deep, start = 0, written = 1, end = 0, pageEnd = 1, begun = 0

  function reach(y) {
    const vh = rope.vh
    const part = first + (ahead - first) * smooth(y / (vh * 0.8))
    return y + vh * (part + (1.02 - part) * smooth((y - (pageEnd - vh * 0.7)) / (vh * 0.7)))
  }

  function measure() {
    const vw = root.clientWidth, vh = window.innerHeight
    if (vw !== rope.vw || vh > (rope.vh ?? 0) || vh < rope.vh * 0.8) rope.size(vw, vh)
    const made = route()
    // Someone who chose the colours of everything gets the string in the colour of their text.
    if (matchMedia('(forced-colors: active)').matches) {
      const { color, backgroundColor } = getComputedStyle(document.body)
      for (const s of made.scenes) { s.string = color; s.twist = backgroundColor }
    }
    line = made.line
    rope.lay(line, made.scenes, made.letters)
    deep = new Float32Array(line.n)
    for (let i = 0, m = -1e9; i < line.n; i++) deep[i] = m = Math.max(m, line.Y[i])
    pageEnd = Math.max(1, root.scrollHeight - vh)
    start = Math.floor(line.find(reach(0)))
  }

  /** The first step of the string that is still worth drawing. */
  function firstSeen(top) {
    let a = 0, b = line.n - 1
    while (a < b) { const m = (a + b) >> 1; if (deep[m] > top) b = m; else a = m + 1 }
    return a
  }

  function lay(dt) {
    if (still) { rope.pull(line.n - 1, line.n); return }
    const want = line.find(reach(window.scrollY))
    if (written < 1) {
      written = clamp((performance.now() - begun) / write)
      const t = written, k = t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2
      end = start * k
      rope.busy = performance.now() + 100
    } else {
      const d = want - end
      end = Math.abs(d) < 0.05 ? want : end + d * (1 - Math.exp(-dt * 11))
      if (end !== want) rope.busy = performance.now() + 50
    }
    const tail = Math.max(0, Math.min(end - start, firstSeen(window.scrollY - 420)))
    rope.pull(Math.max(1, end), Math.floor(end - tail) + 1)
  }

  let last = performance.now()
  rope.onframe = (t) => { lay(Math.min(0.05, (t - last) / 1000)); last = t }

  function again() {
    measure()
    if (written >= 1) { end = line.find(reach(window.scrollY)); lay(0) }
    rope.snap()
  }

  /** The words moved a little, or the string goes another way: it swings over by itself. */
  function changed() {
    measure()
    end = line.find(reach(window.scrollY))
    lay(0)
    rope.settle()
    rope.wake(400)
  }

  await document.fonts.load('800 40px Onest').catch(() => {})
  measure()
  if (!still && write && window.scrollY < 40) { written = 0; begun = performance.now() + 150 } else end = line.find(reach(window.scrollY))
  root.classList.add('strung')
  measure()
  lay(0); rope.snap()
  addEventListener('scroll', () => rope.wake(), { passive: true })
  let wide = root.clientWidth, high = window.innerHeight, wait = 0
  const look = () => { clearTimeout(wait); wait = setTimeout(() => { wide = root.clientWidth; high = window.innerHeight; again() }, 60) }
  addEventListener('resize', () => { if (root.clientWidth !== wide || Math.abs(window.innerHeight - high) > 130) look() })
  let tall = document.body.offsetHeight
  new ResizeObserver(() => { const h = document.body.offsetHeight; if (h !== tall) { tall = h; changed() } }).observe(document.body)
  document.fonts.ready.then(look)
  if (!still) hands(rope)
  // For measuring, from a console or a test.
  window.string = rope
  return { rope, still, changed, line: () => line }
}
