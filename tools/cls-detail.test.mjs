import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { CPU_DROSSEL, DETAIL_ROUTEN, FENSTER, GRENZE_DETAIL, LAEUFE, VERZOEGERUNG, dateiName, dateiZaehler, detailAusgeben, detailUrteil, verzoegerungFuer } from './cls-detail.mjs'
import { ROUTEN } from './cls-erstladen.mjs'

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
assert.equal(verzoegerungFuer('https://anime-kalender.de/data/titles-rest.json'), VERZOEGERUNG.voll)
assert.equal(verzoegerungFuer('https://anime-kalender.de/data/titles-core.json'), VERZOEGERUNG.kern)
assert.equal(verzoegerungFuer('https://anime-kalender.de/data/news.json'), VERZOEGERUNG.sonst)
assert.ok(VERZOEGERUNG.kern < VERZOEGERUNG.sonst && VERZOEGERUNG.sonst < VERZOEGERUNG.voll)

// Handy-Fenster und Drosselung wie im Befund (412x823, CPU 4x), Titel-Seite statt Liste
assert.deepEqual(FENSTER, { width: 412, height: 823 })
assert.equal(CPU_DROSSEL, 4)
assert.deepEqual(DETAIL_ROUTEN, ['#/datenbank?t=21', '#/datenbank?t=4477'], 'der Titel aus PR 7361 und einer, dessen Kopf sich mit der Reihe ändert')
assert.deepEqual(ROUTEN.filter((r) => r.startsWith('#/datenbank')), ['#/datenbank', '#/datenbank?sort=titel', '#/datenbank?q=wolf'], 'Vorgabe, Sortierung und Suche')

// Die Prüfsumme des Baus fällt weg, auch mit Bindestrich darin; Datendateien (auch mit acht Zeichen hinter dem Strich) und Paketnamen mit Bindestrich bleiben
assert.deepEqual(
  ['assets/MonthView-CB7q9C-T.js', 'assets/i18n-spaet-CzFJNDG7.js', 'data/titles-core.json?v=1', 'data/probe-abcdefgh.json'].map((p) => dateiName(`https://x.invalid/${p}`)),
  ['MonthView.js', 'i18n-spaet.js', 'titles-core.json', 'probe-abcdefgh.json'],
)
{
  const z = dateiZaehler(['a.json', 'MonthView.js', 'b.json'])
  z.da('https://x.invalid/assets/MonthView-CB7q9C-T.js')
  assert.deepEqual(z.fehlt(), ['a.json', 'b.json'], 'genannt wird, was noch fehlt')
}

// Ende der Messung: erst wenn volle Titel und Reihen da waren, sonst ist der Lauf blind
{
  const z = dateiZaehler()
  let fertig = false
  void z.alle.then(() => (fertig = true))
  z.da('https://anime-kalender.de/data/titles-core.json')
  z.da('https://anime-kalender.de/data/titles.json?v=abc')
  await null
  assert.deepEqual([z.voll(), fertig], [false, false], 'ohne Reihen noch nicht fertig')
  z.da('https://anime-kalender.de/data/franchises.json?v=abc')
  await null
  await null
  assert.deepEqual([z.voll(), fertig], [true, true])
}

// Verdrahtung: cls-erstladen (Tor im Job PR-Aussehen) fährt die Probe mit, sonst bliebe sie ohne Workflow-Änderung stumm
const erstladen = readFileSync(new URL('./cls-erstladen.mjs', import.meta.url), 'utf8')
assert.match(erstladen, /detailAusgeben\(await detailMessen\(/, 'cls-erstladen ruft die Detail-Probe')

// Urteil je Titel-Seite: die zweite zählt wie die erste, und ein blinder Lauf ist rot
{
  const seite = (route, cls, voll = true) => ({ route, laeufe: [{ cls, voll, eintraege: [] }], urteil: detailUrteil([cls]) })
  const echt = console.log
  const code = (seiten) => {
    const zeilen = []
    console.log = (z) => void zeilen.push(z)
    process.exitCode = 0
    detailAusgeben(seiten, GRENZE_DETAIL)
    const [rot, text] = [process.exitCode, zeilen.join('\n')]
    process.exitCode = 0
    console.log = echt
    return [rot, text]
  }
  assert.equal(code([seite('#/a', 0.01), seite('#/b', 0.02)])[0], 0)
  assert.equal(code([seite('#/a', 0.01), seite('#/b', 0.19)])[0], 1, 'der Sprung der zweiten Seite macht das Tor rot')
  assert.equal(code([seite('#/a', 0.19), seite('#/b', 0.01)])[0], 1)
  assert.match(code([seite('#/a', 0.01), seite('#/b', 0.02)])[1], /cls-detail #\/a .*\n.*\ncls-detail #\/b /, 'jede Seite steht im Protokoll')
  const blind = code([seite('#/a', 0.01), seite('#/b', 0, false)])
  assert.ok(blind[0] === 1 && blind[1].includes('NIE ABGERUFEN'), 'ohne Reihen oder volle Titel ist der Lauf rot')
}
console.log('cls-detail: Urteil (Maximum, Grenze 0,05), Verzögerungen, Fenster und Verdrahtung in Ordnung')
