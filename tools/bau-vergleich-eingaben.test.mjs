/**
 * Test für `tools/bau-vergleich-eingaben.mjs` (N-701): Eine Cache-Eingabe, die der Ersatz-Cache nicht schreibt, steht als „nicht mitgemessen“
 * im Ergebnis (nie still „gleich“), und die TV-Zuordnung wird je Bau gezählt: eine TV-Änderung erscheint mit Pfeil, keine Änderung bleibt „unverändert“.
 * Soll-Literale, je Rolle zwei Glieder.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { releasesAusTvProgramm } from '../pipeline/lib/tv-termine.ts'
import { expandEvents } from '../shared/logic.ts'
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

// TV-Zählung an echt erzeugten Daten: `releasesAusTvProgramm` und `expandEvents` bauen die Termine wie der Bau. Titel 1 hat eine Wikipedia-Liste (Release mit
// `folgenBelegt`), Titel 2 keine (durchgezählt). `sichtungsZahl` setzt `episodeCountAssumed` bei BEIDEN: das Merkmal am Termin unterscheidet sie nicht.
const titles = new Map([1, 2].map((id) => [id, { id, franchiseId: id, format: 'TV', episodes: 3, titleDe: `Titel ${id}` }]))
const sendung = (titleId, tag, folge) => ({ titleId, titel: `T${titleId}`, folge, sender: 'TOGGO', start: `2026-09-${tag}T16:00:00+02:00`, ende: `2026-09-${tag}T16:20:00+02:00`, gesehenAm: '2026-09-01' })
const wiki = { 1: { seite: 'W', url: 'u', folgen: [{ nr: 1, dt: 'Alpha' }, { nr: 2, dt: 'Beta' }] } }
const sendungen = [sendung(1, 10, 'Alpha'), sendung(1, 11, 'Beta'), sendung(2, 10, 'Gamma'), sendung(2, 11, 'Delta')]
const releases = releasesAusTvProgramm(sendungen, titles, [], wiki)
const events = releases.flatMap(expandEvents)
assert.deepEqual(releases.map((r) => [r.slug, r.folgenBelegt === true]), [['auto-1-tv-toggo', true], ['auto-2-tv-toggo', false]])
assert.ok(events.length === 4 && events.every((e) => e.platform === 'tv' && e.episode !== undefined && e.episodeCountAssumed === true), 'Form des Erzeugers: Nummer und episodeCountAssumed an jedem TV-Termin')
const basis = tvStand(events, releases)
assert.deepEqual(basis, { termine: 4, mitNummer: 2 })
// Die Liste des zweiten Titels kommt dazu: seine zwei Termine zählen jetzt als aus der Liste, die des ersten bleiben.
const releasesNeu = releasesAusTvProgramm(sendungen, titles, [], { ...wiki, 2: { seite: 'W', url: 'u', folgen: [{ nr: 1, dt: 'Gamma' }, { nr: 2, dt: 'Delta' }] } })
const eventsNeu = releasesNeu.flatMap(expandEvents)
const kandidat = tvStand(eventsNeu, releasesNeu)
assert.deepEqual(kandidat, { termine: 4, mitNummer: 4 })
// Nur Fernsehen zählt; ohne Release-Liste oder ohne Daten gibt es keine Nummer aus der Liste.
assert.deepEqual(tvStand([...events, { platform: 'netflix', releaseSlug: 'auto-1-tv-toggo', episode: 3 }], releases), basis)
assert.deepEqual(tvStand(events, []), { termine: 4, mitNummer: 0 })
assert.deepEqual(tvStand(undefined, undefined), { termine: 0, mitNummer: 0 })
// TV-Änderung wird erkannt (Pfeil), keine Änderung bleibt „unverändert“.
assert.equal(tvZeile(basis, kandidat), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 4 Termine, 2 → 4 mit Folgennummer aus der Liste')
assert.equal(tvZeile(basis, basis), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 4 Termine, 2 mit Folgennummer aus der Liste (unverändert)')
assert.equal(tvZeile({ termine: 5, mitNummer: 2 }, { termine: 5, mitNummer: 7 }), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 5 Termine, 2 → 7 mit Folgennummer aus der Liste')

// Aus Ablagen lesen (Wegwerf-Ordner im Temp-Verzeichnis): Dateien als Liste oder als Objekt mit `events` bzw. `releases`; fehlt eine, steht es da.
const wurzel = mkdtempSync(path.join(tmpdir(), 'bau-vergleich-eingaben-'))
try {
  const ablage = (name, ev, rel) => {
    const ort = path.join(wurzel, name)
    mkdirSync(path.join(ort, 'public/data'), { recursive: true })
    if (ev !== undefined) writeFileSync(path.join(ort, 'public/data/events.json'), JSON.stringify(ev))
    if (rel !== undefined) writeFileSync(path.join(ort, 'public/data/releases.json'), JSON.stringify(rel))
    return ort
  }
  const nichtGezaehlt = 'TV-Zuordnung: nicht gezählt — eine Seite hat public/data/events.json oder releases.json nicht geschrieben.'
  const a = ablage('a', events, releases)
  const b = ablage('b', { events: eventsNeu }, { releases: releasesNeu })
  const leer = ablage('leer', undefined, undefined)
  const ohneReleases = ablage('ohne-releases', events, undefined)
  assert.deepEqual(liesTvStand(a), { termine: 4, mitNummer: 2 })
  assert.deepEqual(liesTvStand(b), { termine: 4, mitNummer: 4 })
  assert.equal(liesTvStand(leer), undefined)
  assert.equal(liesTvStand(ohneReleases), undefined)
  assert.equal(tvZeileFuerAblagen(a, b), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 4 Termine, 2 → 4 mit Folgennummer aus der Liste')
  assert.equal(tvZeileFuerAblagen(a, a), 'TV-Zuordnung (data/tv-programm.json, in beiden Bauten): 4 Termine, 2 mit Folgennummer aus der Liste (unverändert)')
  assert.equal(tvZeileFuerAblagen(a, leer), nichtGezaehlt)
  assert.equal(tvZeileFuerAblagen(a, ohneReleases), nichtGezaehlt)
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
