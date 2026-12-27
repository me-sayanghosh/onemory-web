import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Line, fromSvg } from '../src/path.js'
import { read } from '../src/releases.js'
import { wide } from '../tools/word.mjs'

const scene = [{ name: 'all', top: 0, bottom: 1000, slow: 0.2 }]

test('the line is cut into even steps and has no jumps', () => {
  const l = new Line(8).to(...fromSvg(wide(), 7)).mark('all').build(scene)
  for (let i = 1; i < l.n; i++) {
    const d = Math.hypot(l.X[i] - l.X[i - 1], l.Y[i] - l.Y[i - 1])
    assert.ok(d <= 8.2, `step ${i} is ${d}`)
  }
  assert.ok(l.n > 400)
  assert.ok(l.over.length >= 1, 'the e crosses itself')
})

test('a knot can be tied and untied without moving the string around it', () => {
  const l = new Line(8).to([0, 100], [100, 100]).knot('k', 300, 100, 0, 100, 28, 0).to([500, 100], [700, 100]).mark('all').build(scene)
  const k = l.knots[0], ends = () => [l.X[k.a], l.Y[k.a], l.X[k.b], l.Y[k.b]].map((v) => Math.round(v))
  assert.deepEqual(ends(), [200, 100, 400, 100])
  const flat = Array.from(l.Y.slice(k.a, k.b))
  assert.ok(flat.every((y) => Math.abs(y - 100) < 1.5))
  l.tie(k, 1)
  assert.deepEqual(ends(), [200, 100, 400, 100])
  assert.ok(Math.max(...l.Y.slice(k.a, k.b)) - Math.min(...l.Y.slice(k.a, k.b)) > 40)
  l.tie(k, 0)
  assert.deepEqual(Array.from(l.Y.slice(k.a, k.b)), flat)
})

test('the end of the string never goes back while the reader goes on', () => {
  const l = new Line(8).to([0, 0], [600, 200], [20, 300], [400, 100], [300, 900]).mark('all').build(scene)
  let last = -1
  for (let t = -50; t < 1100; t += 7) { const i = l.find(t); assert.ok(i >= last && i >= 0 && i <= l.n - 1); last = i }
  assert.equal(l.find(2000), l.n - 1)
})

test('the name is written to its last letter, also in a window lower than the word', () => {
  const word = fromSvg(wide(), 7), low = Math.min(...word.map((p) => p[1])) + 60
  const l = new Line(8).to(...word).mark('word').to([1000, 600], [600, 980]).mark('all').build(scene)
  assert.ok(l.find(low) < l.at.word - 100, 'the line is still in the middle of the name at this height')
  assert.equal(l.goal(low), l.at.word)
  assert.equal(l.goal(900), l.find(900), 'further down it goes with the reader')
  assert.ok(l.goal(900) > l.at.word)
  assert.equal(new Line(8).to([0, 0], [0, 900]).mark('all').build(scene).goal(0), 0, 'the other pages have no name')
})

test('what GitHub says about the newest version', () => {
  const out = { tag_name: 'v0.1.0', published_at: '2027-01-02T10:00:00Z', assets: [{ name: 'Onemory.dmg', size: 84_600_000 }] }
  assert.deepEqual(read(200, out), { state: 'out', version: '0.1.0', date: '2 January 2027', files: { 'Onemory.dmg': '85 MB' } })
  const more = read(200, { ...out, assets: [{ name: 'Onemory-Windows.exe', size: 1 }, { name: 'SHA256SUMS', size: 400 }, { name: 'other.zip', size: 9e6 }, null] })
  assert.deepEqual([more.state, Object.keys(more.files)], ['out', ['Onemory-Windows.exe', 'SHA256SUMS']])
  assert.equal(read(200, { ...out, assets: [{ name: 'SHA256SUMS', size: 400 }] }).state, 'none')
  assert.equal(read(404).state, 'none')
  assert.equal(read(200, { ...out, assets: [] }).state, 'none')
  assert.equal(read(403).state, 'unknown')
  assert.equal(read(200, { ...out, tag_name: '<img>' }).state, 'unknown')
})

test('the string goes to sleep, also when it was put down without moving at all', async () => {
  const { Rope } = await import('../src/string.js')
  let next = null, now = 1000
  const any = new Proxy(() => {}, { get: (_, k) => (k === Symbol.toPrimitive ? () => 0 : any), apply: () => any, set: () => true })
  const was = [globalThis.window, globalThis.document, globalThis.requestAnimationFrame, performance.now]
  globalThis.window = { scrollY: 0, devicePixelRatio: 1 }
  globalThis.document = { documentElement: { scrollHeight: 1000 }, createElement: () => ({ getContext: () => any, style: {} }) }
  globalThis.requestAnimationFrame = (f) => { next = f }
  performance.now = () => now
  try {
    const rope = new Rope({ getContext: () => any, style: {} }, { still: false })
    const line = new Line(8).to([0, 100], [300, 140], [600, 100]).mark('all').build(scene)
    rope.draw = () => {}
    rope.size(800, 600)
    rope.lay(line, scene)
    rope.pull(line.n - 1, line.n)
    rope.snap()
    // A fast screen: most frames come between two steps.
    for (let i = 0; i < 600 && rope.awake; i++) { now += 1000 / 144; next(now) }
    assert.equal(rope.awake, false)
  } finally { [globalThis.window, globalThis.document, globalThis.requestAnimationFrame, performance.now] = was }
})
