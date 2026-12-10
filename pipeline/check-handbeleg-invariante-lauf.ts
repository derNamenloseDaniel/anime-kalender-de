/**
 * Verdrahtung (N-48): `auslieferungsInvarianten()` (Schritt 13-5 des Baus) bricht ab, wenn ein Titel mit Handbeleg in
 * `data/synchro-von-hand.yaml` (zwei Quellen, ohne Hand-Nein) in `ohne-synchro.json` steht. Der echte Aufrufer läuft gegen eine
 * Kulisse (`AK_ROOT` im Wegwerf-Ordner, Handdaten des Repos nur gelesen); die Kennung kommt aus der Handdatei, nicht aus dem Kopf.
 * Läuft in `check:logic`.
 */
import { lstatSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const kulisse = mkdtempSync(join(tmpdir(), 'handbeleg-invariante-'))
const handDaten = join(kulisse, 'data')
mkdirSync(join(kulisse, 'public', 'data'), { recursive: true })
symlinkSync(join(repo, 'data'), handDaten, 'junction')

process.env.AK_ROOT = kulisse
let verletzt = 0
const pruefe = (name: string, ok: boolean, gefunden?: unknown): void => {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
try {
  const { auslieferungsInvarianten } = await import(pathToFileURL(join(repo, 'pipeline', 'bau', 'auslieferung-pruefen.ts')).href)
  const { loadSynchroVonHand } = await import(pathToFileURL(join(repo, 'pipeline', 'lib', 'curated.ts')).href)
  const { ohneSynchroVonHand } = await import(pathToFileURL(join(repo, 'pipeline', 'bau', 'ohne-beleg.ts')).href)
  const nein = ohneSynchroVonHand() as Set<number>
  const belege = (loadSynchroVonHand() as { anilistId: number }[]).map((e) => e.anilistId).filter((id) => !nein.has(id))
  pruefe('Die Handdatei liefert mindestens zwei Handbelege ohne Hand-Nein (Vorbedingung)', belege.length >= 2, belege)
  const lauf = (ids: number[]): string[] => {
    const titel = (id: number) => ({ id, slug: `t${id}`, titleRomaji: `Fixture ${id}`, jpStart: '2020-01-01', streams: [] })
    writeFileSync(join(kulisse, 'public', 'data', 'titles.json'), '[]')
    writeFileSync(join(kulisse, 'public', 'data', 'cartoons.json'), '[]')
    writeFileSync(join(kulisse, 'public', 'data', 'ohne-synchro.json'), JSON.stringify(ids.map(titel)))
    return (auslieferungsInvarianten([]) as string[]).filter((f) => f.includes('synchro-von-hand.yaml'))
  }
  const treffer = lauf([belege[0]!, belege[1]!])
  pruefe('Zwei Handbelege hinter dem Toggle: zwei Fehler aus dem Aufrufer', treffer.length === 2, treffer)
  pruefe('Die Meldung nennt die Kennung', treffer.some((f) => f.includes(`Titel ${belege[0]}`)), treffer)
  pruefe('Ein Titel ohne Handbeleg hinter dem Toggle: kein Fehler dieser Art', lauf([900001, 900002]).length === 0)
} finally {
  if (lstatSync(handDaten).isSymbolicLink()) unlinkSync(handDaten)
  rmSync(kulisse, { recursive: true, force: true })
}
if (verletzt) process.exit(1)
console.log('\ncheck-handbeleg-invariante-lauf: Prüfungen ok')
