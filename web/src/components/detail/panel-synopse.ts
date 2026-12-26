import { useEffect, useState } from 'react'
import type { Title } from '@shared/types.ts'
import { cartoonHandlung } from '@shared/cartoon-handlung.ts'
import { loadSynopsis, type Synopsis } from '../../lib/data.ts'

/** Der Satz eines Cartoons ist ausgeliefert, aber noch nicht freigegeben: Die Karte zeigt weiter nur den TMDB-Text. */
const ohneSatz = (s: Synopsis | undefined): Synopsis | undefined => s && { ...s, satz: undefined }

/** Die Inhaltsangabe des Titels samt den Aufklapp-Zuständen; Schlagworte und Handlung fallen beim Titelwechsel zurück. */
export function usePanelSynopse(titleId: number, title: Title | undefined) {
  const [synopsis, setSynopsis] = useState<Synopsis | undefined>()
  const [allKeywords, setAllKeywords] = useState(false)
  const [plotOffen, setPlotOffen] = useState(false)
  /** Die ersten drei Genres reichen fuer die Frage "ist das meins?". */
  const [genresOffen, setGenresOffen] = useState(false)

  useEffect(() => {
    let alive = true
    setSynopsis(undefined)
    /* Bis zum ersten Bau nach dem 26.12.2026 tragen Cartoons (negative Kennung) ihre Beschreibung noch im Titel. */
    if (titleId < 0 && title?.synopsis) {
      setSynopsis(cartoonHandlung(title))
    } else {
      loadSynopsis(titleId)
        .then((s) => {
          if (alive) setSynopsis(titleId < 0 ? ohneSatz(s) : s)
        })
        .catch(() => {})
    }
    setAllKeywords(false)
    setPlotOffen(false)
    return () => {
      alive = false
    }
  }, [titleId, title?.synopsis, title?.tmdbId])

  return { synopsis, allKeywords, setAllKeywords, plotOffen, setPlotOffen, genresOffen, setGenresOffen }
}
