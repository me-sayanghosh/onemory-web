// Where the string goes on the first page: one scene after another, measured from the words themselves, so that it
// still fits after a resize, a longer word or another font size.
import { Line, fromSvg } from './path.js'

export const COLOURS = {
  marigold: { string: '#1B34D6', twist: '#1126A6' },
  white: { string: '#1B34D6', twist: '#1126A6' },
  cobalt: { string: '#FFC21A', twist: '#D99700' },
  ink: { string: '#FFC21A', twist: '#D99700' }
}

// How much of the scrolling goes into what lies level. Little of it where the reader is waiting for a line to be drawn.
const SLOW = { try: 0.1, change: 0.05 }

const $ = (s) => document.querySelector(s)

export function box(el) {
  const b = el.getBoundingClientRect(), y = window.scrollY
  return { l: b.left, r: b.right, t: b.top + y, b: b.bottom + y, w: b.width, h: b.height, x: b.left + b.width / 2, y: b.top + y + b.height / 2 }
}

/** The place of one letter: its box, its baseline and its font, to draw the same letter on the canvas. */
function letter(el, i) {
  const range = document.createRange()
  range.setStart(el.firstChild, i); range.setEnd(el.firstChild, i + 1)
  const b = range.getBoundingClientRect(), css = getComputedStyle(el)
  const g = (letter.g ??= document.createElement('canvas').getContext('2d'))
  const font = `${css.fontWeight} ${css.fontSize} Onest`
  g.font = font
  const text = el.textContent[i], m = g.measureText(text), size = parseFloat(css.fontSize)
  // The box of a letter is as high as the font says; its baseline is that far below the top.
  const high = m.fontBoundingBoxAscent + m.fontBoundingBoxDescent
  const base = b.top + window.scrollY + (b.height - high) / 2 + m.fontBoundingBoxAscent
  return { text, font, size, x: b.left, y: base, w: m.width }
}

export function route(state) {
  const vw = document.documentElement.clientWidth
  const narrow = vw <= 760
  const S = Math.max(10, Math.min(19, vw * 0.0125))
  const line = new Line(narrow ? 6 : 8)
  const scenes = [...document.querySelectorAll('[data-scene]')].map((el) => {
    const b = box(el)
    return { name: el.dataset.scene, top: Math.round(b.t), bottom: Math.round(b.b), slow: SLOW[el.dataset.scene] ?? 0.22, ...COLOURS[el.dataset.ground] }
  })
  const scene = Object.fromEntries(scenes.map((s) => [s.name, s]))
  const letters = []
  const c = { line, scene, letters, S, vw, narrow, state, edge: narrow ? 13 : Math.max(22, box($('.try h2')).l * 0.44) }

  word(c)
  tools(c); line.mark('tools')
  tryIt(c); line.mark('try')
  mac(c); line.mark('mac')
  meaning(c); line.mark('meaning')
  change(c); line.mark('change')
  projects(c); line.mark('projects')
  everywhere(c); line.mark('everywhere')
  all(c); line.mark('all')
  get(c); line.mark('get')
  foot(c); line.mark('foot')
  line.build(scenes)
  return { line, scenes, letters }
}

function word({ line, narrow, scene, S, vw, edge }) {
  const svg = $(narrow ? '.word.narrow' : '.word.wide')
  const b = box(svg), [vx, vy, w] = svg.getAttribute('viewBox').split(' ').map(Number)
  const k = b.w / w
  const pts = fromSvg(svg.querySelector('path').getAttribute('d'), 7).map(([x, y]) => [b.l + (x - vx) * k, b.t + (y - vy) * k])
  line.width(32 * k)
  // The last part of the tail narrows to the string of the rest of the page.
  const tail = narrow ? 26 : 36
  pts.forEach((p, i) => { line.width(S + (32 * k - S) * Math.min(1, Math.max(0, (pts.length - i) / tail))).to(p) })
  line.mark('word')
  line.width(S)
  const [x, y] = pts[pts.length - 1], h = scene.hero.bottom - y
  if (narrow) {
    const right = vw - edge, gap = Math.min(70, Math.max(34, h * 0.13))
    line.to([x - 26, y + 3], [x - 40, y + gap * 0.5], [x - 14, y + gap * 0.94], [x + 40, y + gap], [right - 60, y + gap * 1.05], [right - 8, y + gap * 1.6], [right, y + gap * 2.6], [right, scene.hero.bottom - 20])
  }
  else {
    // Browsers break the words beside it at different places, so it stays clear of all the room they have.
    const clear = box($('.say')).r + S / 2 + 10, at = (d) => Math.max(x - d, clear)
    line.to([x - 46, y + 4], [at(92), y + 40], [at(104), y + h * 0.42], [at(62), y + h * 0.75], [at(50), scene.hero.bottom])
  }
  line.mark('hero')
}

