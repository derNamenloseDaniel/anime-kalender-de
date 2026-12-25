/**
 * Daten-Detektiv (PoC, 08.10.2026): kämmt den veröffentlichten Datensatz gegen sich selbst und
 * gegen Zweitquellen aus `data/` auf Widersprüche, Unplausibles und Lücken durch und sortiert die
 * Funde nach Hebel (Nutzerwirkung × Sicherheit). Liest nur, schreibt nur den Bericht.
 *
 *   npx tsx tools/daten-detektiv.ts                      Bericht nach daniel-zum-abarbeiten/listen/
 *   npx tsx tools/daten-detektiv.ts --aus <ordner>       anderer Zielordner
 *   npx tsx tools/daten-detektiv.ts --heute 2026-10-08   Stichtag festlegen (Vergleichbarkeit)
 *   npx tsx tools/daten-detektiv.ts --nur DD-01,DD-11      nur diese Regeln, Treffer vollständig auf stdout
 *   npx tsx tools/daten-detektiv.ts --wache              neue Schlüssel der weichen Regeln und Mängel der Bekannt-Liste (tot, abgelaufen) als JSON-Zeile (Wochenwache)
 *   npx tsx tools/daten-detektiv.ts --bekannt-schreiben [--neue-aufnehmen --grund "…" [--ablauf 2027-03-03] [--regel DD-02,DD-10] [--schluessel a,b]]   data/detektiv-bekannt.json neu schreiben (Ablauf sonst heute + 90 Tage)
 *
 * Vermerkt als Zeile „Datenstand: …“ (Vollauf) bzw. als Feld `datenstand` (--wache), wenn `public/data` älter ist als die jüngsten Handdaten (`tools/daten-detektiv/datenstand.ts`, N-576).
 * Endet mit Exit 0 (Messlauf). Regeln, Einstufung und Zahlen: docs/wissen/daten-detektiv.md.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { delta, json, markdown, sortiertNachHebel } from './daten-detektiv/bericht.ts'
import { hebel } from './daten-detektiv/einstufung.ts'
import { ladeBestand, WURZEL } from './daten-detektiv/laden.ts'
import type { Regel } from './daten-detektiv/regel.ts'
import { regelnQuellen } from './daten-detektiv/regeln-quellen.ts'
import { regelnTermine } from './daten-detektiv/regeln-termine.ts'
import { regelnTitel } from './daten-detektiv/regeln-titel.ts'
import { beliebterFilmFehlt } from './daten-detektiv/regeln-filme.ts'
import { BEKANNT_PFAD, ladeOffen } from './daten-detektiv/wache.ts'
import { wacheLauf } from './daten-detektiv/wache-lauf.ts'
import { datenstand, juengsteHanddaten } from './daten-detektiv/datenstand.ts'
import { todayIso } from '../shared/time.ts'

function argument(name: string): string | undefined {
  const i = process.argv.indexOf(name)
  return i >= 0 ? process.argv[i + 1] : undefined
}

function main(): void {
  const heute = argument('--heute') ?? todayIso()
  const ziel = resolve(WURZEL, argument('--aus') ?? 'daniel-zum-abarbeiten/listen')
  const nur = argument('--nur')?.split(',')
  const b = ladeBestand(heute)
  let regeln: Regel[] = [...regelnTermine(b), ...regelnTitel(b), beliebterFilmFehlt(b), ...regelnQuellen(b)]
  if (nur) regeln = regeln.filter((r) => nur.includes(r.id))
  const stand = datenstand(b.meta.generatedAt, juengsteHanddaten(WURZEL))
  if (process.argv.includes('--wache') || process.argv.includes('--bekannt-schreiben')) return wacheLauf(regeln, heute, process.argv, BEKANNT_PFAD, console.log, stand, ladeOffen())
  console.log(stand.zeile)

  for (const r of sortiertNachHebel(regeln)) {
    console.log(`${r.id} ${r.name}: ${r.treffer.length} / ${r.geprueft} (Hebel ${hebel(r.id).toFixed(1)})`)
    for (const t of r.treffer.slice(0, nur ? 500 : 3)) console.log(`    ${t.text}`)
  }
  if (nur) return

  mkdirSync(ziel, { recursive: true })
  const jsonPfad = resolve(ziel, 'daten-detektiv.json')
  const alt = existsSync(jsonPfad) ? (JSON.parse(readFileSync(jsonPfad, 'utf8')) as { regeln: Regel[] }) : undefined
  const unterschiede = delta(alt, regeln)
  writeFileSync(jsonPfad, json(regeln, b.meta.generatedAt, heute))
  const md = markdown(regeln, b.meta.generatedAt, heute) + (unterschiede.length ? `\n## Gegenüber dem vorigen Lauf\n\n${unterschiede.map((z) => `- ${z}`).join('\n')}\n` : '')
  writeFileSync(resolve(ziel, 'daten-detektiv.md'), md)
  console.log(`\nBericht: ${resolve(ziel, 'daten-detektiv.md')}${unterschiede.length ? `\nDelta: ${unterschiede.join(' · ')}` : ''}`)
}

main()
