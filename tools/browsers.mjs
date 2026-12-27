// Looks at every page in one browser and says what does not fit. Playwright is not part of this repository: give the
// path of a playwright-core whose browsers are already on the computer.
//   node tools/browsers.mjs <path of playwright-core> webkit|firefox|chrome [folder for pictures] [only this size]
// Every page is looked at as this computer shows it, and the download page also as Windows, Linux and a phone would.
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { FILES } from '../src/releases.js'
import { serve } from './serve.mjs'

const [where, name = 'webkit', out, only] = process.argv.slice(2)
if (!where) { console.error('Usage: node tools/browsers.mjs <path of playwright-core> webkit|firefox|chrome [folder] [size]'); process.exit(2) }
const playwright = createRequire(import.meta.url)(resolve(where))
const PAGES = { home: '/', download: '/download/', guide: '/guide/', privacy: '/privacy/', lost: '/nothing/here' }
const iphone = playwright.devices['iPhone 13'].userAgent
const phone = { deviceScaleFactor: 3, hasTouch: true, ...(name === 'webkit' ? { isMobile: true, userAgent: iphone } : {}) }
const SIZES = {
  320: { viewport: { width: 320, height: 568 }, ...phone, deviceScaleFactor: 2 },
  375: { viewport: { width: 375, height: 812 }, ...phone },
  430: { viewport: { width: 430, height: 932 }, ...phone },
  landscape: { viewport: { width: 812, height: 375 }, ...phone },
  768: { viewport: { width: 768, height: 1024 }, ...phone, deviceScaleFactor: 2 },
  1280: { viewport: { width: 1280, height: 800 } },
  1920: { viewport: { width: 1920, height: 1080 } }
}

// Which computers the download page is shown to besides this one, by what their browsers say.
const OTHERS = {
  windows: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:146.0) Gecko/20100101 Firefox/146.0',
  linux: 'Mozilla/5.0 (X11; Linux x86_64; rv:146.0) Gecko/20100101 Firefox/146.0',
  none: 'Mozilla/5.0 (X11; Linux aarch64; rv:146.0) Gecko/20100101 Firefox/146.0',
  phone: iphone
}

/** Runs in the page: what sticks out, what lies over something else, and what is too small for a finger. */
function look(touch) {
  const bad = [], vw = document.documentElement.clientWidth, y = scrollY
  const say = (el) => `${el.tagName.toLowerCase()} "${(el.textContent || el.getAttribute('src') || '').trim().replace(/\s+/g, ' ').slice(0, 30)}"`
  if (document.documentElement.scrollWidth > vw) bad.push(`the page is ${document.documentElement.scrollWidth} wide in ${vw}`)
  const lines = []
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  for (let n; (n = walk.nextNode());) {
    const el = n.parentElement
    if (!n.data.trim() || el.closest('.unseen, .skip, textarea, [hidden]') || getComputedStyle(el).visibility === 'hidden') continue
    if (parseFloat(getComputedStyle(el).fontSize) < 14) bad.push(`${say(el)} is ${getComputedStyle(el).fontSize}`)
    const r = document.createRange(); r.selectNodeContents(n)
    for (const b of r.getClientRects()) {
      if (b.width < 1) continue
      if (b.left < -1 || b.right > vw + 1) bad.push(`${say(el)} runs from ${Math.round(b.left)} to ${Math.round(b.right)} in ${vw}`)
      // The letters themselves fill only the middle of a line.
      const cut = b.height * 0.28
      lines.push({ el, l: b.left, r: b.right, t: b.top + cut, b: b.bottom - cut })
    }
  }
  // Where the string lies at rest. Names, underlined words and the crossed out line are meant to touch it.
  const { X, Y, W, n } = window.string.line
  for (const l of lines) {
    if (l.el.closest('[data-thread], .line, .versions')) continue
    for (let i = 0; i < n; i++) {
      const w = W[i] / 2 - 1
      if (X[i] + w > l.l && X[i] - w < l.r && Y[i] + w > l.t + y && Y[i] - w < l.b + y) { bad.push(`the string lies over ${say(l.el)}`); break }
    }
  }
  for (const el of document.querySelectorAll('img')) {
    const b = el.getBoundingClientRect()
    lines.push({ el, l: b.left, r: b.right, t: b.top, b: b.bottom })
  }
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const a = lines[i], b = lines[j]
    if (a.el !== b.el && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1) bad.push(`${say(a.el)} lies over ${say(b.el)} at ${Math.round(a.t + y)}`)
  }
  if (touch) for (const el of document.querySelectorAll('a, button')) {
    if (el.closest('.skip') || (el.tagName === 'A' && getComputedStyle(el).display === 'inline' && el.closest('p, dd, li') && !el.closest('nav'))) continue
    const b = el.getBoundingClientRect()
    if (b.width && (b.height < 40 || b.width < 40)) bad.push(`${say(el)} is ${Math.round(b.width)} by ${Math.round(b.height)}`)
  }
  for (const f of document.fonts) if (f.status === 'error') bad.push(`the font ${f.family} did not load`)
  if (!document.fonts.check('800 40px Onest')) bad.push('Onest is not there')
  return bad
}

