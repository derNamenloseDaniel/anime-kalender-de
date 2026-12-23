// Zusicherung: CineStar mit 0 Filmen bei erreichten Standorten ist Erfolg (lastOk wandert); nur „kein Standort“ und „keine Kinoliste“ sind Misserfolg (11.12.2026).
// Läuft `main()` selbst mit eingespeistem Abruf: der Aufruf von recordSource in main ist die Fehlerstelle des Alarms „seit 18 Tagen ohne Erfolg“.
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'cinestar-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data'), { recursive: true })
const { gesundheitMeldung, main } = await import('../pipeline/fetch-cinestar.ts')
const DATEI = join(wurzel, 'data', ['source', 'health.json'].join('-'))
const lies = () => JSON.parse(readFileSync(DATEI, 'utf8')).cinestar
const neu = () => rmSync(DATEI, { force: true })

type Abruf = <T>(pfad: string) => Promise<T | null>
const abruf = (liste: unknown, show: (pfad: string) => unknown): Abruf =>
  (async (pfad: string) => (pfad === '/api/cinema/' ? liste : show(pfad))) as Abruf
/** Kinoprogramm ohne Anime, Form wie im Kopfkommentar des Sammlers. */
const programm = (datetime = '2999-01-01T20:00:00', attributes = ['LANG_DE']) => [{ title: 'Kein Anime', showtimes: [{ datetime, attributes }] }]
const zwei = [{ id: 1, city: 'A' }, { id: 2, city: 'B' }]

neu()
await main(abruf(zwei, () => programm()), 0)
assert.ok(lies().lastOk, 'beide Standorte antworten, 0 Anime-Filme: Erfolg')
assert.equal(lies().lastCount, 0)

neu()
await main(abruf(zwei, (p) => (p.includes('/1/') ? programm() : null)), 0)
assert.ok(lies().lastOk, 'ein Standort fehlt, 0 Filme: weiter Erfolg')

neu()
await main(abruf(zwei, (p) => (p.includes('/1/') ? programm() : [])), 0)
assert.ok(lies().lastOk, 'erster Standort lesbar, letzter ohne Programm: Erfolg')

/* Format geändert: alle Standorte antworten, aber keine Vorstellung hat Tag und Fassung (leer, anderes Datumsfeld, andere Kürzel). */
for (const [name, antwort] of [['leeres Programm', []], ['Datum anders', programm('01.01.2999')], ['Fassung anders', programm(undefined, ['SPRACHE_DEUTSCH'])]] as const) {
  neu()
  await main(abruf(zwei, () => antwort), 0)
  assert.equal(lies().lastOk, undefined, `${name}: kein Erfolg`)
  assert.match(lies().lastError, /Format geändert/, name)
}

neu()
await main(abruf(zwei, () => null), 0)
assert.equal(lies().lastOk, undefined, 'kein Standort erreichbar: kein Erfolg')
assert.match(lies().lastError, /kein Standort/)

neu()
await main(abruf(null, () => []), 0)
assert.equal(lies().lastOk, undefined, 'keine Kinoliste: kein Erfolg')
assert.match(lies().lastError, /Kinoliste/)

assert.deepEqual(gesundheitMeldung(42, 3, 0, 1), [0, '3 Standorte nicht erreichbar', 39])
assert.deepEqual(gesundheitMeldung(42, 42, 0, 0), [0, 'kein Standort erreichbar', 0])
console.log('cinestar-gesundheit: ok')
