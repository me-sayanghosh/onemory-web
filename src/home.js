import { stage } from './stage.js'
import { route } from './route.js'
import { demo } from './demo.js'

const state = { yours: null, undone: false }
const undo = document.getElementById('undo'), now = document.getElementById('now')
const { rope, still, line, changed } = await stage({ route: () => route(state) })

if (!still) document.querySelector('.hint').hidden = false
demo({ rope, state, still, line })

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
