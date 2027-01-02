import type { Release } from '../../shared/types.ts'
import { termineNachOriginal } from '../../shared/synchro-original.ts'
import { log } from '../lib/util.ts'
import type { OriginalTermin } from '../lib/original-termine.ts'
import type { TmdbEintrag } from './folgentitel-tmdb.ts'

/** Originaltage einer Serie je Folgennummer — nur bei genau einer echten TMDB-Staffel (Staffel 0 sind Specials), sonst ist die Nummer nicht eindeutig. */
export function originalTage(eintrag: TmdbEintrag | undefined): Record<number, string> {
  const folgen = (eintrag?.folgen ?? []).filter((f) => f.s >= 1 && f.datum)
  if (new Set(folgen.map((f) => f.s)).size !== 1) return {}
  return Object.fromEntries(folgen.map((f) => [f.e, f.datum!]))
}

/**
 * Nennt eine Meldung einen neuen Tag nach einer Pause (`data/original-termine.yaml`), gilt er, solange TMDB vor ihr gelesen wurde oder für die Folge
 * keinen Tag führt. TMDBs Tage ab dieser Folge stammen dann aus der Zeit vor der Pause und fallen weg; dahinter geht es wöchentlich weiter.
 */
function mitPause(tage: Record<number, string>, eintrag: TmdbEintrag | undefined, pause: OriginalTermin | undefined): { tage: Record<number, string>; quelle?: string } {
  const geholtAm = eintrag?.geholtAm ?? ''
  if (pause && Object.keys(tage).length && (geholtAm <= pause.stand || !tage[pause.folge])) {
    const davor = Object.entries(tage).filter(([folge]) => Number(folge) < pause.folge)
    return { tage: { ...Object.fromEntries(davor), [pause.folge]: pause.tag }, quelle: pause.quelle }
  }
  return { tage, ...(eintrag?.tmdbId ? { quelle: `https://www.themoviedb.org/tv/${eintrag.tmdbId}` } : {}) }
}

/**
 * Schreibt `schedule.nachOriginal` an wöchentliche Releases, deren Synchro dem Original in stabilem Abstand folgt
 * (`shared/synchro-original.ts`). Feste Sendetage (Fernsehen) bleiben außen vor: dort ist der Plan der Anbieter selbst.
 * Gibt die Zahl der Releases zurück, an die etwas geschrieben wurde.
 */
export function schreibeNachOriginal(releases: Release[], tmdb: Record<string, TmdbEintrag>, pausen: ReadonlyMap<number, OriginalTermin> = new Map()): number {
  let n = 0
  for (const r of releases) {
    const s = r.schedule
    if (r.releaseType !== 'weekly' || !s?.observed || s.wochentage?.length) continue
    const bis = Math.max(1, s.firstEpisodeNumber ?? 1) + (s.episodeCount ?? 1) - 1
    const eintrag = tmdb[String(r.titleId)]
    const original = mitPause(originalTage(eintrag), eintrag, pausen.get(r.titleId))
    const nachOriginal = termineNachOriginal(s.observed, original.tage, bis)
    if (!Object.keys(nachOriginal).length) continue
    s.nachOriginal = nachOriginal
    if (original.quelle) s.nachOriginalQuelle = original.quelle
    n++
  }
  log(`Synchro nach Originalterminen fortgeschrieben: ${n} Releases`)
  return n
}