function tools({ line, letters, scene, vw, narrow, S, edge }) {
  const spans = [...document.querySelectorAll('[data-thread]')]
  const eye = spans.map((el) => {
    const t = letter(el, Number(el.dataset.thread))
    // The middle of the hole in each letter.
    const at = { d: [0.46, -0.27], o: [0.5, -0.27], P: [0.55, -0.505] }[t.text]
    const o = { ...t, cx: t.x + t.w * at[0], cy: t.y + t.size * at[1], r: t.size * 0.3, from: line.raw.length }
    return o
  })
  // The string comes over one side of the letter, goes through the hole and leaves under the other side.
  const under = (e, x, y, w, h) => letters.push({ text: e.text, font: e.font, x: e.x, y: e.y, clip: [x, y, w, h] })
  const [a, b, d, p] = eye, u = a.size
  const out = scene.tools
  if (narrow) {
    const y = box($('.names')).t - 34
    line.to([vw - edge, y - 40], [vw - edge - 30, y - 6], [a.cx + u * 0.7, y + 4], [a.cx - u * 0.1, y + 14], [a.cx - u * 0.34, y + 46])
  } else {
    const w = box($('.tools .words'))
    line.to([w.l - vw * 0.09, w.t + w.h * 0.3], [a.cx - u * 0.42, a.cy - u * 0.82])
  }
  line.to([a.cx - u * 0.2, a.cy - u * 0.34], [a.cx, a.cy], [a.cx + u * 0.34, a.cy + u * 0.26], [a.cx + u * 0.95, a.cy + u * 0.36])
  under(a, a.cx, a.cy - u * 0.02, u * 0.5, u * 0.5)
  line.to([b.cx - u * 0.34, b.cy - u * 0.52], [b.cx - u * 0.1, b.cy - u * 0.2], [b.cx, b.cy + u * 0.02], [b.cx + u * 0.06, b.cy + u * 0.34], [b.cx - u * 0.3, b.cy + u * 0.52])
  under(b, b.cx - u * 0.3, b.cy + u * 0.04, u * 0.6, u * 0.5)
  line.to([d.cx + u * 0.9, d.cy - u * 0.5], [d.cx + u * 0.2, d.cy - u * 0.42], [d.cx, d.cy], [d.cx + u * 0.12, d.cy + u * 0.38], [d.cx + u * 0.62, d.cy + u * 0.5])
  under(d, d.cx - u * 0.3, d.cy + u * 0.04, u * 0.6, u * 0.5)
  line.to([p.cx - u * 0.42, p.cy - u * 0.34], [p.cx - u * 0.02, p.cy - u * 0.02], [p.cx + u * 0.3, p.cy + u * 0.18], [p.cx + u * 0.42, p.cy + u * 0.62])
  under(p, p.cx, p.cy - u * 0.05, u * 0.4, u * 0.36)
  if (narrow) {
    const y = scene.tools.bottom - 74
    line.to([vw - edge, p.cy + u * 1.7], [vw - edge, y - 40], [vw - edge - 40, y], [edge + 70, y + 24])
  } else {
    const w = box($('.after'))
    line.to([w.r + 70, w.b + 6], [w.x, w.b + 62])
  }
}

