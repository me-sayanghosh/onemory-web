// The part to play with: a knot is tied for what you tell one tool, and tugged when you ask another.
import { match } from './matcher.js'

const $ = (s) => document.querySelector(s)
const wait = (ms) => new Promise((done) => setTimeout(done, ms))

const EXAMPLES = [
  { id: 'dates', text: 'Write dates as 26 Dec 2026.', from: 'Cursor' },
  { id: 'bills', text: 'Priya signs every invoice above 500 euros.', from: 'Claude' },
  { id: 'store', text: 'Orders are stored in Postgres, not MySQL.', from: 'Codex' }
]

export function demo({ rope, state, still, line }) {
  const save = $('#save'), ask = $('#ask'), yours = $('#yours'), answer = $('#answer')
  const tell = $('#tell'), question = $('#question')
  let turn = 0

  /** Ties or unties your knot over some time. */
  function tie(to, ms) {
    const knot = () => line().knots.find((k) => k.name === 'yours')
    state.yours = to ? state.yours ?? {} : null
    if (still || !ms) { line().tie(knot(), to); rope.wake(); return Promise.resolve() }
    const from = knot().tied, start = performance.now()
    return new Promise((done) => {
      const step = () => {
        const t = Math.min(1, (performance.now() - start) / ms)
        line().tie(knot(), from + (to - from) * t)
        rope.wake(80)
        if (t < 1) requestAnimationFrame(step); else done()
      }
      step()
    })
  }

  const tug = (from, to, ms) => new Promise((done) => rope.pulse(from, to, still ? 1 : ms, 26, done))
  const show = (...lines) => answer.replaceChildren(...lines.map(([tag, text]) => { const el = document.createElement(tag); el.textContent = text; return el }))

  save.addEventListener('submit', async (e) => {
    e.preventDefault()
    const text = tell.value.trim().replace(/\s+/g, ' ')
    if (!text) { tell.focus(); return }
    const mine = ++turn
    if (state.yours) { yours.textContent = ''; await tie(0, 420); if (mine !== turn) return }
    show()
    state.yours = { text }
    await tie(1, 1050)
    if (mine !== turn) return
    yours.textContent = 'Saved in Claude, just now'
  })

  ask.addEventListener('submit', async (e) => {
    e.preventDefault()
    const text = question.value.trim()
    if (!text) { question.focus(); return }
    const mine = ++turn
    document.querySelectorAll('.saved .found').forEach((el) => el.classList.remove('found'))
    show()
    const all = [...EXAMPLES]
    if (state.yours?.text) all.push({ id: 'yours', text: state.yours.text, from: 'Claude', now: true })
    const found = match(text, all)
    const l = line(), at = l.at.field, knot = found && l.knots.find((k) => k.name === found.memory.id)
    if (!knot) {
      await tug(at, at - 60, 420)
      if (mine !== turn) return
      show(['strong', 'Nothing on the string says that.'], ['p', state.yours ? 'Try other words, or ask who signs the bills.' : 'Let Claude remember something first, or ask who signs the bills.'])
      return
    }
    const to = (knot.a + knot.b) / 2
    // Never too quick to see, never so slow that you wait for it.
    const ms = Math.max(420, Math.min(900, Math.abs(to - at) * 1.6))
    await tug(at, to, ms)
    if (mine !== turn) return
    $(`.saved [data-id="${found.memory.id}"]`)?.classList.add('found')
    await tug(to, at, ms)
    if (mine !== turn) return
    const pairs = found.pairs.filter(([a, b]) => a !== b).map(([a, b]) => `“${a}” and “${b}”`)
    show(['q', found.memory.text],
      ['p', `Saved in ${found.memory.from}, ${found.memory.now ? 'just now' : 'as an example'}.`],
      ...(pairs.length ? [['p', `Found because ${pairs.join(', ')} mean nearly the same.`]] : []))
    await wait(2600)
    if (mine === turn) document.querySelectorAll('.saved .found').forEach((el) => el.classList.remove('found'))
  })

  // Return sends, as it does in the tools themselves.
  for (const [field, form] of [[tell, save], [question, ask]]) {
    field.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); form.requestSubmit() } })
  }
}
