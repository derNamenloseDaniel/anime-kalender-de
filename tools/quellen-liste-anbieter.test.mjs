/**
 * Jede Anbieterliste `daniel-zum-abarbeiten/listen/07-<anbieter>.md`, die der Bau schreiben kann (`pipeline/report-dub-checks.ts`), geht in den Commit
 * (`QUELLEN`, tools/quellen-liste.sh) und zählt als Bot-Datei ohne Leser (`istDatenpfad`). Anlass 22.12.2026: `07-plutotv.md` fehlte in beiden Listen;
 * jeder Bestandsbau verlor den Beleg „check:logic grün“ („der Commit nähme nicht mit: …/07-plutotv.md“), jeder Daten-Deploy prüfte alles noch einmal.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { istDatenpfad } from './pr-nachrechnen.mjs'

const tools = dirname(fileURLToPath(import.meta.url))
const ORDNER = 'daniel-zum-abarbeiten/listen'
/** Kein Streaming-Anbieter oder nie in dieser Liste (RTL+ steht in 10-rtlplus.md, `ZURUECKGESTELLT`). */
const OHNE_LISTE = ['disc', 'kino', 'tv', 'unbekannt', 'rtlplus']

const typen = readFileSync(join(tools, '..', 'shared/types.ts'), 'utf8')
const block = /export const PLATFORMS[^=]*= \{\n([^]*?)\n\}/.exec(typen)?.[1] ?? ''
const anbieter = [...block.matchAll(/^ {2}(\w+): \{ name:/gm)].map((m) => m[1]).filter((p) => !OHNE_LISTE.includes(p))
assert.ok(anbieter.length >= 11 && anbieter.includes('plutotv') && anbieter.includes('netflix'), `PLATFORMS gelesen: ${anbieter.join(', ')}`)

/** `QUELLEN` nach dem Einlesen der Liste in einem Ordner, in dem genau `dateien` liegen. */
function quellen(dateien) {
  const wurzel = mkdtempSync(join(tmpdir(), 'quellen-anbieter-'))
  try {
    mkdirSync(join(wurzel, ORDNER), { recursive: true })
    for (const d of dateien) writeFileSync(join(wurzel, d), 'x\n')
    const skript = join(tools, 'quellen-liste.sh').replaceAll('\\', '/')
    const p = spawnSync('bash', ['-c', `set -euo pipefail; source "$1"; printf '%s\\n' "\${QUELLEN[@]}"`, 'bash', skript], { cwd: wurzel, encoding: 'utf8', windowsHide: true, timeout: 30_000 })
    assert.equal(p.status, 0, p.stderr)
    return p.stdout.split('\n').filter(Boolean)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const dateien = anbieter.map((p) => `${ORDNER}/07-${p}.md`)
const mit = quellen(dateien)
for (const d of dateien) {
  assert.equal(mit.filter((q) => q === d).length, 1, `${d}: geschrieben, also genau einmal in QUELLEN`)
  assert.equal(istDatenpfad(d), true, `${d}: Bot-Datei ohne Leser (BOT_DATEIEN_OHNE_LESER), sonst bewegt jeder Bau den Abdruck des Belegs`)
}
const ohne = quellen([])
assert.equal(ohne.some((q) => dateien.includes(q) && q.endsWith('wow.md')), false, 'nicht geschriebene Liste steht nicht in QUELLEN (sonst warnt jeder Bau „nicht vorhanden“)')
assert.equal(ohne.some((q) => q.includes('*')), false, 'kein unaufgelöstes Muster in QUELLEN')
console.log(`quellen-liste-anbieter: ${dateien.length} Anbieterlisten gehen in den Commit und zählen nicht im Abdruck.`)
