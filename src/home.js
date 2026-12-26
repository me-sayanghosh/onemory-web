import { Rope } from './string.js'
import { route } from './route.js'
import { demo } from './demo.js'

const root = document.documentElement
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const canvas = document.getElementById('string')
const rope = new Rope(canvas, { still })
const state = { yours: null, undone: false }
const undo = document.getElementById('undo'), now = document.getElementById('now')

let line, scenes, deep, start = 0, written = 1, end = 0, pageEnd = 1
let intro = 0

const clamp = (v) => Math.min(1, Math.max(0, v))
const smooth = (v) => { v = clamp(v); return v * v * (3 - 2 * v) }

/** How far down the page the end of the string is: just out of sight at first, then a little ahead of the reader. */
function reach(y) {
  const vh = rope.vh
  const part = 1.05 - 0.27 * smooth(y / (vh * 0.8))
  return y + vh * (part + (1.02 - part) * smooth((y - (pageEnd - vh * 0.7)) / (vh * 0.7)))
}

function measure() {
  const vw = root.clientWidth, vh = window.innerHeight
  if (vw !== rope.vw || vh > (rope.vh ?? 0) || vh < rope.vh * 0.8) rope.size(vw, vh)
  const made = route(state)
  line = made.line; scenes = made.scenes
  rope.lay(line, scenes, made.letters)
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
    written = clamp((performance.now() - intro) / 1900)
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

function changed() {
  // The words moved a little or the string goes another way: it swings over by itself.
  measure()
  end = line.find(reach(window.scrollY))
  lay(0)
  rope.settle()
  rope.wake(400)
}

undo.addEventListener('click', () => {
  state.undone = !state.undone
  undo.textContent = state.undone ? 'Put it back' : 'Undo'
  now.textContent = state.undone ? 'Friday again.' : 'Tuesday it is.'
  for (const [id, off] of [['v1', !state.undone], ['v2', state.undone]]) {
    const el = document.getElementById(id)
    el.parentElement.setAttribute('aria-label', `${el.textContent} ${off ? 'Crossed out.' : 'This is what counts.'}`)
  }
  changed()
})

// Taking hold of the string.
let hold = null
const busy = (el) => el.closest?.('a, button, textarea, input, label, summary')
const hit = (e, more) => (busy(e.target) ? -1 : rope.near(e.clientX, e.clientY + window.scrollY, more))

if (!still) {
  let asked = false, over = null
  addEventListener('pointermove', (e) => {
    if (hold && e.pointerId === hold.id) { rope.move(e.clientX, e.clientY + window.scrollY); return }
    if (e.pointerType !== 'mouse') return
    over = e
    if (asked) return
    asked = true
    requestAnimationFrame(() => { asked = false; if (!hold) root.classList.toggle('near', hit(over, 9) >= 0) })
  }, { passive: true })
  addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'touch' || e.button !== 0) return
    const j = hit(e, 12)
    if (j < 0) return
    e.preventDefault()
    hold = { id: e.pointerId }
    root.classList.add('held')
    rope.hold(j, e.clientX, e.clientY + window.scrollY)
  })
  const let_go = (e) => { if (hold && (e.pointerId === hold.id || e.type === 'blur')) { hold = null; root.classList.remove('held'); rope.drop() } }
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, let_go)
  addEventListener('blur', let_go)

  // On a touch screen a finger on the word pulls it. Further down, a finger that goes up or down still scrolls the page.
  let finger = null
  addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) return
    const t = e.changedTouches[0]
    if (busy(e.target)) return
    const j = rope.near(t.clientX, t.clientY + window.scrollY, 12)
    if (j < 0) return
    finger = { id: t.identifier, x: t.clientX, y: t.clientY, j, sure: false }
  }, { passive: true })
  addEventListener('touchmove', (e) => {
    if (!finger) return
    const t = [...e.changedTouches].find((c) => c.identifier === finger.id)
    if (!t) return
    if (!finger.sure) {
      const dx = Math.abs(t.clientX - finger.x), dy = Math.abs(t.clientY - finger.y)
      if (dx + dy < 3) return
      const word = window.scrollY < 60 && finger.y < rope.vh * 0.62
      if (dy > dx * (word ? 6 : 1.2) || !e.cancelable) { rope.hold(finger.j, t.clientX, t.clientY + window.scrollY); finger = null; setTimeout(() => rope.drop(), 40); return }
      finger.sure = true
      root.classList.add('held')
      rope.hold(finger.j, t.clientX, t.clientY + window.scrollY)
    }
    e.preventDefault()
    rope.move(t.clientX, t.clientY + window.scrollY)
  }, { passive: false })
  for (const type of ['touchend', 'touchcancel']) addEventListener(type, () => { if (finger?.sure) rope.drop(); finger = null; root.classList.remove('held') }, { passive: true })
}

document.fonts.load('800 40px Onest').catch(() => {}).then(() => {
  measure()
  if (!still && window.scrollY < 40) { written = 0; intro = performance.now() + 150; end = 0 } else end = line.find(reach(window.scrollY))
  root.classList.add('strung')
  measure()
  lay(0); rope.snap()
  const hint = document.querySelector('.hint')
  if (!still) hint.hidden = false
  addEventListener('scroll', () => rope.wake(), { passive: true })
  let wide = root.clientWidth, high = window.innerHeight, wait = 0
  const look = () => { clearTimeout(wait); wait = setTimeout(() => { wide = root.clientWidth; high = window.innerHeight; again() }, 60) }
  addEventListener('resize', () => { if (root.clientWidth !== wide || Math.abs(window.innerHeight - high) > 130) look() })
  let tall = document.body.offsetHeight
  new ResizeObserver(() => { const h = document.body.offsetHeight; if (h !== tall) { tall = h; changed() } }).observe(document.body)
  document.fonts.ready.then(look)
  demo({ rope, state, still, line: () => line, changed })
})

// For measuring, from a console or a test.
window.string = rope
