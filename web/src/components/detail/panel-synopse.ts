import { useEffect, useState } from 'react'
import type { Title } from '@shared/types.ts'
import { cartoonHandlung } from './plot.ts'
import { loadFilmText, loadSynopsis, type Synopsis } from '../../lib/data.ts'
import { istFilmKennung } from '@shared/film-kennung.ts'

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
    /* Cartoons (negative Kennung) tragen ihre Beschreibung im Titel — für sie gibt es keine Gruppendatei (16.09.2026). */
    if (istFilmKennung(titleId) && title) {
      setSynopsis(cartoonHandlung(title))
      loadFilmText(titleId).then((text) => {
        if (alive) setSynopsis(cartoonHandlung({ ...title, synopsis: text }))
      }).catch(() => {})
    } else if (titleId < 0) {
      setSynopsis(title ? cartoonHandlung(title) : undefined)
    } else {
      loadSynopsis(titleId)
        .then((s) => {
          if (alive) setSynopsis(s)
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
