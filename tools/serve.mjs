// Serves the site at http://127.0.0.1:4180 with the headers and redirects Cloudflare Pages will send.
import { createServer } from 'node:http'
import { readFile, stat } from 'node:fs/promises'
import { join, normalize, extname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('..', import.meta.url))
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml', '.webmanifest': 'application/manifest+json' }

export function readHeaders(text) {
  const rules = []
  for (const line of text.split('\n')) {
    if (!line.trim() || line.startsWith('#')) continue
    if (!/^\s/.test(line)) { rules.push({ path: line.trim(), set: {} }); continue }
    const i = line.indexOf(':')
    rules[rules.length - 1].set[line.slice(0, i).trim()] = line.slice(i + 1).trim()
  }
  return rules
}

export function headersFor(rules, path) {
  const out = {}
  for (const r of rules) {
    if (r.path === path || (r.path.endsWith('*') && path.startsWith(r.path.slice(0, -1)))) Object.assign(out, r.set)
  }
  return out
}

export async function serve(port = 4180) {
  const server = createServer(async (req, res) => {
    const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    const rules = readHeaders(await readFile(join(root, '_headers'), 'utf8'))
    const headers = headersFor(rules, path)
    // On this computer there is no https to upgrade to.
    headers['Content-Security-Policy'] = headers['Content-Security-Policy'].replace('; upgrade-insecure-requests', '')
    for (const line of (await readFile(join(root, '_redirects'), 'utf8')).split('\n')) {
      const [from, to, code] = line.split(/\s+/)
      if (from && from === path) { res.writeHead(Number(code), { ...headers, Location: to }).end(); return }
    }
    let file = join(root, normalize(path))
    try {
      if ((await stat(file)).isDirectory()) {
        if (!path.endsWith('/')) { res.writeHead(308, { Location: `${path}/` }).end(); return }
        file = join(file, 'index.html')
      }
      const body = await readFile(file)
      res.writeHead(200, { ...headers, 'Content-Type': types[extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(body)
    } catch {
      res.writeHead(404, { ...headers, 'Content-Type': types['.html'] }).end(await readFile(join(root, '404.html')).catch(() => 'Not found'))
    }
  })
  await new Promise((done) => server.listen(port, '127.0.0.1', done))
  return server
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT) || 4180
  await serve(port)
  console.log(`http://127.0.0.1:${port}`)
}
