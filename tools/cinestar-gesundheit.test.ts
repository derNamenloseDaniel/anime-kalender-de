// Zusicherung: CineStar mit 0 Filmen bei erreichten Standorten ist Erfolg (lastOk wandert), nur „kein Standort“ ist Misserfolg (11.12.2026).
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'cinestar-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data'), { recursive: true })
const { recordSource } = await import('../pipeline/lib/health.ts')
const { gesundheitMeldung } = await import('../pipeline/fetch-cinestar.ts')
const lies = () => JSON.parse(readFileSync(join(wurzel, 'data', ['source', 'health.json'].join('-')), 'utf8')).cinestar

recordSource('cinestar', ...gesundheitMeldung(42, 0, 0))
assert.ok(lies().lastOk, '42 Standorte erreicht, 0 Filme: Erfolg')
assert.equal(lies().lastError, undefined)

recordSource('cinestar', ...gesundheitMeldung(42, 3, 0))
assert.ok(lies().lastOk, 'einzelne Ausfälle bei 0 Filmen: weiter Erfolg')

const vorher = lies().lastOk
await new Promise((r) => setTimeout(r, 5))
recordSource('cinestar', ...gesundheitMeldung(42, 42, 0))
assert.equal(lies().lastOk, vorher, 'kein Standort erreichbar: lastOk bleibt stehen')
assert.match(lies().lastError, /kein Standort/)
console.log('cinestar-gesundheit: ok')
