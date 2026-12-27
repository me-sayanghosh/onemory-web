import { test } from 'node:test'
import assert from 'node:assert/strict'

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
