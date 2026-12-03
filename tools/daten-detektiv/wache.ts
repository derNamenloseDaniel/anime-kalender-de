/**
 * Wochenwache des Daten-Detektivs (`tools/wache-woechentlich.mjs`): die weichen Regeln laufen mit, rot wird nur bei **neuen Schlüsseln**.
 * Bekannt ist, was in `data/detektiv-bekannt.json` steht (Regel → Schlüssel). Die Datei darf von Hand nur kleiner werden;
 * ein neuer Fund wird behoben oder mit `--bekannt-schreiben --neue-aufnehmen` bewusst aufgenommen.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { WURZEL } from './laden.ts'
import type { Regel } from './regel.ts'

/** Die weichen Regeln laut `docs/wissen/daten-detektiv.md`; die harten stehen als Bau-Invarianten in `pipeline/lib/invarianten*.ts`. */
export const WEICHE_REGELN = ['DD-02', 'DD-11', 'DD-17', 'DD-19', 'DD-24', 'DD-16', 'DD-08', 'DD-10', 'DD-03', 'DD-12', 'DD-20']

/** Warum der Fund bleibt, wann zuletzt geprüft (ISO-Datum) und bis wann er gilt (ISO-Datum). */
export type BekannterEintrag = { grund: string; geprueft: string; ablauf: string }
export type Bekannt = Record<string, Record<string, BekannterEintrag>>

export const BEKANNT_PFAD = resolve(WURZEL, 'data/detektiv-bekannt.json')

export function ladeBekannt(pfad = BEKANNT_PFAD): Bekannt {
  return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as Bekannt) : {}
}

/** Treffer der weichen Regeln, deren Schlüssel nicht bekannt ist. */
export function neueFunde(regeln: Regel[], bekannt: Bekannt): { id: string; schluessel: string; text: string }[] {
  return regeln
    .filter((r) => WEICHE_REGELN.includes(r.id))
    .flatMap((r) => r.treffer.filter((t) => !(t.schluessel in (bekannt[r.id] ?? {}))).map((t) => ({ id: r.id, schluessel: t.schluessel, text: t.text })))
}

/**
 * Der Stand zum Festschreiben: alle Schlüssel der weichen Regeln; ohne `neueAufnehmen` nur, was schon bekannt war (Eintrag bleibt).
 * Neue Schlüssel bekommen Grund, Prüfdatum und Ablauf aus `neue`.
 */
export function festzuschreiben(regeln: Regel[], bekannt: Bekannt, neue: { grund: string; heute: string; ablauf: string } | null): Bekannt {
  const aus: Bekannt = {}
  for (const r of regeln.filter((x) => WEICHE_REGELN.includes(x.id))) {
    const alt = bekannt[r.id] ?? {}
    for (const k of r.treffer.map((t) => t.schluessel).sort()) {
      const eintrag = alt[k] ?? (neue ? { grund: neue.grund, geprueft: neue.heute, ablauf: neue.ablauf } : null)
      if (eintrag) (aus[r.id] ??= {})[k] = eintrag
    }
  }
  return aus
}

export function schreibeBekannt(bekannt: Bekannt, pfad = BEKANNT_PFAD): void {
  writeFileSync(pfad, JSON.stringify(bekannt, null, 1) + '\n')
}
