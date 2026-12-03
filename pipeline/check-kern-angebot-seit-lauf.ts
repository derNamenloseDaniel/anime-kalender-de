/**
 * Verdrahtung „Im Angebot seit“ im Kern: `auslieferungsInvarianten()` (Schritt 13-5 des Baus) meldet eine Kernzeile, deren `angebotSeit`
 * von `titles.json` abweicht; `gleicheKernAngebotSeitAn()` mit den echten Standard-Dateien behebt es. Beides gegen eine Kulisse
 * (`AK_ROOT` im Wegwerf-Ordner, Handdaten nur gelesen). Fehlt der Aufruf in `13-schreiben.ts`, ist genau der Zustand „rot“ der Kulisse der Bau-Zustand.
 */
import { lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const kulisse = mkdtempSync(join(tmpdir(), 'kern-angebot-seit-'))
const handDaten = join(kulisse, 'data')
const daten = join(kulisse, 'public', 'data')
mkdirSync(daten, { recursive: true })
symlinkSync(join(repo, 'data'), handDaten, 'junction')

const seit = { platform: 'netflix', date: '2026-06-01' }
writeFileSync(join(daten, 'titles.json'), JSON.stringify([{ id: 900001, slug: 'a', streams: [], angebotSeit: seit }, { id: 900002, slug: 'b', streams: [], angebotSeit: seit }]))
writeFileSync(join(daten, 'titles-core.json'), JSON.stringify([{ id: 900001, slug: 'a', streams: [] }, { id: 900002, slug: 'b', streams: [], angebotSeit: seit }, { id: 900003, slug: 'cartoon', streams: [] }]))

process.env.AK_ROOT = kulisse
let verletzt = 0
const pruefe = (name: string, ok: boolean, gefunden?: unknown): void => {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(gefunden)}`)
}
try {
  const { auslieferungsInvarianten } = await import(pathToFileURL(join(repo, 'pipeline', 'bau', 'auslieferung-pruefen.ts')).href)
  const { gleicheKernAngebotSeitAn } = await import(pathToFileURL(join(repo, 'pipeline', 'bau', '13-5-kern-angebot-seit.ts')).href)
  const lauf = (): string[] => (auslieferungsInvarianten([]) as string[]).filter((f) => f.includes('Im Angebot seit'))
  const vorher = lauf()
  pruefe('Kern ohne angebotSeit: Aufrufer meldet genau Titel 900001', vorher.length === 1 && vorher[0].startsWith('Titel 900001'), vorher)
  const slim = JSON.parse(readFileSync(join(daten, 'titles.json'), 'utf8'))
  const n = gleicheKernAngebotSeitAn(slim)
  pruefe('Angleichung ändert eine Kernzeile', n === 1, n)
  const nachher = lauf()
  pruefe('danach meldet der Aufrufer nichts (Cartoon ohne Gegenstück stört nicht)', nachher.length === 0, nachher)
  /* Erster Bau ohne Kern: weder Angleichung noch Invariante dürfen an der fehlenden Datei scheitern. */
  unlinkSync(join(daten, 'titles-core.json'))
  pruefe('ohne Kerndatei: Angleichung 0, Aufrufer ohne Meldung', gleicheKernAngebotSeitAn(slim) === 0 && lauf().length === 0)
} finally {
  if (lstatSync(handDaten).isSymbolicLink()) unlinkSync(handDaten)
  rmSync(kulisse, { recursive: true, force: true })
}
if (verletzt) process.exit(1)
console.log('\ncheck-kern-angebot-seit-lauf: 4 Prüfungen ok')
