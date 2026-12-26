import type { OffenListe } from '../../tools/handlung-offen.mjs'
import { ladeBasis } from '../../tools/pr-basis.mjs'
import type { SatzDatei } from './handlung-satz.ts'

/**
 * **Titel ohne eigenen Handlungssatz** (Anime und Cartoons, 26.12.2026). Einen Satz hat ein Titel nur, wenn er genau ihn beschreibt; ein Satz zur Reihe
 * (`umfang: reihe`) zählt nicht. Der Mangel heißt `handlung-satz` (`maengel-regeln.ts`); hier steht, welche dieser Titel neu sind.
 */
export const hatEigenenSatz = (s: { satz?: string; satzReihe?: boolean } | undefined): boolean => Boolean(s?.satz) && !s?.satzReihe

/** Kennungen mit eigenem Satz aus den Handdateien (nicht aus dem Bau: im PR ist `public/data` älter als die Handdatei). */
export const kennungenMitSatz = (dateien: SatzDatei[]): Set<number> => new Set(dateien.flatMap((d) => d.eintraege).filter((e) => e.umfang !== 'reihe').map((e) => e.id))

/**
 * **Vorrat** (`tools/handlung-satz-vorrat.json`): die Titel, die am `stand` weder Satz noch Suchbefund hatten. Ratsche: `start` ist die gemessene Zahl,
 * es kommt keine Kennung dazu; ein neuer Titel bekommt einen Satz oder einen Eintrag in `data/handlung-offen.json`.
 */
export const VORRAT_DATEI = 'tools/handlung-satz-vorrat.json'
export interface Vorrat { stand: string; start: number; offen: number[] }

/** Der Vorrat im Stand vor dem PR; außerhalb des PR-Ereignisses und vor der Einführung der Datei `null`. */
export function vorratDerBasis(git: (...args: string[]) => string, env: Record<string, string | undefined>): Vorrat | null {
  if (env.GITHUB_EVENT_NAME !== 'pull_request') return null
  const basis = ladeBasis(git)
  return git('ls-tree', '--name-only', basis, '--', VORRAT_DATEI).trim() ? (JSON.parse(git('show', `${basis}:${VORRAT_DATEI}`)) as Vorrat) : null
}

/** Fehler der Ratsche; `basis` = die Datei im Stand vor dem PR (`null` = dort gibt es sie nicht). */
export function vorratFehler(vorrat: Vorrat, offen: OffenListe, basis: Vorrat | null): string[] {
  const fehler: string[] = []
  const vorher = basis && new Set(basis.offen)
  const dazu = vorher ? vorrat.offen.filter((id) => !vorher.has(id)) : []
  if (dazu.length) fehler.push(`Vorrat darf nur sinken, neu darin: ${dazu.join(', ')}`)
  if (basis && vorrat.start > basis.start) fehler.push(`start ${vorrat.start} statt höchstens ${basis.start}`)
  if (vorrat.offen.length > vorrat.start) fehler.push(`${vorrat.offen.length} Kennungen im Vorrat statt höchstens ${vorrat.start}`)
  if (new Set(vorrat.offen).size < vorrat.offen.length) fehler.push('Kennung doppelt im Vorrat')
  const beides = vorrat.offen.filter((id) => id in offen)
  if (beides.length) fehler.push(`im Vorrat und in der Suchliste: ${beides.join(', ')}`)
  return fehler
}

export interface OhneSatz {
  /** Weder Satz noch Vorrat noch Suchbefund. */
  neu: number[]
  /** Aus dem Vorrat, noch ohne Satz. */
  vorrat: number[]
  /** Mit Suchbefund, noch ohne Satz. */
  gesucht: number[]
  /** Mit Suchbefund, hat inzwischen einen Satz: Eintrag streichen. */
  erledigt: number[]
}

/** Teilt die Titel ohne eigenen Satz auf; jeder steht genau einmal. */
export function ordneOhneSatz(titelIds: number[], mitSatz: ReadonlySet<number>, vorrat: readonly number[], offen: OffenListe): OhneSatz {
  const imVorrat = new Set(vorrat)
  const aus: OhneSatz = { neu: [], vorrat: [], gesucht: [], erledigt: Object.keys(offen).map(Number).filter((id) => mitSatz.has(id)) }
  for (const id of titelIds) {
    if (mitSatz.has(id)) continue
    if (id in offen) aus.gesucht.push(id)
    else if (imVorrat.has(id)) aus.vorrat.push(id)
    else aus.neu.push(id)
  }
  return aus
}
