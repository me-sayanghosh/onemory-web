// A small stand-in for the search in the app, honest about being one: words are cut to their stems, words that mean
// the same count as one, and rare words count for more. The app compares meanings with a real model instead.

const SAME = [
  'launch ship release publish deploy rollout golive live',
  'invoice bill receipt payment expense',
  'sign approve authorise authorize confirm okay ok allow',
  'store save keep put hold',
  'postgres postgresql mysql database db sql sqlite',
  'order purchase sale',
  'date day calendar',
  'write format spell type style',
  'dinner lunch eat food restaurant meal supper breakfast',
  'noodle ramyun ramen pasta',
  'meet meeting call appointment standup sync',
  'buy get purchase shop',
  'home house flat apartment live address',
  'phone mobile cell telephone',
  'mail email inbox',
  'password passcode login',
  'colour color shade hue blue red green yellow black white orange purple pink cobalt',
  'birthday born party anniversary',
  'fix repair bug broken error crash',
  'price cost money budget euro dollar pound rupee fee expensive',
  'boss manager lead chief',
  'wife husband partner spouse',
  'kid child daughter son',
  'dog cat pet',
  'fly flight plane airport trip travel holiday vacation',
  'drive car park parking',
  'doctor dentist clinic hospital',
  'medicine pill tablet',
  'allergic allergy',
  'prefer like love favourite favorite want',
  'hate dislike avoid never',
  'book read novel',
  'big large',
  'small little tiny',
  'begin start kick',
  'end finish deadline due stop',
  'move change shift postpone delay reschedule',
  'office work desk',
  'key door lock',
  'test testing qa',
  'repo repository git branch code',
  'server host machine',
  'customer client',
  'designer design',
  'coffee tea drink'
].map((l) => l.split(' '))

const WHEN = new Set('monday tuesday wednesday thursday friday saturday sunday january february march april may june july august september october november december today tomorrow tonight morning evening noon week month spring summer autumn winter'.split(' '))
const STOP = new Set('a an the and or but is are was were be been am do does did we i you he she it they me us my our your his her their its to of in on at for from with by as that this these those there here when where who what which how why should would could can will shall have has had not no if so than then about above into up out some any all please tell say said one now go goes'.split(' '))

export function stem(w) {
  for (const [end, put] of [['ies', 'y'], ['sses', 'ss'], ['ing', ''], ['ed', ''], ['es', 'e'], ['s', '']]) {
    if (w.endsWith(end) && w.length - end.length >= 3 && !w.endsWith('ss')) { w = w.slice(0, -end.length) + put; break }
  }
  if (/([bdgklmnprt])\1$/.test(w)) w = w.slice(0, -1)
  return w.length > 3 ? w.replace(/e$/, '') : w
}

const MEANS = new Map()
SAME.forEach((words, i) => { for (const w of words) { const s = stem(w); if (!MEANS.has(s)) MEANS.set(s, `=${i}`) } })

export function words(text) {
  return (text.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) ?? [])
    .filter((w) => !STOP.has(w) && (w.length > 1 || /\d/.test(w)))
    .map((w) => { const s = stem(w); return { word: w, key: MEANS.get(s) ?? s } })
}

const isTime = (text) => (text.toLowerCase().match(/[a-z0-9:]+/g) ?? []).some((w) => WHEN.has(w) || /^\d{1,2}(:\d\d|am|pm)$/.test(w))

/** The memory that answers best, and the pairs of words that led to it; null when nothing does. */
export function match(question, memories) {
  const ask = words(question)
  if (!ask.length) return null
  const kept = memories.map((m) => ({ m, in: words(m.text) }))
  const seen = (key) => kept.filter((k) => k.in.some((w) => w.key === key)).length
  let best = null
  for (const { m, in: has } of kept) {
    let score = 0
    const pairs = []
    const used = new Set()
    for (const q of ask) {
      if (used.has(q.key)) continue
      const hit = has.find((w) => w.key === q.key)
      if (!hit) continue
      used.add(q.key)
      score += Math.log(1 + (memories.length + 1) / seen(q.key))
      pairs.push([q.word, hit.word])
    }
    if (score && /\bwhen\b|\bwhat (day|time)\b/i.test(question) && isTime(m.text)) score += 0.4
    if (score && (!best || score > best.score)) best = { memory: m, score, pairs }
  }
  return best
}
