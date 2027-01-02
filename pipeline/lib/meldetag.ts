/**
 * **„Ab sofort“ nennt den Meldetag, nicht den Starttag** (02.01.2027): Ein Sammelartikel ohne Tag trägt seinen Veröffentlichungstag als geschätztes Datum.
 * Disney+ zeigt „Twisted-Wonderland: Episode of Savanaclaw“ seit dem 23.12.2026, Anime2You meldete es am 26.12.; Berserk Part 2 lief bei Aniverse ab dem
 * 24.12. und stand ebenfalls am 26.12. in der Meldung. Ein Termin kurz vor dem Meldetag ist derselbe Start.
 */
import { addDays } from '../../shared/time.ts'
import type { Quelle, Release } from '../../shared/types.ts'

/** Älter ist der belegte Tag höchstens so weit, sonst kann es ein zweiter Zugang sein. */
export const DOPPELSTART_TAGE = 14

/** Liegt `start` am Meldetag oder höchstens `DOPPELSTART_TAGE` davor? */
export function startVorMeldetag(start: string | undefined, meldetag: string): boolean {
  return start !== undefined && start <= meldetag && start >= addDays(meldetag, -DOPPELSTART_TAGE)
}

/** Ein Starttag, den eine Meldung nennt, deren Titel beim Anbieter schon einen Termin hat (`Verluste.genannt`). */
export interface GenannterTag {
  titleId: number
  platform: string
  tag: string
  quelle: Quelle
}

/**
 * **Der genannte Starttag ersetzt den Meldetag.** Meldungen mit Sprachzusage werden zuerst gelesen; „ab sofort“ nahm der Ankündigung mit dem Starttag so den Platz.
 * Läuft im Bau nach den Doppelstarts: Führt ein anderer Termin den belegten Tag, entfällt der geschätzte dort schon. Eine Disc bleibt aus, ihre Bände sind eigene Termine.
 */
export function uebernimmGenannteTage(releases: Release[], genannt: GenannterTag[]): Release[] {
  const geaendert: Release[] = []
  for (const g of genannt) {
    const r = releases.find((x) => x.titleId === g.titleId && x.platform === g.platform && x.automatisch && x.schedule.estimated && startVorMeldetag(g.tag, x.schedule.firstEpisodeDate))
    if (!r || r.platform === 'disc') continue
    const { estimated: _geschaetzt, ...plan } = r.schedule
    r.schedule = { ...plan, firstEpisodeDate: g.tag }
    r.year = Number(g.tag.slice(0, 4))
    r.sources = [...new Set([...r.sources, g.quelle.url])]
    r.quellen = [...(r.quellen ?? []), g.quelle]
    geaendert.push(r)
  }
  return geaendert
}
