// Writes the word "onemory" as one line that never lifts, and puts it into index.html and the
// share picture, once on one line for wide
// windows and once on two lines for phones. Letters stand on y = 0 and are 130 high. Change a letter here, then run
// `npm run word`.
import { readFileSync, writeFileSync } from 'node:fs'

const X = -130
const TALL = 1.3      // on one line the letters are drawn taller, to fill the window
const STACKED = 1.2
const K = 0.5523

export function pen(tall = 1) {
  const d = []
  let x = 0, y = 0
  const n = (v) => String(Math.round(v * 10) / 10)
  const p = {
    get x() { return x },
    get y() { return y },
    M(a, b) { d.push(`M${n(a)} ${n(b * tall)}`); x = a; y = b; return p },
    L(a, b) { return p.C(x + (a - x) / 3, y + (b - y) / 3, x + (a - x) * 2 / 3, y + (b - y) * 2 / 3, a, b) },
    C(a, b, c, e, f, g) { d.push(`C${[a, b * tall, c, e * tall, f, g * tall].map(n).join(' ')}`); x = f; y = g; return p },
    toString: () => d.join('')
  }
  return p
}

// The dip between two letters that meet at the top.
function swag(p, nx, base) {
  const x = p.x
  p.C(x + 26, base + X, x + 34, base + X + 26, x + (nx - x) * 0.6, base + X + 26)
  p.C(nx - 14, base + X + 26, nx, base + X + 14, nx, base + X)
}

// From the foot of one letter up to the head of the next stem.
function rise(p, nx, base) {
  p.C(p.x + (nx - p.x) * 0.62, base, nx, base - 14, nx, base - 62)
  p.L(nx, base + X)
}

const letters = {
  o(p, base, x) {
    const rx = 60, ry = 65, cx = x + rx, cy = base - ry
    p.C(cx - rx * 0.9, base, cx - rx, cy + ry * 0.62, cx - rx, cy)
    const top = () => p.C(cx - rx, cy - ry * K, cx - rx * K, cy - ry, cx, cy - ry)
    top()
    p.C(cx + rx * K, cy - ry, cx + rx, cy - ry * K, cx + rx, cy)
    p.C(cx + rx, cy + ry * K, cx + rx * K, cy + ry, cx, cy + ry)
    p.C(cx - rx * K, cy + ry, cx - rx, cy + ry * K, cx - rx, cy)
    top()
  },
  stem(p, base) { p.L(p.x, base); p.L(p.x, base - 72) },
  hump(p, base, w) {
    const x = p.x
    p.C(x, base - 108, x + w * 0.24, base + X, x + w * 0.52, base + X)
    p.C(x + w * 0.82, base + X, x + w, base - 110, x + w, base - 80)
  },
  foot(p, base, w = 34) { p.L(p.x, base - 34); p.C(p.x, base - 10, p.x + w * 0.35, base, p.x + w, base) },
  e(p, base, x) {
    const rx = 56, cx = x + rx, r = cx + rx - 3
    p.C(p.x + 40, base - 6, r, base - 66, r, base - 94)
    p.C(r, base - 118, cx + 30, base + X, cx, base + X)
    p.C(cx - 34, base + X, cx - rx, base - 102, cx - rx, base - 64)
    p.C(cx - rx, base - 26, cx - 30, base, cx + 8, base)
  }
}

function one(p, base, x) {
  p.M(x - 40, base - 2)
  letters.o(p, base, x)
  swag(p, x + 60 + 118, base)
  letters.stem(p, base); letters.hump(p, base, 94); letters.foot(p, base, 40)
  letters.e(p, base, p.x + 2)
}

function mory(p, base) {
  letters.stem(p, base); letters.hump(p, base, 82)
  letters.stem(p, base); letters.hump(p, base, 82); letters.foot(p, base, 42)
  letters.o(p, base, p.x + 6)
  swag(p, p.x + 118, base)
  letters.stem(p, base)
  const rx = p.x
  p.C(rx, base - 108, rx + 14, base + X, rx + 38, base + X)
  swag(p, rx + 128, base)
  const yx = p.x
  p.L(yx, base - 58)
  p.C(yx, base - 20, yx + 18, base, yx + 48, base)
  p.C(yx + 78, base, yx + 96, base - 20, yx + 96, base - 58)
  p.L(yx + 96, base + X)
  p.L(yx + 96, base + 34)
}

export function wide() {
  const p = pen(TALL)
  one(p, 0, 0)
  rise(p, p.x + 96, 0)
  mory(p, 0)
  const x = p.x
  p.C(x, 74, x - 34, 92, x - 90, 92)
  p.C(x - 220, 92, x - 300, 56, x - 430, 56)
  return p.toString()
}

export function narrow() {
  const p = pen(STACKED), low = 262
  one(p, 0, 40)
  const x = p.x
  p.C(x + 60, 0, x + 104, 4, x + 104, 34)
  p.C(x + 104, 64, x + 60, 68, x, 68)
  p.L(60, 68)
  p.C(18, 68, 0, 84, 0, 120)
  p.L(0, low + X)
  mory(p, low)
  const e = p.x
  p.C(e, low + 84, e - 34, low + 104, e - 90, low + 104)
  p.C(e - 190, low + 104, e - 240, low + 70, e - 330, low + 70)
  return p.toString()
}

if (import.meta.url === `file://${encodeURI(process.argv[1] ?? '')}`) {
  for (const name of ['../index.html', './share.html']) {
    const file = new URL(name, import.meta.url)
    const html = readFileSync(file, 'utf8')
      .replace(/(<path id="word-wide" d=")[^"]*/, `$1${wide()}`)
      .replace(/(<path id="word-narrow" d=")[^"]*/, `$1${narrow()}`)
    writeFileSync(file, html)
  }
}
