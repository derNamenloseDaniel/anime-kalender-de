/**
 * Test für tools/ansicht-tv-reihe.mjs (Wischreihe „Im Fernsehen“ in der Woche): getestet werden ohne Browser (a) die Meldung des Ergebnisses
 * (`meldeTvReihe`) und (b) der Frühausstieg von `pruefeTvReihe`, wenn `data/meta.json` der gebauten App fehlt oder kein `generatedAt` trägt. Die
 * Messung selbst braucht Browser und gebaute App (`ansicht-bild.mjs --handy`); die Regeln testet tv-reihe-urteil.test.mjs.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { meldeTvReihe, pruefeTvReihe } from './ansicht-tv-reihe.mjs'

function melde(ergebnisse) {
  const zeilen = []
  const alt = console.log
  console.log = (...a) => zeilen.push(a.join(' '))
  try {
    return { rot: meldeTvReihe(ergebnisse), aus: zeilen.join('\n') }
  } finally {
    console.log = alt
  }
}

const gruen = melde([
  { thema: 'dunkel', kacheln: 12, minKnopf: 44, scrollBreite: 360, fehler: [] },
  { thema: 'hell', kacheln: 12, minKnopf: 46.5, scrollBreite: 360, fehler: [] },
])
assert.equal(gruen.rot, false)
assert.equal(
  gruen.aus,
  '\nTV-Wischreihe (Woche, 360 px, 12 TV-Termine an einem Tag): ok\n  dunkel: 12 Kacheln, Knopf min 44 px, Seitenbreite 360 px\n  hell: 12 Kacheln, Knopf min 46.5 px, Seitenbreite 360 px',
)

const rot = melde([
  { thema: 'dunkel', kacheln: 12, minKnopf: 44, scrollBreite: 360, fehler: [] },
  { thema: 'hell', kacheln: 11, minKnopf: 40, scrollBreite: 380, fehler: ['Reihe: nicht eine Reihe', 'Rand: Ecke eckig'] },
])
assert.equal(rot.rot, true)
assert.equal(
  rot.aus,
  '\nTV-Wischreihe (Woche, 360 px, 12 TV-Termine an einem Tag): \n  dunkel: 12 Kacheln, Knopf min 44 px, Seitenbreite 360 px\n  hell: 11 Kacheln, Knopf min 40 px, Seitenbreite 380 px\n  ✕ hell: Reihe: nicht eine Reihe\n  ✕ hell: Rand: Ecke eckig',
)

// Frühausstieg ohne Messwerte: Striche statt Zahlen, der Fehler trägt den Grund.
const nurFehler = melde([{ thema: '-', fehler: ['data/meta.json nicht lesbar'] }])
assert.equal(nurFehler.rot, true)
assert.equal(nurFehler.aus, '\nTV-Wischreihe (Woche, 360 px, 12 TV-Termine an einem Tag): \n  -: - Kacheln, Knopf min - px, Seitenbreite - px\n  ✕ -: data/meta.json nicht lesbar')
assert.equal(melde([{ thema: 'dunkel', kacheln: 0, minKnopf: 0, scrollBreite: 0, fehler: [] }]).aus.split('\n')[2], '  dunkel: 0 Kacheln, Knopf min 0 px, Seitenbreite 0 px', 'Null ist eine Zahl, kein Strich')

// pruefeTvReihe: meta.json fehlt / ohne generatedAt → ein Eintrag mit dem Grund, ohne einen Browser zu starten.
const dist = mkdtempSync(join(tmpdir(), 'tv-reihe-'))
try {
  const fehlt = await pruefeTvReihe(dist)
  assert.equal(fehlt.length, 1)
  assert.equal(fehlt[0].thema, '-')
  assert.equal(fehlt[0].fehler.length, 1)
  assert.match(fehlt[0].fehler[0], new RegExp(`^data/meta\\.json in ${dist.replace(/[\\^$.*+?()[\]{}|]/g, '\\$&')} nicht lesbar \\(ENOENT`))
  mkdirSync(join(dist, 'data'))
  writeFileSync(join(dist, 'data', 'meta.json'), JSON.stringify({ andere: 1 }))
  const ohneZeit = await pruefeTvReihe(dist)
  assert.equal(ohneZeit.length, 1)
  assert.match(ohneZeit[0].fehler[0], /nicht lesbar \(Cannot read properties of undefined/, 'meta.json ohne generatedAt: derselbe Ausstieg')
  writeFileSync(join(dist, 'data', 'meta.json'), '{kaputt')
  assert.match((await pruefeTvReihe(dist))[0].fehler[0], /nicht lesbar \(/, 'kaputtes JSON: derselbe Ausstieg')
} finally {
  rmSync(dist, { recursive: true, force: true })
}
console.log('ansicht-tv-reihe.test: ok')
