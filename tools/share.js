// Draws the word with the same string as the first page, once, and stops.
import { Rope } from '../src/string.js'
import { Line, fromSvg } from '../src/path.js'
import { COLOURS } from '../src/route.js'

const d = document.querySelector('.word path').getAttribute('d')
await document.fonts.load('800 40px Onest')
const b = document.querySelector('.word').getBoundingClientRect(), k = b.width / 1200, S = 17
const line = new Line(7)
const pts = fromSvg(d, 7).map(([x, y]) => [b.left + (x + 60) * k, b.top + (y + 190) * k])
pts.forEach((p, i) => line.width(S + (32 * k - S) * Math.min(1, (pts.length - i) / 36)).to(p))
const [x, y] = pts[pts.length - 1]
line.width(S).to([x - 40, y + 4], [x - 84, y + 40], [x - 92, y + 130], [x - 60, y + 230], [x - 70, 700]).mark('all')
line.build([{ name: 'all', top: 0, bottom: 630, slow: 0.2 }])
const rope = new Rope(document.getElementById('string'), { still: true })
rope.size(1200, 630)
rope.lay(line, [{ top: -10, bottom: 900, ...COLOURS.marigold }])
rope.pull(line.n - 1, line.n)
rope.snap()