function tryIt(c) {
  const { line, scene, vw, narrow, S, edge, state } = c
  const s = scene.try, tell = box($('#tell')), ask = box($('#question'))
  const y = tell.b + S / 2 + 12, r = narrow ? 34 : 74, right = vw - edge
  // Around a corner, from one way to another.
  const turn = (x, yy, dx, dy, k = r) => line.to([x - dx * k, yy], [x - dx * k * 0.29, yy + dy * k * 0.29], [x, yy + dy * k], [x, yy + dy * (k + 26)])
  const enter = (x, yy, dx, k = r) => line.to([x, yy - k - 26], [x, yy - k], [x + dx * k * 0.29, yy - k * 0.29], [x + dx * k, yy])
  const saved = [...document.querySelectorAll('.saved li')], items = saved.map(box), size = S * 1.7

  // Down the left margin, then along under both questions.
  line.to([edge + (narrow ? 14 : 60), s.top - 40], [edge, s.top + 60])
  enter(edge, y, 1)
  if (narrow) {
    const mid = box($('#save')).b + 66, low = ask.b + S / 2 + 12, k = 34
    turn(right, y, 1, 1); enter(right, mid, -1)
    line.knot('yours', vw / 2, mid, 0.5, 96, size, state.yours ? 1 : 0)
    turn(edge, mid, -1, 1); enter(edge, low, 1)
    line.to([right - 90, low])
    line.names.field = line.raw.length - 1
    const x = edge + 42, over = items[0].t - 62
    turn(right, low, 1, 1); enter(right, over, -1)
    turn(x, over, -1, 1, k)
    items.forEach((b, i) => line.knot(saved[i].dataset.id, x, b.t + 24, 0.25, 50, size, 1))
    line.to([x, items[2].b - 24], [edge + 6, items[2].b + 40], [edge, items[2].b + 110], [edge, s.bottom - 40])
    return
  }
  line.to([tell.r - 4, y])
  line.knot('yours', (tell.r + ask.l) / 2, y, 0, Math.min(110, (ask.l - tell.r) / 2 - 14), size, state.yours ? 1 : 0)
  line.to([ask.l + 4, y], [Math.min(ask.r - 30, right - 130), y])
  line.names.field = line.raw.length - 1
  const low = items[0].t - S * 2.4 - 26, R = Math.min(90, (low - y) / 2)
  turn(right, y, 1, 1, R); enter(right, low, -1, R)
  for (let i = items.length - 1; i >= 0; i--) line.knot(saved[i].dataset.id, items[i].x, low, 0.5, Math.min(96, right - R - items[2].x - 6), size, 1)
  line.to([edge + R, low], [edge + R * 0.29, low + R * 0.29], [edge, low + R], [edge, s.bottom - 40])
}

function mac({ line, scene, vw, edge, S, narrow }) {
  const b = box($('.screen')), s = scene.mac
  const r = narrow ? 18 : 26, foot = b.b + S * 2.6, out = Math.min(76, b.l - edge - (narrow ? 4 : 20)), outR = Math.min(out, vw - b.r - S)
  line.to([edge, s.top + 90], [edge, b.b - 80], [edge + 18, b.b - 18])
  if (b.l - edge > 150) line.to([edge + 80, b.b])
  line.to([b.l - r * 1.5, b.b - 1], [b.l - r * 0.36, b.b - r * 0.36], [b.l, b.b - r * 1.5])
  line.to([b.l, b.t + r]).arc(b.l + r, b.t + r, r, r, 0.5, 0.75).arc(b.r - r, b.t + r, r, r, 0.75, 1)
  line.to([b.r, b.b - r * 1.4], [b.r + r * 0.3, b.b - r * 0.3])
  if (!narrow) line.to([b.r + r * 1.4, b.b])
  line.to([b.r + outR - S, b.b]).arc(b.r + outR - S, (b.b + foot) / 2, (foot - b.b) / 2, (foot - b.b) / 2, 0.75, 1.25)
  line.to([b.l - out + S, foot]).arc(b.l - out + S, (b.b + foot) / 2, (foot - b.b) / 2, (foot - b.b) / 2, 0.25, 0.75)
  line.to([b.l + 40, b.b], [b.r - 40, b.b])
  if (narrow) line.to([vw + 4, b.b + 2], [vw + 14, b.b + 60], [vw - edge, b.b + 130])
  else if (vw - edge - b.r > 170) line.to([b.r + out, b.b], [vw - edge - 60, b.b + 18], [vw - edge, b.b + 90])
  else line.to([b.r + 14, b.b], [vw - edge - 20, b.b + 14], [vw - edge, b.b + 74])
  line.to([vw - edge, s.bottom - 30])
}

function meaning({ line, scene, vw, edge, S, narrow }) {
  const a = box($('#u1')), b = box($('#u2'))
  const ya = a.b + S * 0.35, yb = b.b + S * 0.35
  // Where the margin is small the turns are tighter, or the string would touch the letters beside it.
  const R = narrow ? 26 : Math.min(60, Math.max(30, (vw - edge - box($('.q')).r) * 1.5))
  line.to([vw - edge, ya - R], [vw - edge - R * 0.29, ya - R * 0.29], [vw - edge - R, ya])
  line.to([Math.min(a.r, vw - edge - R - 8), ya], [a.l, ya])
  const k = narrow ? 0.4 : Math.min(1, (box($('.a')).l - edge - S / 2) / 22)
  const span = yb - ya, first = Math.min(edge + 120 * k, a.l - 8), next = Math.min(edge + 34 * k, first - 8)
  line.to([first, ya + 10 * k], [next, ya + 46 * k], [edge, ya + Math.min(130 * k, span * 0.45)])
  line.to([edge, yb - Math.min(110 * k, span * 0.4)], [edge, yb - Math.min(70 * k, span * 0.26)], [edge + 20 * k, yb - 18 * k], [Math.min(edge + 70 * k, b.l - 8), yb])
  line.to([b.l, yb], [b.r, yb])
  if (narrow) line.to([vw - edge - 60, yb + 6], [vw - edge - 10, yb + 40], [vw - edge, yb + 100])
  else line.to([b.r + 90, yb + 10], [vw - edge - 110, yb + 60], [vw - edge, yb + 170])
}

