import type { Release, Title } from '@shared/types.ts'
import { istVorschauFolge } from '@shared/vorschau-folge.ts'
import { belegteBereiche } from './antwort-regeln.ts'
import type { Antwort } from './antwort-typ.ts'

type Belege = { title?: Pick<Title, 'streams' | 'watchLinks'>; releases?: Release[]; heute: string }

/** Höchste Folgennummer, für die ein Weg eine deutsche Fassung nennt; 0 ohne Bereiche. */
function hoechsteAusBereichen({ title }: Belege): number {
  const bereiche = [
    ...(title?.streams ?? []).filter((s) => s.dub === true).flatMap((s) => s.dubRanges ?? []),
    ...(title?.watchLinks ?? []).filter((w) => !istVorschauFolge(w)).flatMap(belegteBereiche),
  ]
  return bereiche.reduce((hoechste, b) => (b.dub ? Math.max(hoechste, b.to) : hoechste), 0)
}

/** Höchste Folge aus gestarteten Releases mit belegter Folgenzahl. Discbände und eine „1“ zählen nicht: Das ist die Zahl der Termine (Bocchi Vol. 1, Death Parade). */
function hoechsteAusReleases({ releases = [], heute }: Belege): number {
  return releases.reduce((hoechste, { releaseType, sprache, schedule: s }) => {
    const zaehlt = releaseType !== 'disc' && sprache !== 'omu' && sprache !== 'erwartet' && !s.episodeCountAssumed && (s.firstEpisodeDate ?? '9') <= heute
    return zaehlt && (s.episodeCount ?? 0) > 1 ? Math.max(hoechste, (s.firstEpisodeNumber ?? 1) + s.episodeCount! - 1) : hoechste
  }, 0)
}

/** „fertig“: `raus` zählt Ereignisse, keine Folgen. Liegt es unter der Gesamtzahl, gilt der belegte Teilbestand (Naruto 57 von 220), sonst die Gesamtzahl. */
function beiFertig(raus: number | undefined, gesamt: number | undefined, belege: Belege): number {
  const belegt = Math.max(hoechsteAusBereichen(belege), hoechsteAusReleases(belege))
  if (!gesamt) return Math.max(raus ?? 0, belegt)
  return raus !== undefined && raus < gesamt && belegt > 0 ? Math.min(belegt, gesamt) : gesamt
}

/**
 * **Bis zu welcher Folge es laut Antwortkasten auf Deutsch geht**, für „gesehen bis“ (Daniel, 22.12.2026: bei „Bright: Samurai Soul“ fehlte das Feld).
 * Der Kalender kennt nur Titel mit Termin; was schon immer im Katalog liegt, hat keinen. Ein Film mit deutscher Fassung zählt als eine Folge, ein
 * angekündigter erst ab seinem Start. „teilweise“ nennt eine Anzahl; eintragen lässt sich bis zur höchsten deutschen Nummer. 0: nichts zum Eintragen.
 */
export function verfuegbareFolgen(antwort: Antwort | undefined, belege: Belege): number {
  switch (antwort?.art) {
    case 'fertig':
      return beiFertig(antwort.raus, antwort.gesamt, belege)
    case 'laeuft':
      return antwort.raus
    case 'teilweise':
      return Math.max(antwort.raus ?? 0, Math.min(hoechsteAusBereichen(belege), antwort.gesamt))
    case 'film':
      return antwort.hatSynchro ? 1 : 0
    case 'filmDe':
      return antwort.kino?.raus || antwort.stream?.raus ? 1 : 0
    default:
      return 0
  }
}
