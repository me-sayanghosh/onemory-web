// The download page: the choice of a system, and links only to files that GitHub has.
import { newest, REPO } from './releases.js'

const root = document.documentElement
const $ = (s) => document.querySelector(s)
const all = (s) => [...document.querySelectorAll(s)]
const NAMES = { mac: 'Mac', intel: 'Mac', windows: 'Windows', winarm: 'Windows', linux: 'Linux' }
const fileOf = (a) => a.getAttribute('href')?.split('/latest/download/')[1]
const shown = (el) => !el.closest('[hidden]') && el.getClientRects().length > 0

let got = null

function say() {
  const system = root.dataset.system, link = all('.go .button').find(shown), name = link && fileOf(link)
  for (const a of all('.which a')) {
    if (a.hash === `#${NAMES[system]?.toLowerCase()}`) a.setAttribute('aria-current', 'true')
    else a.removeAttribute('aria-current')
  }
  if (!got) return
  const the = name ? 'The button still gets it.' : 'The links still get it.'
  $('#version').textContent = got.state === 'none' ? 'The first version is not out yet. It will appear here on the day it is.'
    : got.state === 'unknown' ? `GitHub did not say which version is the newest. ${the}`
      : [`Version ${got.version}`, got.date, got.files[name]].filter(Boolean).join(', ')
}

function offer() {
  const none = got.state === 'none'
  $('#notes').hidden = none
  if (got.state !== 'unknown') {
    for (const a of all('a[href*="/latest/download/"]')) {
      if (!none && fileOf(a) in got.files) continue
      if (a.closest('code')) a.removeAttribute('href')   // a name in a sentence stays
      else (a.closest('.files li') ?? a).hidden = true
    }
    // The next file takes the place of a button that has none. Where nothing is left, the page says so.
    for (const group of all('.go[data-for], .files')) {
      const left = [...group.querySelectorAll('a')].filter((a) => !a.closest('[hidden]'))
      if (left.length) { if (group.matches('.go')) left[0].className = 'button'; continue }
      const p = document.createElement('p'), a = document.createElement('a')
      p.className = 'go'; p.dataset.for = group.dataset.for
      a.className = 'button'; a.href = `https://github.com/${REPO}/releases`; a.textContent = 'See the releases page'
      p.append(a)
      if (!none) p.append(' This version has no file for it yet.')
      group.replaceWith(p)
    }
  }
  say()
}

for (const a of all('.which a')) {
  a.addEventListener('click', (e) => {
    e.preventDefault()
    window.system.choose(a.hash.slice(1))
    $('#chosen').textContent = `This page is now for ${a.textContent}.`
  })
}
document.addEventListener('system', say)
// The address was changed by hand to #windows, say. On the way in, src/system.js has seen to it.
addEventListener('hashchange', () => {
  const way = all('.way').find((el) => `#${el.id}` === location.hash)
  if (way) { window.system.choose(way.id); way.scrollIntoView() }
})
say()
got = await newest()
offer()