function change({ line, scene, vw, edge, S, state, narrow }) {
  const one = box($('#v1')), two = box($('#v2'))
  // The string crosses out what is no longer so and runs under what is.
  const cross = (b) => b.y + b.h * 0.06, under = (b) => b.b + S * 0.1
  const y1 = state.undone ? under(one) : cross(one)
  const y2 = state.undone ? cross(two) : under(two)
  const R = narrow ? 16 : 70, k = narrow ? 0.3 : 1
  line.to([vw - edge, y1 - R], [vw - edge - R * 0.29, y1 - R * 0.29], [vw - edge - R, y1])
  line.to([Math.min(one.r + 18, vw - edge - R), y1], [one.x, y1], [one.l - 10, y1])
  const mid = (y1 + y2) / 2, x = one.l - 10
  if (narrow) line.to([edge + 4, y1 + 12], [edge, mid], [edge + 4, y2 - 12])
  else line.to([Math.min(x - 24, edge + 40), y1 + 14], [edge, mid], [Math.min(x - 24, edge + 40), y2 - 14])
  line.to([two.l - 10 * k, y2], [two.x, y2], [Math.min(two.r + 18, vw - edge - 24), y2])
  if (narrow) line.to([vw - edge - 2, y2 + 22])
  else line.to([Math.min(two.r + 90, vw - edge - 90), y2 + 6], [Math.min(vw - edge - 26, two.r + 230), y2 + 56])
  line.to([vw - edge, y2 + 190 * k], [vw - edge, scene.change.bottom - 30])
}

function projects({ line, scene, vw, edge, narrow }) {
  const items = [...document.querySelectorAll('.lassos li')].map(box)
  // Like the mark: in from one side, once around, and out to the other side over its own start.
  const lasso = (b, side) => {
    const rx = Math.min(b.w * 0.49, 250), ry = b.h * 0.46, P = (x, y) => [b.x + rx * x * side, b.y + ry * y]
    line.to(P(0.62, -1.34), P(0.34, -1.12), P(-0.1, -0.93), P(-0.66, -0.7), P(-0.97, -0.2), P(-0.93, 0.36), P(-0.6, 0.8), P(0, 1),
      P(0.6, 0.8), P(0.93, 0.36), P(0.97, -0.2), P(0.66, -0.7), P(0.1, -0.93), P(-0.34, -1.12), P(-0.62, -1.34))
  }
  if (narrow) {
    line.to([vw - edge, scene.projects.top + 60], [vw - edge, items[0].t - 70], [vw - edge - 22, items[0].t - 40])
    items.forEach((b, i) => {
      const side = i % 2 ? -1 : 1, out = side > 0 ? edge : vw - edge
      lasso(b, side)
      line.to([out + side * 8, b.t - 6], [out, b.y - 20])
      const n = items[i + 1]
      if (n) line.to([out, b.b - 10], [out + side * 18, b.b + 22], [out + side * 46, b.b + 36])
    })
    line.to([edge, scene.projects.bottom - 40])
    return
  }
  line.to([vw - edge, scene.projects.top + 90])
  for (let i = items.length - 1; i >= 0; i--) lasso(items[i], 1)
  const b = items[0]
  line.to([edge + 26, b.t - 6], [edge, b.y], [edge, scene.projects.bottom - 40])
}

