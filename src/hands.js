// Taking hold of the string, with a mouse, a pen or a finger.

const root = document.documentElement
const UPRIGHT = 2   // up to 27 degrees from upright is scrolling, also on the word
const busy = (el) => el.closest?.('a, button, textarea, input, label, summary, pre')

export function hands(rope) {
  let hold = null
  const hit = (e, more) => (busy(e.target) ? -1 : rope.near(e.clientX, e.clientY + window.scrollY, more))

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
  // A thumb that scrolls goes in a slant, so only one that clearly goes sideways pulls.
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
      if (dx + dy < 6) return
      const word = window.scrollY < 60 && finger.y < rope.vh * 0.62
      if (dy > dx * (word ? UPRIGHT : 1.2) || !e.cancelable) { rope.hold(finger.j, t.clientX, t.clientY + window.scrollY); finger = null; setTimeout(() => rope.drop(), 40); return }
      finger.sure = true
      root.classList.add('held')
      rope.hold(finger.j, t.clientX, t.clientY + window.scrollY)
    }
    e.preventDefault()
    rope.move(t.clientX, t.clientY + window.scrollY)
  }, { passive: false })
  for (const type of ['touchend', 'touchcancel']) addEventListener(type, () => { if (finger?.sure) rope.drop(); finger = null; root.classList.remove('held') }, { passive: true })
}
