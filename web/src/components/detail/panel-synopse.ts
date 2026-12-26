import { useEffect, useState } from 'react'
import { loadSynopsis, type Synopsis } from '../../lib/data.ts'

/**
 * Die Angaben zur Handlung (`undefined`, bis sie da sind oder wenn die Datei nicht kam; `null` = kein Eintrag) samt den Aufklapp-Zuständen;
 * die Schlagworte fallen beim Titelwechsel zurück.
 */
export function usePanelSynopse(titleId: number) {
  const [synopsis, setSynopsis] = useState<Synopsis | null | undefined>()
  const [allKeywords, setAllKeywords] = useState(false)
  /** Die ersten drei Genres reichen fuer die Frage "ist das meins?". */
  const [genresOffen, setGenresOffen] = useState(false)

  useEffect(() => {
    let alive = true
    setSynopsis(undefined)
    loadSynopsis(titleId)
      .then((s) => {
        if (alive) setSynopsis(s ?? null)
      })
      .catch(() => {})
    setAllKeywords(false)
    return () => {
      alive = false
    }
  }, [titleId])

  return { synopsis, allKeywords, setAllKeywords, genresOffen, setGenresOffen }
}