const server = await serve(0)
const site = `http://127.0.0.1:${server.address().port}`
const browser = await (name === 'chrome' ? playwright.chromium.launch({ channel: 'chrome' }) : playwright[name].launch())
let wrong = 0
if (out) mkdirSync(out, { recursive: true })
for (const [size, options] of Object.entries(SIZES)) {
  if (only && only !== size) continue
  const context = await browser.newContext(options)
  // No version is asked of GitHub, so that nothing here depends on the network.
  await context.route('https://api.github.com/**', (r) => r.fulfill({ status: 200, json: { tag_name: 'v0.1.0', published_at: '2027-01-02T10:00:00Z', assets: FILES.map((name) => ({ name, size: 81e6 })) }, headers: { 'access-control-allow-origin': '*' } }))
  const visits = [...Object.entries(PAGES), ...Object.keys(OTHERS).map((who) => [`download-${who}`, PAGES.download, OTHERS[who]])]
  for (const [title, path, ua] of visits) {
    const page = await context.newPage(), bad = []
    if (ua) await page.addInitScript((said) => {
      for (const [k, v] of Object.entries({ userAgent: said, userAgentData: undefined, platform: '', maxTouchPoints: 0 })) Object.defineProperty(navigator, k, { get: () => v })
    }, ua)
    page.on('console', (m) => { if (/error|warning/.test(m.type()) && !(title === 'lost' && /404/.test(m.text()))) bad.push(`console: ${m.text()}`) })
    page.on('pageerror', (e) => bad.push(`error: ${e.message}`))
    page.on('requestfailed', (r) => bad.push(`failed: ${r.url()} ${r.failure()?.errorText}`))
    page.on('response', (r) => { if (r.status() >= 400 && new URL(r.url()).pathname !== PAGES.lost) bad.push(`${r.status()}: ${r.url()}`) })
    await page.goto(site + path)
    await page.waitForFunction(() => window.string && document.documentElement.classList.contains('strung'))
    await page.waitForTimeout(title === 'home' ? 2300 : 1400)
    bad.push(...await page.evaluate(look, !!options.hasTouch))
    const high = options.viewport.height, all = await page.evaluate(() => document.documentElement.scrollHeight)
    for (let y = 0, i = 0; out && y < all; y += high, i++) {
      await page.evaluate((to) => scrollTo({ top: to, behavior: 'instant' }), y)
      await page.waitForTimeout(150)
      await page.waitForFunction(() => !window.string.awake, null, { timeout: 3000 }).catch(() => {})
      await page.screenshot({ path: join(out, `${name}-${title}-${size}-${String(i).padStart(2, '0')}.png`), scale: 'css', caret: 'initial' })   // hiding the caret would need a style that the policy refuses
    }
    await page.evaluate(() => scrollTo({ top: 0, behavior: 'instant' }))
    const slept = await page.waitForFunction(() => !window.string.awake, null, { timeout: 6000 }).then(() => true, () => false)
    if (!slept) bad.push('the string does not go to sleep')
    wrong += bad.length
    console.log(`${name} ${size} ${title}: ${bad.length ? `\n  ${[...new Set(bad)].join('\n  ')}` : 'good'}`)
    await page.close()
  }
  await context.close()
}
await browser.close()
server.close()
process.exitCode = wrong ? 1 : 0
