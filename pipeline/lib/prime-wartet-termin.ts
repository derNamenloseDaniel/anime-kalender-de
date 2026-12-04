import { istKeineTitelseite } from '../bau/11-7-wege-aus-terminen.ts'
import type { Release } from '../../shared/types.ts'

/**
 * **Ein Prime-Titel „wartet bis Termin“** (04.12.2026, Chrono Crusade: Daniels Meldung „nicht bei Prime“ vom 04.12. an der Suchseite machte aus dem
 * Aniverse-Termin vom 10.12. einen „Handbeleg ohne Direktlink“; die Ratsche des Bestandswächters kippte von 18 auf 19, der Bestandsbau wurde rot).
 *
 * Ein „nicht bei Prime“ vor dem Starttermin ist die erwartbare Antwort, kein Beleg gegen den Termin. Der Titel wartet, wenn alles zutrifft:
 * 1. Alle Prime-Belege des Titels sind „weg“ (`available: false`) und tragen keine Seiten-Adresse (keine oder eine Suchadresse).
 * 2. Es gibt einen Prime-Termin ohne Titelseite mit `dateMeaning: 'available-from'` und `firstEpisodeDate` in der Zukunft (`> heute`),
 *    und jeder Beleg ist vor diesem Datum geprüft (`checkedAt < firstEpisodeDate`).
 * Solange er wartet, steht er nicht auf der Suchliste und zählt im Bestandswächter als „wartet“, nicht als „ungeklärt“. Ab dem Termin-Datum
 * trifft (2) nicht mehr zu: der Titel steht beim nächsten Bau wieder auf der Liste. Ein „weg“ nach dem Termin-Datum wartet nie.
 * Ein Beleg mit echter Seiten-Adresse gehört nicht hierher: er nimmt den Titel wie bisher von der Liste.
 */
export type WartetBeleg = { available?: boolean; url?: string; checkedAt?: string | Date }

const tag = (v: string | Date | undefined): string => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v ?? ''))

/** Nur „weg“-Belege ohne Seiten-Adresse? Dann belegt keiner eine Seite; ein Beleg mit Seite oder Urteil macht den Titel zu einem geprüften. */
export function nurWegOhneSeite(belege: readonly WartetBeleg[]): boolean {
  return belege.length > 0 && belege.every((b) => b.available === false && (!b.url || istKeineTitelseite(b.url)))
}

export function wartetBisTermin(belege: readonly WartetBeleg[], termine: readonly Release[], heute: string): boolean {
  if (!nurWegOhneSeite(belege)) return false
  return termine.some((r) => {
    if (r.platform !== 'primevideo' || r.releaseType === 'disc' || r.buyUrl) return false
    if (r.platformUrl && !istKeineTitelseite(r.platformUrl)) return false
    const start = r.schedule?.firstEpisodeDate
    if (r.dateMeaning !== 'available-from' || !start || start <= heute) return false
    return belege.every((b) => tag(b.checkedAt) !== '' && tag(b.checkedAt) < start)
  })
}

/** Die Belege nach Titel-Kennung gruppiert (Eingabe: Handbelege einer Plattform). */
export function belegeJeTitel(belege: readonly (WartetBeleg & { anilistId: number })[]): Map<number, WartetBeleg[]> {
  const je = new Map<number, WartetBeleg[]>()
  for (const b of belege) je.set(b.anilistId, [...(je.get(b.anilistId) ?? []), b])
  return je
}

/** Die Titel-Kennungen, die warten. `belegeJeTitel`: alle Prime-Belege je Kennung; `releases`: der Bestand. */
export function wartendeTitel(belegeJeTitel: ReadonlyMap<number, readonly WartetBeleg[]>, releases: readonly Release[], heute: string): Set<number> {
  const out = new Set<number>()
  for (const [id, belege] of belegeJeTitel) {
    if (wartetBisTermin(belege, releases.filter((r) => r.titleId === id), heute)) out.add(id)
  }
  return out
}
