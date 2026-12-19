/**
 * Test für `tools/bau-vergleich-eingaben.mjs` (N-701): Eine Cache-Eingabe, die der Ersatz-Cache nicht schreibt, steht als „nicht mitgemessen“
 * im Ergebnis (nie still „gleich“), und die TV-Zuordnung wird je Bau gezählt: eine TV-Änderung erscheint mit Pfeil, keine Änderung bleibt „unverändert“.
 * Soll-Literale, je Rolle zwei Glieder.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { liesRegister, liesTvStand, nichtMitgemessen, tvStand, tvZeile, tvZeileFuerAblagen } from './bau-vergleich-eingaben.mjs'

const register = {
  dateien: {
    'anilist-katalog.json': { bauBraucht: true, fehlt: 'ohne-synchro.json bleibt stehen (nebendateien.ts), Sendeplatz-Suche läuft leer' },
    'anilist-by-id.json': { bauBraucht: true, fehlt: 'Bau bricht ab' },
    'neue-quelle.json': { bauBraucht: true, fehlt: 'Rückfall auf {}; der Bau meldet die Zahl' },
    'covers': { bauBraucht: false, fehlt: 'Wird neu geladen' },
  },
}

// Fehlende Cache-Eingabe: Warnzeile je Datei, die der Bau braucht und der Ersatz nicht schreibt (sortiert, ohne bauBraucht=false).
assert.deepEqual(nichtMitgemessen(register, ['anilist-by-id.json']), [
  'nicht mitgemessen: Katalogpfad (ohne-synchro.json, Sendeplatz-Suche, Umzugs-Riegel, Eltern-Kanten) — anilist-katalog.json fehlt im Ersatz-Cache (ohne-synchro.json bleibt stehen (nebendateien.ts), Sendeplatz-Suche läuft leer); ein „gleich“ sagt dazu nichts. Mit --katalog bauen.',
  'nicht mitgemessen: neue-quelle.json — neue-quelle.json fehlt im Ersatz-Cache (Rückfall auf {}); ein „gleich“ sagt dazu nichts.',
])
// Alles geschrieben (mit --katalog, neue Quelle ergänzt): keine Zeile; leeres oder fehlendes Register: keine Zeile.
assert.deepEqual(nichtMitgemessen(register, ['anilist-by-id.json', 'anilist-katalog.json', 'neue-quelle.json']), [])
assert.deepEqual(nichtMitgemessen({}, []), [])
assert.deepEqual(nichtMitgemessen(undefined, []), [])

// TV-Zählung: nur Fernsehtermine, Nummer nur wenn nicht durchgezählt.
const ev = (platform, episode, assumed) => ({ platform, ...(episode !== undefined ? { episode } : {}), ...(assumed ? { episodeCountAssumed: true } : {}) })
const basis = tvStand([ev('tv', 1), ev('tv', 2, true), ev('tv'), ev('netflix', 3)])
assert.deepEqual(basis, { termine: 3, mitNummer: 1 })
const kandidat = tvStand([ev('tv', 1), ev('tv', 2), ev('tv', 3), ev('tv', 4), ev('netflix', 3)])
assert.deepEqual(kandidat, { termine: 4, mitNummer: 4 })
assert.deepEqual(tvStand(undefined), { termine: 0, mitNummer: 0 })
// TV-Änderung wird erkannt (Pfeil), keine Änderung bleibt „unverändert“.
assert.equal(tvZeile(basis, kandidat), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 3 → 4 Termine, 1 → 4 mit Folgennummer aus der Liste')
assert.equal(tvZeile(basis, basis), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 3 Termine, 1 mit Folgennummer aus der Liste (unverändert)')
assert.equal(tvZeile({ termine: 5, mitNummer: 2 }, { termine: 5, mitNummer: 7 }), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 5 Termine, 2 → 7 mit Folgennummer aus der Liste')

// Aus Ablagen lesen (Wegwerf-Ordner im Temp-Verzeichnis): Datei als Liste oder als Objekt mit `events`; fehlt sie, steht es da.
const wurzel = mkdtempSync(path.join(tmpdir(), 'bau-vergleich-eingaben-'))
try {
  const ablage = (name, inhalt) => {
    const ort = path.join(wurzel, name)
    mkdirSync(path.join(ort, 'public/data'), { recursive: true })
    if (inhalt !== undefined) writeFileSync(path.join(ort, 'public/data/events.json'), JSON.stringify(inhalt))
    return ort
  }
  const a = ablage('a', [ev('tv', 1), ev('tv', 2, true)])
  const b = ablage('b', { events: [ev('tv', 1), ev('tv', 2), ev('tv', 3)] })
  const leer = ablage('leer', undefined)
  assert.deepEqual(liesTvStand(a), { termine: 2, mitNummer: 1 })
  assert.deepEqual(liesTvStand(b), { termine: 3, mitNummer: 3 })
  assert.equal(liesTvStand(leer), undefined)
  assert.equal(tvZeileFuerAblagen(a, b), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 2 → 3 Termine, 1 → 3 mit Folgennummer aus der Liste')
  assert.equal(tvZeileFuerAblagen(a, a), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 2 Termine, 1 mit Folgennummer aus der Liste (unverändert)')
  assert.equal(tvZeileFuerAblagen(a, leer), 'TV-Zuordnung: nicht gezählt — eine Seite hat public/data/events.json nicht geschrieben.')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Register der Basis: gelesen; fehlt es in der Basis, keine Eingabe gebraucht; jeder andere Fehler wird geworfen.
assert.deepEqual(liesRegister(() => '{"dateien":{"x.json":{"bauBraucht":true}}}', 'abc'), { dateien: { 'x.json': { bauBraucht: true } } })
assert.deepEqual(liesRegister(() => { throw new Error("fatal: path 'data/cache-register.json' does not exist in 'abc'") }, 'abc'), {})
assert.throws(() => liesRegister(() => { throw new Error('fatal: anderer git-Fehler') }, 'abc'), /anderer git-Fehler/)
assert.throws(() => liesRegister(() => '{kaputt', 'abc'), SyntaxError)

// Verdrahtung: das Werkzeug druckt die Zeilen am Anfang, bei „gleich“ und vor „VERSCHIEDEN“.
const werkzeug = readFileSync(new URL('./bau-vergleich.mjs', import.meta.url), 'utf8')
assert.match(werkzeug, /nichtMitgemessen\(liesRegister\(git, basis\), ersatzCacheDateien\(KATALOG_CACHE\)\)/)
assert.equal(werkzeug.split('tvZeileFuerAblagen(a, b)').length - 1, 2, 'TV-Zeile bei gleich und bei verschieden')
assert.equal(werkzeug.split('...ungemessen').length - 1, 3, '„nicht mitgemessen“ am Anfang, bei gleich und bei verschieden')

console.log('bau-vergleich-eingaben.test: ok')
