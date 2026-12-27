import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

/** A finger that goes `degrees` away from upright, begun on the string. Says whether the string took it. */
async function swipe(degrees, scrollY) {
  const on = {}, names = ['document', 'window', 'addEventListener']
  const was = names.map((n) => globalThis[n])
  globalThis.document = { documentElement: { classList: { add() {}, remove() {}, toggle() {} } } }
  globalThis.window = { scrollY }
  globalThis.addEventListener = (type, f) => { on[type] = f }
  try {
    const { hands } = await import(`../src/hands.js?${degrees},${scrollY}`)
    let taken = false
    hands({ vh: 800, near: () => 5, hold() {}, move() {}, drop() {} })
    const at = (d) => ({ identifier: 1, clientX: 180 + Math.sin(degrees * Math.PI / 180) * d, clientY: 300 - Math.cos(degrees * Math.PI / 180) * d })
    const event = (d) => ({ touches: [at(d)], changedTouches: [at(d)], target: {}, cancelable: true, preventDefault() { taken = true } })
    on.touchstart(event(0))
    for (let d = 2; d < 120; d += 6) on.touchmove(event(d))
    on.touchend(event(120))
    return taken
  } finally { names.forEach((n, i) => { globalThis[n] = was[i] }) }
}

test('a thumb that scrolls in a slant scrolls, also when it begins on the word', async () => {
  for (const degrees of [0, 10, 20, -20]) assert.equal(await swipe(degrees, 0), false, `${degrees} degrees`)
  for (const degrees of [45, 90, -90]) assert.equal(await swipe(degrees, 0), true, `${degrees} degrees`)
  for (const degrees of [0, 30]) assert.equal(await swipe(degrees, 2000), false, `${degrees} degrees, further down`)
  assert.equal(await swipe(80, 2000), true)
})

test('the page can be scrolled from the icon that hangs on the string', () => {
  assert.match(css('page.css'), /\.hang img \{[^}]*touch-action: pan-y/)
})

test('words stay clear of the camera of a phone on its side, and commands can be read', () => {
  assert.match(css('styles.css'), /--m: max\([^;]*safe-area-inset-left[^;]*safe-area-inset-right/)
  assert.match(css('page.css'), /pre code \{ font-size: inherit/)
})

test('a button can still be seen as one when the visitor chooses all colours', () => {
  assert.match(css('styles.css'), /forced-colors: active\) \{ \.button \{ border:/)
})
