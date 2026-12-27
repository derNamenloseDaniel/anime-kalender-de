import type { NewsEintrag, NewsMeldung } from './types.ts'

/** So viele Tage zeigt „News“ von Anfang an; Älteres kommt auf Knopfdruck. */
export const NEWS_TAGE = 14

/** Dieselbe Aussage: gleicher Teil, gleiches Release, gleiche Art. Nur darunter löst eine Meldung eine andere ab (`web/src/lib/news-verlauf.ts`). */
export const newsAussage = (e: Pick<NewsEintrag, 'titelId'>, m: NewsMeldung): string => `${m.teilId ?? e.titelId}|${m.release ?? ''}|${m.art}`
