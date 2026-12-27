import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

const text = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const code = text('src/system.js'), css = text('styles.css')
const KINDS = ['mac', 'intel', 'windows', 'winarm', 'linux', 'nowindows', 'nolinux', 'other']

/** Runs the script the way a page does. `more` is what Chrome tells when it is asked. */
async function on(userAgent, { more, hash = '', click, ...rest } = {}) {
  const root = { dataset: {} }, window = {}, seen = []
  const navigator = { userAgent, platform: '', maxTouchPoints: 0, ...rest }
  if (more) navigator.userAgentData = { mobile: false, getHighEntropyValues: async () => { if (more === 'no') throw new Error('refused'); return more }, ...rest.userAgentData }
  runInNewContext(code, { document: { documentElement: root, dispatchEvent: () => seen.push(root.dataset.system) }, navigator, window, location: { hash }, Event })
  if (click) window.system.choose(click)
  await new Promise((done) => setTimeout(done))
  assert.ok(KINDS.includes(root.dataset.system))
  return root.dataset.system
}

const MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/'
const SAFARI = MAC + '605.1.15 (KHTML, like Gecko) Version/18.2 Safari/605.1.15'
const CHROME = (of) => `Mozilla/5.0 (${of}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36`
const FIREFOX = (of) => `Mozilla/5.0 (${of}; rv:146.0) Gecko/20100101 Firefox/146.0`
const WIN = 'Windows NT 10.0; Win64; x64', TUX = 'X11; Linux x86_64'

test('a computer with a file is named', async () => {
  assert.equal(await on(SAFARI), 'mac')
  assert.equal(await on(FIREFOX('Macintosh; Intel Mac OS X 10.15')), 'mac')
  assert.equal(await on(CHROME('Macintosh; Intel Mac OS X 10_15_7'), { more: { architecture: 'arm', bitness: '64' } }), 'mac')
  assert.equal(await on(CHROME('Macintosh; Intel Mac OS X 10_15_7'), { more: { architecture: 'x86', bitness: '64' } }), 'intel')
  assert.equal(await on(CHROME(WIN), { more: { architecture: 'x86', bitness: '64', platformVersion: '19.0.0' } }), 'windows')
  assert.equal(await on(CHROME(WIN) + ' Edg/143.0.0.0', { maxTouchPoints: 10 }), 'windows')
  assert.equal(await on(FIREFOX(WIN)), 'windows')
  assert.equal(await on(CHROME(TUX), { platform: 'Linux x86_64', more: { architecture: 'x86', bitness: '64' } }), 'linux')
  assert.equal(await on(FIREFOX('X11; Ubuntu; Linux x86_64'), { platform: 'Linux x86_64', maxTouchPoints: 10 }), 'linux')
  assert.equal(await on(CHROME(WIN), { more: 'no' }), 'windows', 'a browser that refuses to say more')
})

test('a computer without a file is told so', async () => {
  assert.equal(await on(FIREFOX('Windows NT 6.1; Win64; x64')), 'nowindows')
  assert.equal(await on(FIREFOX('Windows NT 10.0')), 'nowindows', '32-bit')
  assert.equal(await on(CHROME(WIN), { more: { architecture: 'x86', bitness: '32' } }), 'nowindows')
  assert.equal(await on(CHROME(WIN), { more: { architecture: 'x86', bitness: '64', platformVersion: '0.1.0' } }), 'nowindows')
  assert.equal(await on(CHROME(WIN), { more: { architecture: 'arm', bitness: '64' } }), 'winarm')
  assert.equal(await on(FIREFOX('X11; Linux aarch64'), { platform: 'Linux aarch64' }), 'nolinux')
  assert.equal(await on(FIREFOX('X11; Linux i686')), 'nolinux')
  assert.equal(await on(CHROME(TUX), { more: { architecture: 'arm', bitness: '64' } }), 'nolinux')
})

test('phones, tablets and what is not known are not taken for a computer', async () => {
  const phones = {
    iPhone: ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1'],
    iPad: [SAFARI, { platform: 'MacIntel', maxTouchPoints: 5 }],
    Android: [CHROME('Linux; Android 10; K')],
    'Android with the desktop page': [CHROME(TUX), { platform: 'Linux armv81', maxTouchPoints: 5 }],
    'Android tablet': [FIREFOX('Android 15; Tablet')],
    ChromeOS: [CHROME('X11; CrOS x86_64 14541.0.0')],
    television: ['Mozilla/5.0 (Web0S; Linux/SmartTV) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/108.0.0.0 Safari/537.36'],
    FreeBSD: [FIREFOX('X11; FreeBSD amd64')],
    nothing: ['']
  }
  for (const [what, args] of Object.entries(phones)) assert.equal(await on(...args), 'other', what)
})

test('what the visitor chooses stays, also when the browser says more later', async () => {
  const intel = { more: { architecture: 'x86', bitness: '64' } }
  assert.equal(await on(CHROME(MAC), { ...intel, click: 'windows' }), 'windows')
  assert.equal(await on(CHROME(MAC), { ...intel, click: 'mac' }), 'intel')
  assert.equal(await on(FIREFOX(WIN), { click: 'linux' }), 'linux')
  assert.equal(await on(SAFARI, { hash: '#windows' }), 'windows')
  assert.equal(await on(SAFARI, { hash: '#try' }), 'mac')
})

test('every kind of computer has its heading, its words, a file or a list, and its first steps', () => {
  const page = text('download/index.html')
  const parts = (re) => [...page.matchAll(re)].flatMap((m) => m[1].split(' '))
  const sorted = (l) => [...l].sort()
  const h1 = page.match(/<h1>.*<\/h1>/)[0]
  assert.deepEqual(sorted([...h1.matchAll(/data-for="([^"]+)"/g)].flatMap((m) => m[1].split(' '))), sorted(KINDS))
  assert.deepEqual(sorted(parts(/<p class="say" data-for="([^"]+)"/g)), sorted(KINDS))
  assert.deepEqual(sorted([...parts(/<p class="go" data-for="([^"]+)"/g), ...parts(/<ul class="files" data-for="([^"]+)"/g)]), sorted(KINDS))
  for (const kind of KINDS) assert.ok(parts(/<div class="way" id="\w+" data-for="([^"]+)"/g).includes(kind), kind)
  for (const p of ['index.html', 'download/index.html']) for (const [, list] of text(p).matchAll(/data-for="([^"]*)"/g)) for (const kind of list.split(' ')) assert.ok(KINDS.includes(kind), kind)
})

test('styles.css hides what is for others, and shows what is for all when nothing is known', () => {
  for (const kind of KINDS) assert.ok(css.includes(`[data-system=${kind}] [data-for]:not([data-for~=${kind}])`), kind)
  assert.ok(css.includes('html:not([data-system]) [data-for]:not([data-for~=other])'))
})
