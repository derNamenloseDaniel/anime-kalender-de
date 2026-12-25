#!/usr/bin/env node
/**
 * Zeitprobe: baut und prüft den Bestand an künftigen Tagen und meldet, was dann allein durch Zeitablauf rot wird. Anlass: Am 25.12.2026 standen zwei
 * Bauabbrüche fest (01.01. und 01.02.2027), die ohne neue Daten kamen; gefunden wurden sie nur, weil jemand die Uhr von Hand vorstellte.
 *
 *   node tools/zeitprobe.mjs                  alle Zeitpunkte der nächsten 100 Tage (`tools/zeitprobe-punkte.mjs`)
 *   node tools/zeitprobe.mjs --tage 8         nur die nächsten 8 Tage (Vorschlag für den täglichen Lauf)
 *   node tools/zeitprobe.mjs --punkt 2027-02  nur Zeitpunkte, deren UTC-Zeit so beginnt
 *   --repo <ordner>   geprüftes Repo (Vorgabe: dieses)
 *   --basis <ref>     Stand, der geprüft wird (Vorgabe HEAD; nicht Eingechecktes sieht die Probe nicht)
 *   --cache <ordner>  echter `data/cache` (Vorgabe: der im Arbeitsbaum, sonst ein Ersatz aus dem Bestand)
 *   --ohne-logik      ohne `check:logic` und die Erweiterung
 *   --ablage <ordner> volle Ausgaben je Zeitpunkt behalten
 *
 * Je Zeitpunkt: Bau, Arbeitslisten, `check:bestand` und die Prüfungen aus `bestand-bauen.yml`; `check:logic` und die Erweiterung nur heute, an Neujahr
 * 00:30 Berlin und am letzten Zeitpunkt. Zuerst läuft alles mit der Uhr von heute, gemeldet wird nur, was dort fehlt (`tools/zeitprobe-urteil.mjs`).
 * Gearbeitet wird in einem eigenen Klon unter dem Temp-Ordner, ohne Netz (`tools/netz-aus.cjs`); der Arbeitsbaum bleibt unberührt.
 *
 * Exit 0 = nichts kommt durch Zeitablauf, 1 = Befunde, 2 = Probe unbrauchbar (Bau schon heute rot, kein Zeitpunkt, falscher Aufruf).
 */
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { parseArgs } from 'node:util'
import { toIsoDate } from '../shared/time.ts'
import { wartAufSchwerenLauf } from './schwerer-lauf.mjs'
import { legeKlonAn, setzeZurueck } from './zeitprobe-kulisse.mjs'
import { fahrePunkt, umgebung } from './zeitprobe-lauf.mjs'
import { HORIZONT_TAGE, kurzform, zeitpunkte } from './zeitprobe-punkte.mjs'
import { bericht, urteile } from './zeitprobe-urteil.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const VORLADER = ['uhr-versatz.cjs', 'netz-aus.cjs']
const OPTIONEN = {
  tage: { type: 'string', default: String(HORIZONT_TAGE) },
  punkt: { type: 'string', default: '' },
  repo: { type: 'string', default: WURZEL },
  basis: { type: 'string', default: 'HEAD' },
  cache: { type: 'string' },
  'ohne-logik': { type: 'boolean', default: false },
  ablage: { type: 'string' },
}

/** Welche Zeitpunkte gefahren werden und welche davon mit `check:logic`: Neujahr nach Mitternacht (die meisten Kanten auf einmal) und der letzte. */
export function plan(heute, { tage, punkt, 'ohne-logik': ohneLogik }) {
  const punkte = zeitpunkte(heute, Number(tage)).filter((p) => p.iso.startsWith(punkt))
  return punkte.map((p, i) => ({ ...p, alles: !ohneLogik && (i === punkte.length - 1 || p.iso.endsWith('12-31T23:30:00.000Z')) }))
}

/** Fährt heute und die Zeitpunkte nacheinander; `fahre(punkt, heute)` liefert `erg`, `heute` ist das Ergebnis des ersten Laufs. `null`, wenn der Bau schon mit der Uhr von heute scheitert. */
export async function probe(jetztIso, punkte, fahre) {
  const heute = { name: 'heute', iso: jetztIso, alles: punkte.some((p) => p.alles) }
  heute.erg = await fahre(heute, {})
  if (heute.erg['data:build'].status !== 0) return null
  const fertig = []
  for (const p of punkte) fertig.push({ ...p, erg: await fahre(p, heute.erg) })
  return { heute, punkte: fertig }
}

async function main(argv) {
  const { values: o } = parseArgs({ args: argv, options: OPTIONEN })
  const jetzt = new Date()
  const punkte = plan(toIsoDate(jetzt), o)
  if (!punkte.length) throw new Error('kein Zeitpunkt passt zu --tage und --punkt')
  const arbeit = mkdtempSync(join(tmpdir(), 'zeitprobe-'))
  const klon = join(arbeit, 'klon')
  const ablage = o.ablage ? resolve(o.ablage) : join(arbeit, 'ablage')
  Object.assign(process.env, await wartAufSchwerenLauf(`zeitprobe in ${WURZEL}`))
  try {
    const sha = legeKlonAn(o.repo, klon, o.basis)
    // Eigene Kopie: Die Vorlader laufen in jedem Kindprozess, ein Zweigwechsel im Arbeitsbaum darf sie nicht wegnehmen.
    for (const datei of VORLADER) copyFileSync(join(WURZEL, 'tools', datei), join(arbeit, datei))
    console.log(`Zeitprobe: ${sha.slice(0, 12)}, ${punkte.length} Zeitpunkte`)
    const lauf = await probe(jetzt.toISOString(), punkte, (p, heute) => {
      console.log(`${p.name}: ${p.iso}`)
      setzeZurueck(klon, o.cache ?? join(o.repo, 'data/cache'))
      return fahrePunkt(klon, { env: umgebung(Date.parse(p.iso) - Date.now(), arbeit), alles: p.alles, ablage: join(ablage, kurzform(p.iso)), melde: console.log, heute })
    })
    if (!lauf) throw new Error(`der Bau scheitert schon mit der Uhr von heute${o.ablage ? `: ${ablage}` : ' (Ausgaben mit --ablage)'}`)
    const urteil = urteile(lauf.heute, lauf.punkte, JSON.parse(readFileSync(join(o.repo, 'tools/zeitprobe-gewollt.json'), 'utf8')))
    console.log(bericht(urteil).join('\n'))
    return urteil.fehler.length ? 1 : 0
  } finally {
    rmSync(arbeit, { recursive: true, force: true })
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await main(process.argv.slice(2)).catch((fehler) => {
    console.error(`Zeitprobe unbrauchbar: ${fehler.stack}`)
    return 2
  })
}
