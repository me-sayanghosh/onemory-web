# Onemory website

The page for [Onemory](https://github.com/me-sayanghosh/onemory-releases), one memory for every AI tool, kept on your own
computer. Plain HTML, CSS and JavaScript: no dependencies and no build step.

```sh
npm start        # http://127.0.0.1:4180, with the headers and redirects of the real site
npm test         # links, pages, headers, words, the string, and what the demonstration finds
npm run deploy   # tests, then publishes to Cloudflare Pages
```

Pushing to GitHub publishes nothing.

## The idea

One string runs through the whole first page. It writes the name in one stroke, is threaded through the names of the AI
tools, is tied into a knot where something is saved and tugged where it is asked for, and ends in the footer. It is a real
string: take hold of it anywhere, pull, and let go. [`docs/storyboard.md`](docs/storyboard.md) has every scene.

| | |
|---|---|
| `index.html`, `home.css` | the first page |
| `download/`, `guide/`, `privacy/`, `404.html`, `page.css` | the other pages |
| `styles.css` | colours, type, header, buttons and footer of every page |
| `src/path.js` | the line the string lies on: curves, knots, crossings, and how fast its end goes |
| `src/string.js` | the string itself: points held by its length and by weak springs, drawn on one canvas |
| `src/route.js` | where the line goes on the first page, measured from the words |
| `src/page.js` | the same on the other pages: hanging from the top, or down the margin |
| `src/stage.js`, `src/hands.js` | what joins the string to scrolling, and to a mouse or a finger |
| `src/demo.js`, `src/matcher.js`, `src/examples.js` | the part to play with, its small list of words that mean the same, and its examples |
| `src/releases.js` | the newest version, asked of GitHub by the visitor's browser |
| `tools/word.mjs` | the letters of the name; after a change run `npm run word` |
| `tools/pictures.sh` | draws `assets/share.png` and the icons again, on a Mac with Google Chrome |
| `tools/browsers.mjs` | looks at every page in WebKit or Firefox at seven sizes, with a `playwright-core` from elsewhere |
| `tools/deploy.sh` | publishes only what a visitor needs; `--dry` writes it to `dist` instead |

The string is worked out only near the window, and nothing runs while it lies still. With reduced motion the whole line is
laid out at once and stays. Without JavaScript the name is an SVG of the same line, and every scene reads as text.

## Publishing

The site is meant for Cloudflare Pages at `https://onemory.pages.dev`. Sign in once with `npx wrangler login`, make the
project once with `npx wrangler pages project create onemory --production-branch main`, commit, then `npm run deploy`.
If it gets another address, change it in the pages, `sitemap.xml` and `robots.txt`.

A new version of the app needs no change here. The download page reads it from the releases repository and expects a file
called `Onemory.dmg` in it, and `Onemory-Intel.dmg` beside it for Intel Macs; until there is one, the page says that the first version is not out yet. `/download-latest`
goes straight to that file.

`_headers` allows scripts, styles, fonts and pictures from the site only, and one connection: to GitHub, for the version.
Styles or scripts written inside a page would not run.

## Where it comes from

Onemory is built from [Second Brain](https://github.com/rahilp/second-brain-cloudflare) by Rahil Pirani, under the MIT
License. The words, the design and the code of this site are its own. The typefaces are Onest and Martian Mono, under the
OFL; their licenses are in `assets/fonts`.
