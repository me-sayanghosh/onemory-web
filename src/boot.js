// Runs before the page is painted: the drawn word gives way to the string, unless the string never comes.
const root = document.documentElement
root.classList.add('js')
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) root.classList.add('moves')
setTimeout(() => { if (!root.classList.contains('strung')) root.classList.remove('js', 'moves') }, 4000)
