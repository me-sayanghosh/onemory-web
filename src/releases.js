// The newest version, asked of GitHub by the visitor's browser, so that a release needs no change here.
export const REPO = 'me-sayanghosh/onemory-releases'
export const FILE = 'Onemory.dmg'
export const INTEL = 'Onemory-Intel.dmg'

/** What GitHub said, in the words the page needs. `state` is 'out', 'none' (no version yet) or 'unknown'. */
export function read(status, body) {
  if (status === 404) return { state: 'none' }
  const file = status === 200 && Array.isArray(body?.assets) && body.assets.find((a) => a?.name === FILE)
  if (status === 200 && !file) return { state: 'none' }
  const version = String(body?.tag_name ?? '').replace(/^v/, '')
  if (!file || !/^\d+\.\d+\.\d+[\w.-]*$/.test(version)) return { state: 'unknown' }
  const day = new Date(body.published_at)
  return {
    state: 'out',
    version,
    date: isNaN(day) ? '' : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(day),
    size: file.size > 0 ? `${Math.max(1, Math.round(file.size / 1e6))} MB` : '',
    intel: body.assets.some((a) => a?.name === INTEL)
  }
}

export async function newest(get = fetch) {
  try {
    const r = await get(`https://api.github.com/repos/${REPO}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } })
    return read(r.status, r.status === 200 ? await r.json() : null)
  } catch {
    return { state: 'unknown' }
  }
}
