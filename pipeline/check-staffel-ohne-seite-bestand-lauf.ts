/**
 * Prozesstest von `check-staffel-ohne-seite-bestand.ts` (Prüfer 5710, A5): das echte Skript läuft als eigener Prozess in einer Wegwerf-Kulisse
 * (`public/data/{titles-core,releases}.json`, `public/data/folgen/*`, Uhr fest). Geprüft wird der Ausgabevertrag je Ausgang: genau eine Zeile
 * `VERSTÖSSE: <n>` (Frühausgang, grün, Fund) und je Fund eine Titelmarke (`QUARANTAENE`). Läuft in `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const REPO = join(import.meta.dirname, '..')
const SKRIPT = 'pipeline/check-staffel-ohne-seite-bestand.ts'
const JETZT = '2026-12-02T12:00:00Z'
const ID = -900011

type Kulisse = { titel: object[]; termine: object[]; s?: unknown[] }
const titel = [{ id: -900010, titleEn: 'Vor' }, { id: ID, titleEn: 'Mitte', staffeln: [{ nr: 1, folgen: 8 }] }, { id: -900012, titleEn: 'Nach', episodes: 12 }]
const termin = (titleId: number, ab: number, am = '2027-03-24') => ({ slug: `t${titleId}-${ab}`, titleId, schedule: { firstEpisodeDate: am, firstEpisodeNumber: ab, episodeCount: 8 } })

function lauf(k: Kulisse): { status: number | null; aus: string } {
  const wurzel = mkdtempSync(join(tmpdir(), 'staffel-ohne-seite-'))
  try {
    mkdirSync(join(wurzel, 'public/data/folgen'), { recursive: true })
    writeFileSync(join(wurzel, 'public/data/titles-core.json'), JSON.stringify({ titles: k.titel }))
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify({ releases: k.termine }))
    if (k.s) writeFileSync(join(wurzel, `public/data/folgen/${ID}.json`), JSON.stringify({ f: [], de: [], s: k.s }))
    const huelle = join(wurzel, 'huelle.mts')
    const uhr = pathToFileURL(join(REPO, 'tools/feste-uhr.ts')).href
    const ziel = pathToFileURL(join(REPO, SKRIPT)).href
    writeFileSync(huelle, `${[`import { festeUhr } from '${uhr}'`, `festeUhr('${JETZT}')`, `await import('${ziel}')`].join('\n')}\n`)
    const tsx = join(REPO, 'node_modules/tsx/dist/cli.mjs')
    const r = spawnSync(process.execPath, [tsx, huelle], { cwd: wurzel, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 90_000, windowsHide: true })
    return { status: r.status, aus: `${r.stdout}${r.stderr}` }
  } finally {
    rmSync(wurzel, { recursive: true, force: true, maxRetries: 3 })
  }
}

let fehler = 0
function fall(name: string, k: Kulisse, exit: 0 | 1, verstoesse: number, marken: string[]): void {
  const r = lauf(k)
  const zeilen = r.aus.split(/\r?\n/)
  const vz = zeilen.filter((z) => z.startsWith('VERSTÖSSE:'))
  const mz = zeilen.filter((z) => z.startsWith('QUARANTAENE ')).map((z) => (JSON.parse(z.slice(12)) as { titleId: number; pruefung: string }))
  const ist = mz.map((m) => `${m.titleId}:${m.pruefung}`)
  const ok = r.status === exit && vz.length === 1 && vz[0] === `VERSTÖSSE: ${verstoesse}` && JSON.stringify(ist) === JSON.stringify(marken)
  if (ok) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}: Exit ${r.status} (soll ${exit}), Zeilen ${JSON.stringify(vz)} (soll VERSTÖSSE: ${verstoesse}), Marken ${JSON.stringify(ist)}\n${r.aus.slice(-1200)}`)
}

fall('nichts gelesen: Frühausgang mit VERSTÖSSE: 1', { titel: [], termine: [] }, 1, 1, [])
fall('Staffel 2 mit Reiter: grün mit VERSTÖSSE: 0', { titel, termine: [termin(ID, 9)], s: [[1, 1, 8], [2, 9, 16]] }, 0, 0, [])
fall('vergangener Termin zählt nicht: grün', { titel, termine: [termin(ID, 9, '2026-12-01')] }, 0, 0, [])
fall('Staffel 2 ohne Datei: zwei Marken, VERSTÖSSE: 2', { titel, termine: [termin(ID, 9)] }, 1, 2, [`${ID}:staffel-ohne-seite`, `${ID}:staffel-ohne-reiter`])
fall('Datei mit Grenzen, aber ohne Reiter ab Folge 9: nur die Reiter-Marke', { titel, termine: [termin(ID, 9)], s: [[1, 1, 8], [2, 10, 16]] }, 1, 1, [`${ID}:staffel-ohne-reiter`])

const bestandsliste = readFileSync(join(REPO, 'tools/check-bestand-liste.txt'), 'utf8').split('\n').map((z) => z.trim())
if (bestandsliste.includes(SKRIPT)) console.log('  ✓ Wächter steht in tools/check-bestand-liste.txt')
else {
  fehler++
  console.error(`  ✖ ${SKRIPT} fehlt in tools/check-bestand-liste.txt`)
}
console.log(`${fehler ? '✖' : '✓'} check-staffel-ohne-seite-bestand-lauf: ${fehler} Fehler`)
process.exit(fehler ? 1 : 0)
