import { useCallback, useEffect, useRef, useState } from 'react'
import type { NewsErst } from '@shared/news-teil.ts'
import type { NewsEintrag } from '@shared/types.ts'
import { loadNews, type Dataset } from './data.ts'
import { ganzeNews } from './news-ganz.ts'

export interface NewsStand {
  /** `null`: noch keine da. */
  meldungen: NewsEintrag[] | null
  /** Gesetzt, solange nur die großen Kacheln und die neueste Ausgabe da sind (`shared/news-teil.ts`). */
  erst?: NewsErst
  /** Der Ausschnitt mit Kino, sobald `news-rest.json` da ist. */
  daten?: Dataset
}

/**
 * Die Meldungen der Seite: zuerst die aus der Kopfdatei (`data.news`), nach `holeRest` die der letzten 14 Tage (`shared/news-fenster.ts`), alle übrigen mit dem
 * vollen Datensatz oder sobald jemand Ältere verlangt. Scheitert `news.json` (`loadNews` liefert dann nichts), bleiben die vorigen stehen.
 */
export function useNewsMeldungen(data: Dataset, aeltere: boolean): NewsStand & { holeRest: () => void } {
  const [stand, setStand] = useState<NewsStand>({ meldungen: data.news ?? null, erst: data.newsErst })
  const start = useRef(data)
  const reicht = data.news !== undefined && !aeltere
  const holeAlle = useCallback(() => loadNews().then((liste) => setStand((alt) => (liste.length || !alt.meldungen ? { meldungen: liste, daten: alt.daten } : alt))), [])
  useEffect(() => {
    if (!reicht) void holeAlle()
  }, [reicht, holeAlle])
  const holeRest = useCallback(() => {
    if (!start.current.newsErst) return
    /* Kam `news.json` schneller, trägt sie schon alles. */
    ganzeNews(start.current).then((daten) => setStand((alt) => ({ meldungen: alt.erst ? daten.news! : alt.meldungen, daten })), holeAlle)
  }, [holeAlle])
  return { ...stand, holeRest }
}
