import { test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'
import { headersFor, readHeaders } from '../tools/serve.mjs'
import { FILES } from '../src/releases.js'
import { narrow, wide } from '../tools/word.mjs'

const root = fileURLToPath(new URL('..', import.meta.url))
const text = (p) => readFileSync(join(root, p), 'utf8')
const PAGES = ['index.html', 'download/index.html', 'guide/index.html', 'privacy/index.html', '404.html']
const html = Object.fromEntries(PAGES.map((p) => [p, text(p)]))
const words = (h) => h.slice(h.indexOf('<body')).replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ')
const address = (p) => '/' + p.replace(/index\.html$/, '')
const attrs = (h, name) => [...h.matchAll(new RegExp(`\\b${name}="([^"]*)"`, 'g'))].map((m) => m[1])

function file(path) {
  const p = join(root, path)
  return existsSync(p) && statSync(p).isDirectory() ? join(p, 'index.html') : p
}

test('every link within the site leads to a page, and every # to something on it', () => {
  for (const [page, h] of Object.entries(html)) {
    for (const link of [...attrs(h, 'href'), ...attrs(h, 'src')]) {
      if (/^https?:/.test(link)) continue
      const [path, hash] = link.split('#')
      const target = path ? file(path) : join(root, page)
      assert.ok(path === '' || path.startsWith('/'), `${page}: ${link} should start at the root, or the 404 page breaks in folders`)
      assert.ok(existsSync(target), `${page}: ${link} leads nowhere`)
      if (hash) assert.ok(attrs(readFileSync(target, 'utf8'), 'id').includes(hash), `${page}: nothing is called #${hash}`)
    }
  }
})

test('links to other sites go only where they should', () => {
  const allowed = ['https://github.com/me-sayanghosh/onemory-releases', 'https://github.com/rahilp/second-brain-cloudflare', 'https://onemory.pages.dev/']
  for (const [page, h] of Object.entries(html)) {
    for (const link of attrs(h, 'href')) if (/^https?:/.test(link)) assert.ok(allowed.some((a) => link.startsWith(a)), `${page}: ${link}`)
  }
  for (const name of FILES) assert.ok(html['download/index.html'].includes(`"https://github.com/me-sayanghosh/onemory-releases/releases/latest/download/${name}"`), name)
  for (const [, name] of html['download/index.html'].matchAll(/\/latest\/download\/([^"]+)/g)) assert.ok(FILES.includes(name), name)
  assert.match(text('_redirects'), /^\/download-latest https:\/\/github\.com\/me-sayanghosh\/onemory-releases\/releases\/latest\/download\/Onemory\.dmg 302$/m)
})

test('each page has its own title, description, one main heading, and the credit', () => {
  const titles = new Set(), said = new Set()
  for (const [page, h] of Object.entries(html)) {
    const title = h.match(/<title>([^<]+)/)[1], desc = h.match(/name="description" content="([^"]+)/)[1]
    assert.ok(!titles.has(title) && !said.has(desc), page)
    titles.add(title); said.add(desc)
    assert.equal(h.match(/<h1[ >]/g).length, 1, page)
    assert.match(h, /<html lang="en">/)
    assert.match(words(h), /Built from Second Brain by Rahil Pirani , under the MIT License/, page)
    assert.match(h, /<main id="main">/)
    const ids = attrs(h, 'id')
    assert.equal(new Set(ids).size, ids.length, `${page}: an id is used twice`)
    for (const img of h.match(/<img[^>]*>/g) ?? []) assert.match(img, /alt="/)
    if (page !== '404.html') {
      assert.ok(h.includes(`rel="canonical" href="https://onemory.pages.dev${address(page)}"`), page)
      assert.ok(text('sitemap.xml').includes(`<loc>https://onemory.pages.dev${address(page)}</loc>`), page)
    }
  }
})

test('headings do not skip a level', () => {
  for (const [page, h] of Object.entries(html)) {
    let last = 0
    for (const [, n] of h.matchAll(/<h([1-6])/g)) { assert.ok(Number(n) <= last + 1, page); last = Number(n) }
  }
})

test('the words follow the build plan', () => {
  for (const [page, h] of Object.entries(html)) {
    const w = words(h).replace(/Second Brain/g, '')
    assert.ok(!/[—!]/.test(w), `${page}: a long dash or an exclamation mark`)
    assert.ok(!/\bbrains?\b/i.test(w), `${page}: it is a memory, not a brain`)
    assert.ok(!/\p{Extended_Pictographic}/u.test(w), `${page}: an emoji`)
  }
})

test('nothing on a page is refused by its own security policy', () => {
  const rules = readHeaders(text('_headers'))
  const csp = headersFor(rules, '/')['Content-Security-Policy']
  assert.ok(!/unsafe|\*|data:/.test(csp), csp)
  for (const part of ["default-src 'none'", "script-src 'self'", "style-src 'self'", "frame-ancestors 'none'", "base-uri 'none'"]) assert.ok(csp.includes(part), part)
  assert.equal(headersFor(rules, '/guide/')['X-Content-Type-Options'], 'nosniff')
  for (const [page, h] of Object.entries(html)) {
    assert.ok(!/<style|\sstyle=|\son[a-z]+="|javascript:/i.test(h), `${page}: style or script inside the page`)
    for (const s of h.match(/<script[^>]*>[^<]*/g)) assert.match(s, /^<script (type="module" )?src="\/[^"]+">$/, `${page}: ${s}`)
  }
  for (const name of readdirSync(join(root, 'src'))) {
    const asked = text(`src/${name}`).match(/https?:\/\/[^'`"\s)$]+/g) ?? []
    for (const a of asked) assert.ok(/^https:\/\/(api\.)?github\.com\//.test(a), `${name}: ${a}`)
  }
})

test('nothing says that there is no download for a system, or speaks of a Mac where every computer is meant', () => {
  for (const [page, h] of Object.entries(html)) {
    assert.ok(!/not yet for/i.test(h), page)
    assert.ok(!/\b(your|this|another) Mac\b/i.test(h), page)
  }
})

test('the drawn word is the one tools/word.mjs writes, in the page and in the share picture', () => {
  assert.ok(html['index.html'].includes(`id="word-wide" d="${wide()}"`))
  assert.ok(html['index.html'].includes(`id="word-narrow" d="${narrow()}"`))
  assert.ok(text('tools/share.html').includes(`id="word-wide" d="${wide()}"`))
})

test('the first page is light', () => {
  const seen = new Set(['index.html'])
  const add = (p) => {
    if (seen.has(p)) return
    seen.add(p)
    if (p.endsWith('.js')) for (const [, m] of text(p).matchAll(/from '\.\/([^']+)'/g)) add(join(dirname(p), m))
  }
  for (const p of ['styles.css', 'home.css', 'src/boot.js', 'src/system.js', 'src/home.js', 'assets/mark.svg', 'assets/fonts/onest.woff2', 'favicon.ico']) add(p)
  let bytes = 0
  for (const p of seen) { const b = readFileSync(join(root, p)); bytes += /\.(woff2|ico|png)$/.test(p) ? b.length : gzipSync(b).length }
  assert.ok(bytes < 100_000, `${Math.round(bytes / 1000)} KB`)
})

test('everything a page needs is published', () => {
  const list = text('tools/deploy.sh').replace(/\\\n/g, ' ').match(/cp -R (.*) "\$out/)[1].split(/\s+/)
  for (const h of Object.values(html)) for (const link of [...attrs(h, 'href'), ...attrs(h, 'src')]) {
    if (!link.startsWith('/') || link === '/') continue
    const top = link.slice(1).split(/[/#]/)[0]
    if (top) assert.ok(list.includes(top), `${top} is missing in tools/deploy.sh`)
  }
  for (const icon of JSON.parse(text('site.webmanifest')).icons) assert.ok(existsSync(join(root, icon.src)))
  const png = readFileSync(join(root, 'assets/share.png'))
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630])
})
