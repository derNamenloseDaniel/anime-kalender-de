import { useEffect, useState } from 'react'
import type { NewsEintrag } from '@shared/types.ts'
import { loadNews } from './data.ts'

/** Die Meldungen der Seite. `null`: noch keine da. */
export function useNewsMeldungen(): NewsEintrag[] | null {
  const [meldungen, setMeldungen] = useState<NewsEintrag[] | null>(null)
  useEffect(() => {
    let abgebrochen = false
    void loadNews().then((liste) => {
      if (!abgebrochen) setMeldungen(liste)
    })
    return () => {
      abgebrochen = true
    }
  }, [])
  return meldungen
}