function everywhere({ line, scene, vw, edge, S, narrow }) {
  const p = box($('.phone')), s = scene.everywhere, r = narrow ? 36 : 44
  if (narrow) {
    line.to([edge, p.t - 90], [edge + 14, p.t - 24], [p.l + r, p.t])
      .arc(p.r - r, p.t + r, r, r, 0.75, 1).arc(p.r - r, p.b - r, r, r, 0, 0.25).arc(p.l + r, p.b - r, r, r, 0.25, 0.5)
    line.to([p.l, p.t + 120], [p.l - 8, p.t + 76], [(p.l + edge) / 2, p.t + 62], [edge + 3, p.t + 84], [edge, p.t + 140], [edge, s.bottom - 50], [edge + 30, s.bottom + 6])
    return
  }
  const w = box($('.everywhere .words'))
  const low = Math.max(w.b, p.b) + 64
  line.to([edge, low - 110], [edge + 34, low - 28], [edge + 130, low], [p.l - 90, low], [p.l - 20, low - 22], [p.l, low - 100])
  line.to([p.l, p.t + r]).arc(p.l + r, p.t + r, r, r, 0.5, 0.75).arc(p.r - r, p.t + r, r, r, 0.75, 1)
  line.arc(p.r - r, p.b - r, r, r, 0, 0.25).arc(p.l + r, p.b - r, r, r, 0.25, 0.44)
  line.to([p.l - 40, p.b - r - 70], [p.l - 90, p.b - 60], [p.l - 84, low + 46])
  // No more to the side than down, or it would look like a stair.
  const drop = s.bottom - 6 - (low + 46)
  if (drop > 30) line.to([p.l - 84 - Math.min(66, drop), s.bottom - 6])
}

function all({ line, scene, S, narrow, vw, edge }) {
  const b = box($('.coil')), R = b.w / 2 - S, gap = S * 1.72, turns = Math.min(7, Math.floor((R - S * 2.4) / gap))
  // It arrives from the phone, on the right, and is laid against the clock; on a phone it comes from the left.
  const way = narrow ? 1 : -1, from = narrow ? -0.19 : -0.27
  const at = (t, r) => { const a = (from + way * t) * Math.PI * 2; return [b.x + Math.cos(a) * r, b.y + Math.sin(a) * r] }
  if (!narrow) line.to([Math.min(b.x + R * 0.98, line.raw[line.raw.length - 1][0] - 24), b.y - R * 1.22], [b.x + R * 0.5, b.y - R * 1.02])
  for (let i = 0; i <= turns * 26; i++) line.to(at(i / 26, R - gap * i / 26))
  // Out from the middle, over all its turns.
  line.to(at(turns + 0.14, (R - gap * turns) * 0.7), [b.x + R * 0.36, b.y + R * 0.52], [b.x + R * (narrow ? 0.7 : 0.56), b.y + R * 1.1])
  if (narrow) line.to([vw - edge - 16, b.b + 44], [vw - edge, b.b + 110], [vw - edge, scene.all.bottom - 30])
}

function get({ line, scene, vw, edge, narrow }) {
  const b = box($('.loop')), k = b.w / 256, P = (x, y) => [b.l + x * k, b.t + y * k]
  // The mark: once around a finger.
  const mark = fromSvg('M80 32C96 64 116 82 142 92C186 108 207 138 204 168C199 204 164 226 128 226C86 226 52 194 52 156C52 120 80 98 114 90C142 80 164 62 178 30', 12)
  const S = line.w
  if (narrow) {
    line.to([vw - edge, b.t - 120], [vw - edge, b.t - 74], [vw - edge - 24, b.t - 36]).width(S * 1.3).to(P(222, -4)).width(S * 1.7)
    for (const p of mark.reverse()) line.to(P(...p))
    line.width(S * 1.3).to(P(58, -2)).width(S).to(P(24, -8), [edge + 6, b.t + 30], [edge, b.t + 110], [edge, scene.get.bottom - 20])
    return
  }
  line.to([b.l - 90, b.t - 66]).width(S * 1.3).to(P(44, -10)).width(S * 1.6)
  for (const p of mark) line.to(P(...p))
  line.width(S * 1.3).to(P(200, -8)).width(S).to(P(232, -14), [Math.min(vw - edge - 14, b.r + 20), b.t + b.h * 0.2], [vw - edge, b.t + b.h * 0.62], [vw - edge, scene.get.bottom - 20])
}

function foot({ line, scene, vw, edge, narrow }) {
  const s = scene.foot, e = box($('#end'))
  const y = e.b + 14
  if (narrow) line.to([edge, s.top + 60], [edge, y - 70], [edge, y - 36], [edge + 10, y - 10], [edge + 34, y], [e.r, y])
  else line.to([vw - edge - 10, s.top + 50], [vw - edge - 60, y - 60], [vw - edge - 150, y], [e.r + 160, y], [e.r, y], [e.l, y])
}
