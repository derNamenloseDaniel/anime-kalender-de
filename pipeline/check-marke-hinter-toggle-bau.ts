/**
 * Verdrahtung der Titelmarke für Titel hinter dem Schalter (24.12.2026, PR 7985): Der echte Bauschritt (`schreibeKernUndNews`) bricht an DD-06 ab und
 * druckt für die Zeile genau eine Marke, obwohl der Titel nur in `ohne-synchro.json` steht. Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`), ohne Netz.
 */
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { DataMeta, Release, ReleaseEvent, Title } from '../shared/types.ts'
import { liesMarken } from '../tools/quarantaene.mjs'

const wurzel = mkdtempSync(join(tmpdir(), 'marke-hinter-toggle-'))
const handDaten = join(import.meta.dirname, '..', 'data')
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
for (const datei of readdirSync(handDaten).filter((d) => d.endsWith('.yaml'))) copyFileSync(join(handDaten, datei), join(wurzel, 'data', datei))
cpSync(join(handDaten, 'curated'), join(wurzel, 'data', 'curated'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'anisearch-dubs.json'), JSON.stringify({ 900001: '-', 900002: 'd', 900003: '-' }))
writeFileSync(join(wurzel, 'public', 'data', 'ohne-synchro.json'), JSON.stringify([900001, 900002, 900003].map((id) => ({ id, titleRomaji: `Probe ${id}`, jpStart: '2020-01-01', anisearchId: id - 100_000 }))))
process.env.AK_ROOT = wurzel
const { schreibeKernUndNews } = await import('./bau/13-5-kerndateien.ts')

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  console.log(`  ${ok ? '✔' : '✖'} ${name}${ok || ist === undefined ? '' : ` — ${JSON.stringify(ist)}`}`)
  if (!ok) fehler++
}

/** Fährt den Bauschritt bis zum Abbruch; `process.exit` wird zur Ausnahme, damit Exit-Code und Ausgabe hier ankommen. */
function bisAbbruch(): { code: unknown; ausgabe: string } {
  const echt = { exit: process.exit, log: console.log, error: console.error }
  const zeilen: string[] = []
  let code: unknown
  console.log = console.error = (...a: unknown[]) => void zeilen.push(a.join(' '))
  process.exit = ((c: unknown) => {
    code = c
    throw new Error('Abbruch')
  }) as typeof process.exit
  try {
    schreibeKernUndNews({ releases: [] as Release[], events: [] as ReleaseEvent[], titles: new Map<number, Title>(), meta: {} as DataMeta, bekannteSeiten: new Map() })
  } catch (e) {
    if ((e as Error).message !== 'Abbruch') throw e
  } finally {
    process.exit = echt.exit
    console.log = echt.log
    console.error = echt.error
  }
  return { code, ausgabe: zeilen.join('\n') }
}

try {
  const { code, ausgabe } = bisAbbruch()
  const befunde = ausgabe.split('\n').filter((z) => /^\s*✖/.test(z))
  pruefe('der Bau bricht mit Exit 1 an genau einem Befund ab', code === 1 && befunde.length === 1 && befunde[0]!.includes('Titel 900002 (Probe 900002): hinter dem Toggle'), { code, befunde })
  const marken = liesMarken(ausgabe)
  pruefe('der Befund trägt genau eine Marke mit Kennung und Name', JSON.stringify(marken.map((m) => [m.titleId, m.namen])) === '[[900002,["Probe 900002"]]]', marken)
  pruefe('die Marke nennt seine aniSearch-Seite: Unter ihr führt der Sammel-PR die Marke, die draußen bleiben soll', JSON.stringify(marken[0]?.seite) === '{"id":800002,"titel":[900002]}', marken)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('\nMarke für Titel hinter dem Schalter: grün.')
