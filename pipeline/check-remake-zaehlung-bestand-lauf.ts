/**
 * Prozesstest der Ratschen-Zeile in `check-remake-zaehlung-bestand.ts` (13.11.2026): Das Skript liest `public/data` relativ zum Arbeitsordner und
 * läuft hier als eigener Prozess in einer Wegwerf-Kulisse mit genau einer doppelten Staffelnummer weniger als die Grenze, je Reihe eine (`data` ist ein Link auf das
 * echte Verzeichnis, weil der Bau-Import Handlisten liest). Die Yaiba-Anlassfälle sind in der Kulisse rot (Exit 1) und hier erlaubt.
 * Läuft in `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { FranchiseMember } from '../shared/types.ts'
import { BEKANNT_HOECHSTENS } from './lib/remake-zaehlung-bekannt.ts'

const REPO = resolve(import.meta.dirname, '..')
const tsx = pathToFileURL(join(REPO, 'node_modules/tsx/dist/esm/index.mjs')).href

/* Drei Fernsehstaffeln, die dritte nennt sich „Staffel 2": die Nummer 2 kommt doppelt vor (Muster Berserk). */
const reihe = (basis: number, name: string): FranchiseMember[] =>
  [
    { id: basis, name, format: 'TV', jpYear: 1997, episodes: 25, jpStart: '1997-10-07' },
    { id: basis + 1, name: `${name} (2016)`, format: 'TV', jpYear: 2016, episodes: 12, jpStart: '2016-07-01' },
    { id: basis + 2, name: `${name}: Staffel 2`, format: 'TV', jpYear: 2017, episodes: 12, jpStart: '2017-04-07', staffelQuelle: 2 },
  ] as FranchiseMember[]

type Lauf = { status: number | null; stdout: string; stderr: string }

/** Ein Prozess des echten Skripts in einer Wegwerf-Kulisse mit je einer doppelten Staffelnummer je genannter Reihe. */
function lauf(namen: string[]): Lauf {
  const wurzel = mkdtempSync(join(tmpdir(), 'remake-zaehlung-bestand-'))
  try {
    mkdirSync(join(wurzel, 'public/data'), { recursive: true })
    symlinkSync(join(REPO, 'data'), join(wurzel, 'data'), 'junction')
    writeFileSync(join(wurzel, 'public/data/franchises.json'), JSON.stringify(Object.fromEntries(namen.map((name, i) => [i * 10 + 1, reihe(i * 10 + 1, name)]))))
    writeFileSync(join(wurzel, 'public/data/titles.json'), '[]')
    writeFileSync(join(wurzel, 'public/data/ohne-synchro.json'), '[]')
    return spawnSync(process.execPath, ['--import', tsx, join(REPO, 'pipeline/check-remake-zaehlung-bestand.ts')], { cwd: wurzel, encoding: 'utf8', timeout: 90_000 })
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

let rot = 0
function erwarte(was: string, r: Lauf, zeile: string): void {
  if (r.stdout.includes(zeile)) return
  rot++
  console.error(`[check-remake-zaehlung-bestand-lauf] ${was}: Zeile „${zeile}“ fehlt (Exit ${r.status})\n${r.stdout.slice(-1500)}\n${r.stderr.slice(-1500)}`)
}

/* Fall 1: genau eine Reihe weniger als die Grenze — die Kulisse folgt der Ratsche (Bakemonogatari, 18.12.2026: Grenze 3 → 1, bei Grenze 1 bleibt sie leer, bei Grenze 0 (20.12.2026) entfällt der Fall: unter 0 gibt es nichts). */
const unter = ['Alpha', 'Beta', 'Gamma', 'Delta'].slice(0, Math.max(0, BEKANNT_HOECHSTENS - 1))
if (BEKANNT_HOECHSTENS > 0) erwarte('Ratsche', lauf(unter), `Zählung: Bestand ${unter.length} liegt unter der Grenze ${BEKANNT_HOECHSTENS}, Grenze auf ${unter.length} nachziehen`)

/* Fall 2: eine echte doppelte Nummer in einer Reihe, die nicht in der bekannten Liste steht — die Kulisse trägt den Reihen-Fall auch bei Grenze 1. */
erwarte('Neuer Fall', lauf(['Alpha']), 'Zählung: 1 neue doppelte Staffelnummern in Reihen ohne Neuverfilmung: Alpha|2/-')

if (rot) process.exit(1)
console.log('[check-remake-zaehlung-bestand-lauf] 2 Fälle grün (Ratschen-Zeile unter der Grenze, neue doppelte Nummer aus dem echten Skript)')
