/**
 * Prime-Seite mit der Folgenzahl einer **anderen** Staffel (28.12.2026, Attack on Titan): Eine Seite mit 25 Folgen ging an Staffel 2 (12)
 * und Staffel 3 (12), weil beide Titel die Adresse schon führten; 25 hat in der Reihe nur Staffel 1. Die Meldung bleibt liegen, wenn die
 * Seite mehr Folgen nennt, als jeder Zieltitel tragen kann (über das 1,5-Fache), die Zieltitel auch zusammen nicht genau so viele haben
 * und ein anderer Titel der Reihe genau so viele. Weniger Folgen ist nie ein Grund: Amazon teilt lange Staffeln.
 * Nur, wo die Adresse entscheiden soll (mehrere Zieltitel oder `unbekannt=1`); eine einzelne Auftragsmeldung bleibt, wie sie war.
 */
import { liegenGeblieben, type OhneZuordnung } from './meldungen-liste.ts'
import { istUnbekannteSeite } from './unbekannte-seite.ts'

type Zeile = Parameters<typeof liegenGeblieben>[2] & { folgen?: unknown; notiz?: string | null }
type Titel = { id: number; episodes?: number }

/** Passt die gemeldete Folgenzahl grob zur Staffel? Amazon und wir schneiden oft um wenige Folgen verschieden, nie um mehr als die Hälfte (19.09.2026, JoJo). */
export const passtGrob = (gemeldet: number, unsere: number): boolean => gemeldet <= unsere * 1.5 && gemeldet >= unsere / 1.5

export function andereStaffel(gemeldet: number, ids: readonly number[], titel: readonly Titel[], reihe: readonly { id: number }[]): number | null {
  const folgen = (id: number): number => titel.find((t) => t.id === id)?.episodes ?? 0
  const ziel = ids.map(folgen)
  if (gemeldet < 2 || !ziel.length || ziel.some((e) => !e || gemeldet <= e * 1.5)) return null
  if (ziel.reduce((a, b) => a + b, 0) === gemeldet) return null
  return reihe.find((r) => folgen(r.id) === gemeldet)?.id ?? null
}

/** `true`: die Gruppe bleibt liegen (Warnung und Liste), der Aufrufer überspringt sie. */
export function passtZuAndererStaffel(
  gruppe: readonly Zeile[],
  ids: number[],
  titel: readonly Titel[],
  reiheVon: ReadonlyMap<number, readonly { id: number }[]>,
  warnungen: string[],
  liste: OhneZuordnung[],
): boolean {
  const p = gruppe[gruppe.length - 1]!
  if (p.plattform !== 'primevideo') return false
  if (ids.length < 2 && !istUnbekannteSeite(gruppe.map((x) => x.notiz))) return false
  const gemeldet = Math.max(...gruppe.map((x) => Number(x.folgen) || 0))
  const andere = andereStaffel(gemeldet, ids, titel, reiheVon.get(ids[0]!) ?? [])
  if (andere === null) return false
  liegenGeblieben(warnungen, liste, p, `Seite nennt ${gemeldet} Folgen, so viele hat in der Reihe nur Titel ${andere}`, [andere], `Seite als Verweis an Titel ${andere} eintragen`)
  return true
}
