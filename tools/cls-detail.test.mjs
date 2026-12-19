import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CPU_DROSSEL, DETAIL_ROUTE, FENSTER, GRENZE_DETAIL, LAEUFE, VERZOEGERUNG, detailUrteil, verzoegerungFuer } from './cls-detail.mjs'

// Grenze: der Sprung aus PR 7361 (0,067, im CI-Lighthouse 0,111) muss rot sein, der Rest nach dem Fix (0,0024) grün
assert.equal(GRENZE_DETAIL, 0.05)
assert.equal(detailUrteil([0.067]).ok, false)
assert.equal(detailUrteil([0.111]).ok, false)
assert.equal(detailUrteil([0.0024]).ok, true)
assert.equal(detailUrteil([0.05]).ok, false, 'die Grenze selbst ist schon zu hoch (wie bei cls-erstladen: >= Grenze)')

// Das Maximum zählt: ein Lauf von drei, der den Sprung trifft, macht die Probe rot (Flackern)
assert.deepEqual(detailUrteil([0.0022, 0.0692, 0.0022]), { max: 0.0692, ok: false })
assert.deepEqual(detailUrteil([0.0022, 0.0024, 0.0022]), { max: 0.0024, ok: true })
// Ohne Läufe ist die Messung blind und darf nie grün sein
assert.equal(detailUrteil([]).ok, false)
assert.ok(LAEUFE >= 3, 'mindestens drei Läufe, sonst fällt das Flackern durch')

// Nachlade-Reihenfolge: der Kern kommt zuerst, die volle Titeldatei zuletzt
assert.equal(verzoegerungFuer('https://anime-kalender.de/data/titles.json'), VERZOEGERUNG.voll)
assert.equal(verzoegerungFuer('https://anime-kalender.de/data/titles.json?v=abc'), VERZOEGERUNG.voll)
assert.equal(verzoegerungFuer('https://anime-kalender.de/data/titles-core.json'), VERZOEGERUNG.kern)
assert.equal(verzoegerungFuer('https://anime-kalender.de/data/news.json'), VERZOEGERUNG.sonst)
assert.ok(VERZOEGERUNG.kern < VERZOEGERUNG.sonst && VERZOEGERUNG.sonst < VERZOEGERUNG.voll)

// Handy-Fenster und Drosselung wie im Befund (412x823, CPU 4x), Titel-Seite statt Liste
assert.deepEqual(FENSTER, { width: 412, height: 823 })
assert.equal(CPU_DROSSEL, 4)
assert.match(DETAIL_ROUTE, /^#\/datenbank\?t=\d+$/)

// Verdrahtung: cls-erstladen (Tor im Job PR-Aussehen) fährt die Probe mit, sonst bliebe sie ohne Workflow-Änderung stumm
const erstladen = readFileSync(new URL('./cls-erstladen.mjs', import.meta.url), 'utf8')
assert.match(erstladen, /detailAusgeben\(await detailMessen\(/, 'cls-erstladen ruft die Detail-Probe')
console.log('cls-detail: Urteil (Maximum, Grenze 0,05), Verzögerungen, Fenster und Verdrahtung in Ordnung')
