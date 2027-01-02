/**
 * **„Ab sofort“ nennt den Meldetag, nicht den Starttag** (02.01.2027): Ein Sammelartikel ohne Tag trägt seinen Veröffentlichungstag als geschätztes Datum.
 * Disney+ zeigt „Twisted-Wonderland: Episode of Savanaclaw“ seit dem 23.12.2026, Anime2You meldete es am 26.12.; Berserk Part 2 lief bei Aniverse ab dem
 * 24.12. und stand ebenfalls am 26.12. in der Meldung. Ein Termin kurz vor dem Meldetag ist derselbe Start.
 */
import { addDays } from '../../shared/time.ts'
import type { Quelle, Release } from '../../shared/types.ts'
import type { Vorschlag } from './meldungen.ts'

/** Älter ist der belegte Tag höchstens so weit, sonst kann es ein zweiter Zugang sein. */
export const DOPPELSTART_TAGE = 14

/** Liegt `start` am Meldetag oder höchstens `DOPPELSTART_TAGE` davor? */
export function startVorMeldetag(start: string | undefined, meldetag: string): boolean {
  return start !== undefined && start <= meldetag && start >= addDays(meldetag, -DOPPELSTART_TAGE)
}

/**
 * Hat `releasesAus` aus „ab sofort“ schon einen Termin am Meldetag gemacht und nennt `v` für denselben Titel und Anbieter den Starttag davor, gilt dieser
 * Tag: Die Meldung mit Sprachzusage wird zuerst gelesen und hätte ihn sonst verdrängt. Der Artikel kommt als Quelle dazu.
 */
export function genannterTagStattMeldetag(out: Release[], v: Pick<Vorschlag, 'dates' | 'articleUrl'>, titleId: number, platform: string, tag: string, quelle: Quelle): void {
  if (v.dates?.some((d) => d.iso === tag && d.geschaetzt)) return
  const r = out.find((x) => x.titleId === titleId && x.platform === platform && x.schedule.estimated)
  if (!r || !startVorMeldetag(tag, r.schedule.firstEpisodeDate)) return
  const { estimated: _geschaetzt, ...plan } = r.schedule
  r.schedule = { ...plan, firstEpisodeDate: tag }
  r.year = Number(tag.slice(0, 4))
  r.sources = [...new Set([...r.sources, v.articleUrl])]
  r.quellen = [...(r.quellen ?? []), quelle]
}
