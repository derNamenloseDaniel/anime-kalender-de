/* Prüft `prime-liste-namen.mjs` (Kennung, Listenname, Teilnummer, Suchbegriff) mit festen Werten. */
import assert from 'node:assert/strict'
import { kennung, listenName, mitTeilnummer, suchbegriffAus } from './prime-liste-namen.mjs'

assert.equal(kennung('https://www.amazon.de/dp/B0CQ4VL364'), 'B0CQ4VL364')
assert.equal(kennung('https://www.amazon.de/gp/video/detail/amzn1.dv.gti.d1c0-aa'), 'amzn1.dv.gti.d1c0-aa')
assert.equal(kennung('https://watch.amazon.de/detail?gti=amzn1.dv.gti.ab-12'), 'amzn1.dv.gti.ab-12')
assert.equal(kennung('https://www.amazon.de/s?k=Naruto'), undefined)

assert.equal(listenName({ titleDe: 'Katze', titleEn: 'Cats' }), 'Katze (Cats)')
assert.equal(listenName({ titleDe: 'Cats', titleEn: 'cats' }), 'Cats')
assert.equal(listenName({ titleRomaji: 'Mao' }), 'Mao')
assert.equal(listenName({}), '?')

assert.equal(mitTeilnummer('Das Finale', { titleEn: 'The Final Part 4' }), 'Das Finale — Teil 4')
assert.equal(mitTeilnummer('Das Finale Teil 1', { titleEn: 'The Final Part 4' }), 'Das Finale Teil 1')
assert.equal(mitTeilnummer('Das Finale', { titleEn: 'The Final' }), 'Das Finale')

assert.equal(suchbegriffAus('Sailor Moon S Movie: Hearts in Ice'), 'Sailor Moon S Hearts in Ice')
assert.equal(suchbegriffAus('Movie'), 'Movie')
assert.equal(suchbegriffAus(undefined), '')

console.log('prime-liste-namen.test: grün')
