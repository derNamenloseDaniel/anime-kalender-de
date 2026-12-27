import { useEffect, useState } from 'react'
import type { NewsEintrag } from '@shared/types.ts'
import { loadNews, type Dataset } from './data.ts'

/**
 * Die Meldungen der Seite: zuerst die aus der Kopfdatei (`data.news`, `shared/news-fenster.ts`), alle übrigen mit dem vollen Datensatz oder sobald jemand Ältere
 * verlangt. Scheitert `news.json` (`loadNews` liefert dann nichts), bleiben die ersten stehen. `null`: noch keine da.
 */
export function useNewsMeldungen(data: Dataset, aeltere: boolean): NewsEintrag[] | null {
  const [meldungen, setMeldungen] = useState<NewsEintrag[] | null>(data.news ?? null)
  const reicht = data.news !== undefined && !aeltere
  useEffect(() => {
    if (reicht) return
    let abgebrochen = false
    void loadNews().then((liste) => {
      if (!abgebrochen) setMeldungen((alt) => (liste.length || !alt ? liste : alt))
    })
    return () => {
      abgebrochen = true
    }
  }, [reicht])
  return meldungen
}
