/**
 * Prüft die Netzfestigkeit von `tools/tmdb-bilddatum-bestand.mjs` (19.12.2026, PR 7322/7331): Im teilweisen Checkout lud git jede Dateifassung einzeln
 * nach (300 s Verbindungsfrist) und riss die Job-Frist. Jetzt: ein gesammelter Abruf, Lesen mit Frist und einer Wiederholung; bleibt das Netz aus,
 * ist das Ergebnis „nicht prüfbar (Netz)“ mit Exit-Code 3 — nie „VERSTÖSSE: 0“, nie ein Verstoß. Kulisse: eingespeistes `git` (kein Netz, kein Klon).
 * Aufruf: node tools/tmdb-bilddatum-netz.test.mjs
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { commitsMitBlob, DATEIEN, GitNetzFehler, verlaufAusGit } from './tmdb-bilddatum.mjs'
import { EXIT_NETZ, pruefeBestand } from './tmdb-bilddatum-bestand.mjs'
import { liesMarken } from './quarantaene.mjs'

const A = 'a'.repeat(40)
const B = 'b'.repeat(40)
const BLOB_A = '1'.repeat(40)
const BLOB_B = '2'.repeat(40)
const NULL = '0'.repeat(40)
const PROMISOR = 'fatal: unable to access \'https://github.com/x/y/\': Connection timed out after 300009 milliseconds\nfatal: could not fetch dbd61096 from promisor remote'

function fehlerMit(text, code) {
  return Object.assign(new Error(`Command failed: git show\n${text}`), { stderr: text, code })
}

/** Attrappe für `git`: zwei Commits (A älter, B neuer); `show` je Commit über `lesen(hash, nr)` (Text oder Wurf). */
function kulisse(lesen, { promisor = true } = {}) {
  const aufrufe = { show: 0, config: 0, log: 0 }
  const git = (...args) => {
    if (args[0] === 'log') {
      aufrufe.log++
      return `@${A} 2026-10-07\n\n:000000 100644 ${NULL} ${BLOB_A} A\tdata/x.json\n@${B} 2026-10-11\n\n:100644 100644 ${BLOB_A} ${BLOB_B} M\tdata/x.json\n`
    }
    if (args[0] === 'config') {
      aufrufe.config++
      if (promisor === 'fehlt') throw fehlerMit('', 1)
      if (promisor === false) return 'false\n'
      return 'true\n'
    }
    aufrufe.show++
    return lesen(args[1].split(':')[0], aufrufe.show)
  }
  return { git, aufrufe }
}

const fassung = (hash) => JSON.stringify(hash === A ? { 1: { p: '/a.jpg', w: 2, h: 3, inhaltAm: '2026-10-07' } } : { 1: { p: '/a.jpg', w: 2, h: 3, inhaltAm: '2026-10-07' }, 2: { p: '/b.jpg', w: 2, h: 3, inhaltAm: '2026-10-11' } })

// 1) Gutfall: EIN gesammelter Abruf mit beiden Blobs, beide Fassungen gelesen.
{
  const geholt = []
  const { git } = kulisse(fassung)
  const verlauf = verlaufAusGit('data/x.json', { git, holen: (ids) => geholt.push(ids) })
  assert.equal(verlauf.length, 2)
  assert.deepEqual(verlauf.map((s) => s.tag), ['2026-10-07', '2026-10-11'], 'älteste zuerst')
  assert.deepEqual(geholt, [[BLOB_A, BLOB_B]], 'ein Abruf, beide Blobs')
}

// 2) Kein teilweiser Checkout: nichts wird geholt.
{
  for (const promisor of [false, 'fehlt']) {
    const geholt = []
    const { git } = kulisse(fassung, { promisor })
    assert.equal(verlaufAusGit('data/x.json', { git, holen: (ids) => geholt.push(ids) }).length, 2)
    assert.equal(geholt.length, 0, 'vollständiger Klon: kein Abruf')
  }
}

// 3) Der gesammelte Abruf scheitert: folgenlos, gelesen wird trotzdem.
{
  const { git } = kulisse(fassung)
  const verlauf = verlaufAusGit('data/x.json', { git, holen: () => { throw new Error('Netz weg') } })
  assert.equal(verlauf.length, 2, 'Abruf-Fehler allein ist kein Urteil')
}

// 4) Ein einzelner Netzfehler beim Lesen: eine Wiederholung genügt.
{
  const { git, aufrufe } = kulisse((h, nr) => (nr === 1 ? (() => { throw fehlerMit(PROMISOR, 128) })() : fassung(h)))
  assert.equal(verlaufAusGit('data/x.json', { git, holen: () => {} }).length, 2)
  assert.equal(aufrufe.show, 3, 'erster Versuch gescheitert, dann beide Fassungen')
}

