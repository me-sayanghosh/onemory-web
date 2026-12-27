// The newest version, asked of GitHub by the visitor's browser, so that a release needs no change here.
export const REPO = 'me-sayanghosh/onemory-releases'
export const FILES = ['Onemory.dmg', 'Onemory-Intel.dmg', 'Onemory-Windows.exe', 'Onemory-Linux.deb', 'Onemory-Linux.AppImage', 'SHA256SUMS']

/**
 * What GitHub said, in the words the page needs. `state` is 'out', 'none' (no version yet) or 'unknown'. `files` has
 * the name and size of every file that is there.
 */
export function read(status, body) {
  if (status === 404) return { state: 'none' }
  const files = {}
  for (const a of status === 200 && Array.isArray(body?.assets) ? body.assets : []) {
    if (FILES.includes(a?.name)) files[a.name] = a.size > 0 ? `${Math.max(1, Math.round(a.size / 1e6))} MB` : ''
  }
  if (status === 200 && !Object.keys(files).some((name) => name !== 'SHA256SUMS')) return { state: 'none' }
  const version = String(body?.tag_name ?? '').replace(/^v/, '')
  if (status !== 200 || !/^\d+\.\d+\.\d+[\w.-]*$/.test(version)) return { state: 'unknown' }
  const day = new Date(body.published_at)
  return {
    state: 'out',
    version,
    date: isNaN(day) ? '' : new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(day),
    files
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
