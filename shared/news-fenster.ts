import { addDays } from './time.ts'
import type { NewsEintrag, NewsMeldung } from './types.ts'

/** So viele Tage zeigt „News“ von Anfang an; Älteres kommt auf Knopfdruck. */
export const NEWS_TAGE = 14

/** Dieselbe Aussage: gleicher Teil, gleiches Release, gleiche Art. Nur darunter löst eine Meldung eine andere ab (`web/src/lib/news-verlauf.ts`). */
export const newsAussage = (e: Pick<NewsEintrag, 'titelId'>, m: NewsMeldung): string => `${m.teilId ?? e.titelId}|${m.release ?? ''}|${m.art}`

/**
 * Was „News“ beim Öffnen zeigt: die Einträge der letzten `NEWS_TAGE` Tage vor `stand` und die älteren, die mit einem davon eine Aussage teilen (ihr Verlauf steht
 * unter der neuen Meldung). Wer später als am Tag `stand` öffnet, zeigt weniger Tage; der Ausschnitt reicht also immer.
 */
export function newsFenster(news: NewsEintrag[], stand: string): NewsEintrag[] {
  const ab = addDays(stand, -NEWS_TAGE)
  const aussagen = (e: NewsEintrag): string[] => e.meldungen.filter((m) => m.release).map((m) => newsAussage(e, m))
  const gezeigt = new Set(news.filter((e) => e.am >= ab).flatMap(aussagen))
  return news.filter((e) => e.am >= ab || aussagen(e).some((a) => gezeigt.has(a)))
}