// 5) Bleibender Netzfehler (Meldung) und Frist (ETIMEDOUT): GitNetzFehler nach genau zwei Versuchen je Fassung.
for (const werfen of [() => { throw fehlerMit(PROMISOR, 128) }, () => { throw fehlerMit('', 'ETIMEDOUT') }]) {
  const { git, aufrufe } = kulisse(werfen)
  assert.throws(() => verlaufAusGit('data/x.json', { git, holen: () => {} }), GitNetzFehler)
  assert.equal(aufrufe.show, 2, 'zwei Versuche, nicht mehr')
}

// 6) Nicht lesbare Fassung ohne Netzbezug wird übersprungen wie bisher; Netzfehler im log ebenso gemeldet.
{
  const { git } = kulisse((h) => { if (h === A) throw fehlerMit('fatal: path \'data/x.json\' does not exist in ' + h, 128); return fassung(h) })
  assert.equal(verlaufAusGit('data/x.json', { git, holen: () => {} }).length, 1, 'eine Fassung fehlt, die andere zählt')
  const { git: kaputt } = kulisse(fassung)
  const logNetz = (...args) => { if (args[0] === 'log') throw fehlerMit(PROMISOR, 128); return kaputt(...args) }
  assert.throws(() => verlaufAusGit('data/x.json', { git: logNetz }), GitNetzFehler)
  const logAnders = (...args) => { if (args[0] === 'log') throw fehlerMit('fatal: not a git repository', 128); return kaputt(...args) }
  assert.throws(() => verlaufAusGit('data/x.json', { git: logAnders }), (e) => !(e instanceof GitNetzFehler), 'anderer Fehler bleibt ein Fehler')
}

// 6b) Ein Löschcommit trägt die Null-Kennung: sie wird nie zum Abruf vorgemerkt (ein Abruf mit ihr schlüge als Ganzes fehl).
{
  const log = `@${A} 2026-10-07\n\n:000000 100644 ${NULL} ${BLOB_A} A\tdata/x.json\n@${B} 2026-10-11\n\n:100644 000000 ${BLOB_A} ${NULL} D\tdata/x.json\n`
  const c = commitsMitBlob(() => log, 'data/x.json')
  assert.deepEqual(c.map((x) => x.blob), [BLOB_A, null])
  assert.deepEqual(c.map((x) => x.tag), ['2026-10-07', '2026-10-11'])
}

// 7) Die Prüfung als Ganzes: Wurzel mit den drei Dateien; grün = 0, Datum nach Commit = 1, Netz = 3 ohne Grün-Zeile.
const wurzel = mkdtempSync(join(import.meta.dirname, '..', '.tmp-bilddatum-netz-'))
try {
  mkdirSync(join(wurzel, 'data'))
  const inhalt = (tag) => JSON.stringify({ 1: { p: '/a.jpg', w: 2, h: 3, inhaltAm: tag } })
  for (const { datei } of DATEIEN) writeFileSync(join(wurzel, datei), inhalt('2026-10-07'))
  let stand = '2026-10-07'
  const lesen = () => inhalt(stand)
  const gruen = pruefeBestand(wurzel, { git: kulisse(lesen).git, holen: () => {} })
  assert.equal(gruen.code, 0)
  assert.equal(gruen.verstoesse, 0)
  assert.equal(gruen.aus.filter((z) => z.includes('1 datierte Einträge')).length, DATEIEN.length)

  stand = '2026-10-09'
  for (const { datei } of DATEIEN) writeFileSync(join(wurzel, datei), inhalt(stand))
  const rot = pruefeBestand(wurzel, { git: kulisse(lesen).git, holen: () => {} })
  assert.equal(rot.code, 1, 'Datum 09.10. nach Commit 07.10.: Verstoß')
  assert.equal(rot.verstoesse, DATEIEN.length)
  assert.deepEqual(liesMarken(rot.aus.join('\n')).map((m) => [m.titleId, m.pruefung, m.grund]), DATEIEN.map(({ datei }) => [1, 'tmdb-bilddatum', `Abruf 2026-10-09 in ${datei} liegt nach dem ersten Commit (2026-10-07)`]), 'je Verstoß eine Titelmarke')
  assert.deepEqual(liesMarken(gruen.aus.join('\n')), [], 'ohne Verstoß keine Marke')

  const netz = pruefeBestand(wurzel, { git: kulisse(() => { throw fehlerMit(PROMISOR, 128) }).git, holen: () => {} })
  assert.equal(netz.code, EXIT_NETZ)
  assert.equal(EXIT_NETZ, 3)
  assert.ok(netz.verstoesse === null && ![...netz.aus, ...netz.fehler].some((z) => z.includes('VERSTÖSSE')), 'kein „VERSTÖSSE: 0“ bei Netzfehler')
  assert.ok(netz.fehler.some((z) => z.includes('nicht prüfbar (Netz)')))

  const anders = (...args) => { if (args[0] === 'log') throw fehlerMit('fatal: not a git repository', 128); return '' }
  assert.throws(() => pruefeBestand(wurzel, { git: anders }), (e) => !(e instanceof GitNetzFehler), 'ein anderer Git-Fehler ist kein Netzfehler und bricht ab')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('TMDB-Bilddatum Netz: alle Zusicherungen halten.')
