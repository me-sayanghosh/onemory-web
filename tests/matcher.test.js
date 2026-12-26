import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { match, stem } from '../src/matcher.js'
import { EXAMPLES } from '../src/examples.js'

const yours = { id: 'yours', text: 'The launch moved to Tuesday.' }
const ask = (q, extra = [yours]) => match(q, [...EXAMPLES, ...extra])?.memory.id ?? null

test('the examples are the ones written in the page', () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  for (const e of EXAMPLES) assert.ok(page.includes(`<li data-id="${e.id}"><q>${e.text}</q> <span>Saved in ${e.from}</span></li>`), e.id)
})

test('it finds what was meant with other words', () => {
  for (const [q, id] of [
    ['When do we ship?', 'yours'],
    ['what day is the release', 'yours'],
    ['When are we shipping?', 'yours'],
    ['who approves bills?', 'bills'],
    ['Who signs the bills?', 'bills'],
    ['which database did we pick', 'store'],
    ['where do we keep purchases?', 'store'],
    ['how should I format days?', 'dates']
  ]) assert.equal(ask(q), id, q)
})

test('it says nothing when nothing fits', () => {
  for (const q of ['', '???', 'What is the weather like?', 'the of and', 'Where is my umbrella']) assert.equal(ask(q), null, q)
  assert.equal(ask('When do we ship?', []), null)
})

test('it finds what a visitor typed, whatever it is', () => {
  assert.equal(ask('what is my dog called', [{ id: 'yours', text: 'My dog is called Biscuit' }]), 'yours')
  assert.equal(ask('¿dónde vive Zoë?', [{ id: 'yours', text: 'Zoe vive en Lisboa' }]), 'yours')
  assert.equal(ask('<b>launch</b>', [yours]), 'yours')
})

test('it says which words led there', () => {
  assert.deepEqual(match('When do we ship?', [yours]).pairs, [['ship', 'launch']])
})

test('stems', () => {
  for (const [a, b] of [['shipping', 'ship'], ['invoices', 'invoice'], ['stored', 'store'], ['bills', 'bill'], ['parties', 'party'], ['moved', 'move']]) assert.equal(stem(a), stem(b))
})
