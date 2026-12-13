import type { PlatformId, StreamLink, Title } from '../../shared/types.ts'
import { amazonAdresseRichten } from './amazon-adresse.ts'

/**
 * Die Adresse eines Wegs, wie sie am Ende ausgeliefert wird; danach zählen und gruppieren `vermerkeGeteilteAdressen` und `geteilteAdressen`.
 * Prime-Wege richtet erst Phase 13-1 (`richtePrimeWeg`: `/dp/X?tag=…` wird `/gp/video/detail/X`), beide Vermerke laufen davor. Ohne das Richten
 * hier zählten zwei Schreibweisen derselben Seite als zwei Adressen: B0F5HDQBTM an 184591 (Handbeleg, Video-Adresse) und 199112
 * (aniSearch, `/dp/` mit `tag`) endeten ohne `sharedWith` (Nachtfund S9, 08.12.2026).
 */
export function geteilteAdresse(s: Pick<StreamLink, 'platform' | 'url'>): string {
  return s.platform === 'primevideo' ? amazonAdresseRichten(s.url) : s.url
}

/** Ein Titel, dessen Weg auf einer geteilten Seite steht, aber keinen belegten Folgenbereich bekam. */
export interface TeilseitenPruefung {
  titleId: number
  titel: string
  url: string
  grund: string
}

export function jahrRang(t: Title): number {
  return (t.jpYear ?? 0) * 100 + ({ WINTER: 1, SPRING: 2, SUMMER: 3, FALL: 4 }[t.jpSeason ?? ''] ?? 0)
}

/**
 * Alle Wege je Adresse eines Anbieters, die `sharedWith` tragen, in der Reihenfolge der Ausstrahlung.
 * Gewollte Quelle ist allein `sharedWith`: `vermerkeGeteilteAdressen` (bau/geteilte-adressen.ts) setzt es, wenn mindestens zwei Wege
 * derselben Plattform und Adresse existieren, und läuft in 09-7 unmittelbar vor den Teilseiten. Die Adresse selbst wird hier nicht gezählt.
 */
export function geteilteAdressen(
  titles: Map<number, Title>,
  plattform: PlatformId,
): Map<string, { title: Title; stream: StreamLink }[]> {
  const je = new Map<string, { title: Title; stream: StreamLink }[]>()
  for (const title of titles.values()) {
    for (const stream of title.streams) {
      if (stream.platform !== plattform || !stream.sharedWith) continue
      const adresse = geteilteAdresse(stream)
      je.set(adresse, [...(je.get(adresse) ?? []), { title, stream }])
    }
  }
  for (const liste of je.values()) liste.sort((a, b) => jahrRang(a.title) - jahrRang(b.title) || a.title.id - b.title.id)
  return je
}

/**
 * Die Einträge einer Prüfliste, deren Titel weder im Bestand noch im Katalog noch zurückgestellt (Quarantäne, `meta.quarantaene`)
 * ist oder die ohne Grund dastehen. Ein zurückgestellter Titel fehlt dem Bestand, ist aber nicht verloren (13.12.2026, Lauf 49137830634).
 */
export function prueflisteMaengel(
  liste: readonly TeilseitenPruefung[],
  bestandIds: ReadonlySet<number>,
  katalogIds: ReadonlySet<number>,
  zurueckIds: ReadonlySet<number> = new Set(),
): TeilseitenPruefung[] {
  return liste.filter((p) => !((bestandIds.has(p.titleId) || katalogIds.has(p.titleId) || zurueckIds.has(p.titleId)) && p.grund.length > 0))
}

