#!/usr/bin/env node
/**
 * Nachtprobe: fährt die Werkzeugtests, die eine Quelle mit Uhr-Vorgabe importieren (`jetzt = new Date()`), mit der Uhr auf 00:05 Berlin der nächsten Nacht.
 * Anlass: Am 01.01.2027 war jede PR-Kette von 00:00 bis 01:10 Uhr rot, weil zwei Tests der Zug-Fahrt ohne `jetzt` riefen (PR 8831). `uhr-in-tests.mjs`
 * sieht so etwas nicht (Uhr-Vorgabe im Optionen-Objekt, dazu über `main` weitergereicht); die Zeitprobe fährt Tests nur mit `--mit-logik` und läuft nirgends von selbst.
 * Läuft in der Kette über `tools/nachtprobe.test.mjs`. Grenze: nur direkte Importe aus `tools/`; `pipeline/check-*` fährt sie nicht.
 *
 *   node tools/uhr-mitternacht.mjs            alle ausgewählten Tests (Exit 1 bei rotem)
 *   node tools/uhr-mitternacht.mjs --liste    nur die Auswahl zeigen
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { laufePool, NETZ_EXIT, NETZ_PAUSE_S } from './arbeiterpool.mjs'
import { berlinTagesanfang } from './berlin-tagesanfang.mjs'

const TOOLS = import.meta.dirname
const VORLADER = join(TOOLS, 'uhr-versatz.cjs')
/** Kalender-Vorgaben; `now = Date.now()` fehlt bewusst, das sind meist Dauern. */
const VORGABE = /\b(jetzt|heute)\s*=\s*(new Date\(|todayIso\(\))/
const IMPORT = /(?:from\s*|import\s*\(?\s*)['"](\.\.?\/[^'"]+)['"]/g
/** Die eigene Prüfung; `zeitprobe.test` stellt die Uhr selbst und verlöre die gestellte in seinen Kindern. */
const AUSGENOMMEN = new Set(['nachtprobe.test.mjs', 'uhr-mitternacht.test.mjs', 'zeitprobe.test.mjs'])
const FUENF_MINUTEN = 5 * 60_000
// Läuft innerhalb von tests-alle: mehr Arbeiter nähmen den Nachbartests die Kerne.
const ARBEITER = 2

/** Das nächste 00:05 Uhr in Berlin nach `jetzt` (Winter 23:05 UTC, Sommer 22:05 UTC). */
export function naechsteNacht(jetzt) {
  const nach = (tag) => Date.parse(berlinTagesanfang(tag)) + FUENF_MINUTEN
  const heute = nach(jetzt)
  // 36 h nach dem Tagesanfang liegt auch an Umstelltagen im Folgetag.
  return new Date(heute > jetzt.getTime() ? heute : nach(new Date(heute + 36 * 3600_000)))
}

/** Testdateien unter `ordner`, die direkt ein Modul mit Uhr-Vorgabe importieren. */
export function auswahl(ordner = TOOLS) {
  const traegt = (pfad) => existsSync(pfad) && VORGABE.test(readFileSync(pfad, 'utf8'))
  return readdirSync(ordner)
    .filter((d) => d.endsWith('.test.mjs') && !AUSGENOMMEN.has(d))
    .filter((d) => [...readFileSync(join(ordner, d), 'utf8').matchAll(IMPORT)].some((m) => traegt(resolve(ordner, m[1]))))
    .sort()
}

/** Fährt `dateien` aus `ordner` mit der Uhr auf der nächsten Nacht nach `jetzt`; liefert die roten Dateinamen. */
export async function fahre(dateien, { ordner = TOOLS, jetzt = new Date(), melde = () => {} } = {}) {
  const env = {
    ...process.env,
    NODE_OPTIONS: `${process.env.NODE_OPTIONS ?? ''} --require "${VORLADER.replaceAll('\\', '/')}"`.trim(),
    // Gegen die echte Uhr gerechnet: `jetzt` wählt nur die Nacht, der Kindprozess soll dort stehen.
    UHR_VERSATZ_MS: String(naechsteNacht(jetzt).getTime() - Date.now()),
  }
  const auftraege = dateien.map((d) => ({ befehl: process.execPath, args: [join(ordner, d)], cwd: resolve(TOOLS, '..'), env }))
  const { rote } = await laufePool(auftraege, { alle: true, n: ARBEITER, wiederholeExit: NETZ_EXIT, pauseS: NETZ_PAUSE_S, meldung: (i) => melde(`[nacht] ${dateien[i]}`) })
  return rote.map((r) => dateien[r.index])
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dateien = auswahl()
  if (process.argv.includes('--liste')) console.log(dateien.join('\n'))
  else {
    const rote = await fahre(dateien, { melde: console.log })
    console.log(rote.length ? `uhr-mitternacht: um 00:05 Berlin rot: ${rote.join(', ')}` : `uhr-mitternacht: ${dateien.length} Tests um 00:05 Berlin grün.`)
    process.exitCode = rote.length ? 1 : 0
  }
}
