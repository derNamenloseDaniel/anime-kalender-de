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
export const WEICHE_REGELN = ['DD-02', 'DD-11', 'DD-17', 'DD-19', 'DD-24', 'DD-16', 'DD-08', 'DD-10', 'DD-03', 'DD-12', 'DD-20', 'DD-07']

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

export type BekanntBefund = { art: 'tot' | 'abgelaufen' | 'unvollstaendig'; id: string; schluessel: string }

const ISO = /^\d{4}-\d{2}-\d{2}$/

/**
 * Mängel der Bekannt-Liste selbst: tot (Regel gibt es nicht mehr als weiche Regel oder der Schlüssel schlägt nicht mehr an),
 * abgelaufen (Ablauf liegt vor `heute`) oder unvollständig (kein Grund, kein ISO-Datum). Je Schlüssel ein Befund, tot vor abgelaufen vor unvollständig.
 * Eine weiche Regel, die nicht gelaufen ist (`--nur`), lässt sich nicht beurteilen und bleibt still.
 */
export function bekanntBefunde(regeln: Regel[], bekannt: Bekannt, heute: string): BekanntBefund[] {
  const lauf = new Map(regeln.map((r) => [r.id, new Set(r.treffer.map((t) => t.schluessel))]))
  const aus: BekanntBefund[] = []
  for (const [id, liste] of Object.entries(bekannt)) {
    const weich = WEICHE_REGELN.includes(id)
    if (weich && !lauf.has(id)) continue
    for (const [schluessel, e] of Object.entries(liste)) {
      const unvollstaendig = !e.grund?.trim() || !ISO.test(e.geprueft ?? '') || !ISO.test(e.ablauf ?? '')
      const art = !weich || !lauf.get(id)!.has(schluessel) ? 'tot' : !unvollstaendig && e.ablauf < heute ? 'abgelaufen' : unvollstaendig ? 'unvollstaendig' : null
      if (art) aus.push({ art, id, schluessel })
    }
  }
  return aus
}

/** Die JSON-Zeile von `--wache`, die `tools/wache-woechentlich.mjs` liest: `neu` (neue Schlüssel) und `liste` (Mängel der Bekannt-Liste). */
export function wacheAusgabe(regeln: Regel[], bekannt: Bekannt, heute: string): { neu: ReturnType<typeof neueFunde>; liste: BekanntBefund[] } {
  return { neu: neueFunde(regeln, bekannt), liste: bekanntBefunde(regeln, bekannt, heute) }
}

/**
 * Der Stand zum Festschreiben: alle Schlüssel der weichen Regeln; ohne `neueAufnehmen` nur, was schon bekannt war (Eintrag bleibt).
 * Neue Schlüssel bekommen Grund, Prüfdatum und Ablauf aus `neue`; mit `neue.regeln` und/oder `neue.schluessel` nur die dazu passenden
 * (beide gesetzt: beides muss passen). Bestehende Einträge bleiben immer, auch die der nicht gewählten Regeln; weiche Regeln, die
 * nicht in `regeln` stehen (nicht gelaufen, `--nur`), bleiben mit allen Einträgen unverändert.
 */
export type NeueAufnahme = { grund: string; heute: string; ablauf: string; regeln?: string[]; schluessel?: string[] }
export function festzuschreiben(regeln: Regel[], bekannt: Bekannt, neue: NeueAufnahme | null): Bekannt {
  const aus: Bekannt = {}
  const gelaufen = new Set(regeln.map((r) => r.id))
  for (const id of WEICHE_REGELN) if (!gelaufen.has(id) && bekannt[id]) aus[id] = bekannt[id] // nicht gelaufen (--nur): nicht beurteilbar, bleibt unverändert
  for (const r of regeln.filter((x) => WEICHE_REGELN.includes(x.id))) {
    const alt = bekannt[r.id] ?? {}
    for (const k of r.treffer.map((t) => t.schluessel).sort()) {
      const gewaehlt = neue && (!neue.regeln || neue.regeln.includes(r.id)) && (!neue.schluessel || neue.schluessel.includes(k))
      const eintrag = alt[k] ?? (gewaehlt ? { grund: neue!.grund, geprueft: neue!.heute, ablauf: neue!.ablauf } : null)
      if (eintrag) (aus[r.id] ??= {})[k] = eintrag
    }
  }
  return aus
}

export function schreibeBekannt(bekannt: Bekannt, pfad = BEKANNT_PFAD): void {
  writeFileSync(pfad, JSON.stringify(bekannt, null, 1) + '\n')
}
