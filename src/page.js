// The string on the other pages: it hangs from the top of the window, or runs down the margin with a knot at every
// heading.
import { stage } from './stage.js'
import { Line } from './path.js'
import { box, COLOURS } from './route.js'

const $ = (s) => document.querySelector(s)
const root = document.documentElement

function scenes() {
  return [...document.querySelectorAll('[data-scene]')].map((el) => {
    const b = box(el)
    return { name: el.dataset.scene, top: Math.round(b.t), bottom: Math.round(b.b), slow: 0.22, ...COLOURS[el.dataset.ground] }
  })
}

const thick = () => Math.max(10, Math.min(19, root.clientWidth * 0.0125))

let from = null

function hanging() {
  const b = from = box($('.hang')), w = Math.max(14, thick() * 1.25)
  const line = new Line(8).width(w)
  // Never quite straight, or it would look like a rod.
  line.to([b.x - 14, -40], [b.x - 5, b.h * 0.2], [b.x + 5, b.h * 0.45], [b.x - 3, b.h * 0.72], [b.x, b.b - 8])
  const all = scenes()
  line.mark(all[0].name)
  // All of it is out from the start, also where the first part is higher than the window.
  return { line: line.build([{ ...all[0], bottom: Math.min(all[0].bottom, window.innerHeight) }]), scenes: all, letters: [] }
}

function margin() {
  const S = thick(), vw = root.clientWidth, narrow = vw <= 760
  const line = new Line(narrow ? 6 : 8).width(S)
  const h1 = box($('h1 span')), knots = [...document.querySelectorAll('[data-knot]')].map(box)
  const all = scenes(), last = all[all.length - 1], end = box($('#end'))
  const x = narrow ? 24 : Math.max(44, knots[0].l * 0.5), y = h1.b + S * 0.4
  // From the right edge to under the heading, always leftwards, however long the heading is.
  const into = Math.min(Math.max(h1.r + 40, vw * 0.6), vw - 96)
  line.to([vw + 30, y - 90], [vw - 50, y - 14], [into, y + 4], [Math.min(h1.r, into - 24), y], [Math.max(h1.l + 60, x + 120), y])
  line.to([x + 50, y + 4], [x + 13, y + 24], [x, y + 70], [x, y + 110])
  for (const k of knots) line.knot('', x, k.t + Math.min(k.h, 60) / 2, 0.25, narrow ? 48 : 84, S * (narrow ? 1.5 : 1.7), 1)
  const low = end.b + 14, edge = narrow ? 13 : end.l * 0.44   // beside the words of the footer, which begin further left
  line.to([x, last.top - 40], [edge, last.top + 60], [edge, low - 90], [edge, low - 50], [edge + 14, low - 14], [edge + 50, low], [end.r, low])
  line.mark('page')
  return { line: line.build([{ ...all[0], name: 'page', bottom: last.bottom }]), scenes: all, letters: [] }
}

if ($('.hang')) {
  const load = $('.hang img')
  const { rope, still } = await stage({ route: hanging, write: 0, first: 1.02, ahead: 1.02, tune: { firm: 13, drag: 0.9 } })
  if (load) {
    // What hangs on the string goes where its end goes.
    const w = load.width
    const place = () => {
      const j = Math.min(9, rope.count - 1)
      const turn = Math.atan2(rope.x[j] - rope.x[0], rope.y[0] - rope.y[j])
      load.style.transform = `translate(${rope.x[0] - from.l - w / 2}px, ${rope.y[0] - from.t - w * 0.12}px) rotate(${turn}rad)`
    }
    const draw = rope.draw.bind(rope)
    rope.draw = () => { draw(); place() }
    rope.draw()
    load.classList.add('hung')
    if (!still) {
      load.addEventListener('pointerdown', (e) => { e.preventDefault(); load.setPointerCapture(e.pointerId); rope.hold(0, e.clientX, e.clientY + scrollY); root.classList.add('held') })
      load.addEventListener('pointermove', (e) => rope.move(e.clientX, e.clientY + scrollY))
      for (const t of ['pointerup', 'pointercancel']) load.addEventListener(t, () => { rope.drop(); root.classList.remove('held') })
    }
  }
  if (!still) {
    // It has only just been hung up.
    for (let j = 0; j < rope.count; j++) rope.px[j] = rope.x[j] - 2.6 * (1 - j / rope.count)
    rope.wake(1500)
  }
} else {
  await stage({ route: margin, write: 1100 })
}

const version = $('#version')
if (version) {
  const { newest } = await import('./releases.js')
  const got = await newest()
  const button = $('#dmg')
  // No link to a file that is not there.
  if (got.state === 'none' || got.intel === false) $('#intel').hidden = true
  if (got.state === 'out') version.textContent = `Version ${got.version}${got.date ? `, ${got.date}` : ''}${got.size ? `, ${got.size}` : ''}`
  else if (got.state === 'none') {
    version.textContent = 'The first version is not out yet. It will appear here on the day it is.'
    $('#notes').hidden = true
    button.textContent = 'See the releases page'
    button.href = 'https://github.com/me-sayanghosh/onemory-releases/releases'
  } else version.textContent = 'GitHub did not say which version is the newest. The button still gets it.'
}
