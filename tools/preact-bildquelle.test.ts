import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createElement } from 'preact'
import '../web/src/lib/preact-bildquelle.ts'

test('img: srcSet und src stehen hinter loading, sonst lädt Preact verdeckte Bilder sofort', () => {
  const vnode = createElement('img', { src: 'a.jpg', srcSet: 'a.jpg 1x', sizes: '50vw', loading: 'lazy' })
  assert.deepEqual(Object.keys(vnode.props as object), ['sizes', 'loading', 'srcSet', 'src'])
})

test('img ohne Quelle bekommt keine leere, andere Elemente bleiben unverändert', () => {
  assert.deepEqual(Object.keys(createElement('img', { alt: '' }).props as object), ['alt'])
  assert.deepEqual(Object.keys(createElement('iframe', { src: 'x', title: 't' }).props as object), ['src', 'title'])
})

test('der Start der Seite lädt die Regel', () => {
  assert.match(readFileSync(new URL('../web/src/main.tsx', import.meta.url), 'utf8'), /^import '\.\/lib\/preact-bildquelle\.ts'$/m)
})
