import { useEffect, useState } from 'react'
import { loadSynopsis, type Synopsis } from '../../lib/data.ts'

/**
 * Die Angaben zur Handlung (`undefined`, bis sie da sind oder wenn die Datei nicht kam; `null` = kein Eintrag) samt den Aufklapp-Zuständen;
 * die Schlagworte fallen beim Titelwechsel zurück.
 */
export function usePanelSynopse(titleId: number) {
  /* Mit der Kennung gemerkt: Beim Titelwechsel gehören Handlung und Wege des vorigen Titels keinen Durchlauf lang zum neuen. */
  const [geladen, setGeladen] = useState<{ titleId: number; synopsis: Synopsis | null }>()
  const [allKeywords, setAllKeywords] = useState(false)
  /** Die ersten drei Genres reichen fuer die Frage "ist das meins?". */
  const [genresOffen, setGenresOffen] = useState(false)

  useEffect(() => {
    let alive = true
    loadSynopsis(titleId)
      .then((s) => {
        if (alive) setGeladen({ titleId, synopsis: s ?? null })
      })
      .catch(() => {})
    setAllKeywords(false)
    return () => {
      alive = false
    }
  }, [titleId])

  const synopsis = geladen?.titleId === titleId ? geladen.synopsis : undefined
  return { synopsis, allKeywords, setAllKeywords, genresOffen, setGenresOffen }
}
