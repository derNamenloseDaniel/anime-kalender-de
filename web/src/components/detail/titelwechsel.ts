import { useEffect, useMemo, useRef } from 'react'
import type { Title } from '@shared/types.ts'
import { useTeilenAdresse } from './teilen-adresse.ts'
import { PANEL_KENNUNG } from './reihen-spur-regeln.ts'
import { titelMitTerminBereichen } from './stream-bereiche.ts'
import type { Dataset } from '../../lib/data.ts'
import { GRUNDTITEL, tabTitel } from '../../lib/tab-titel.ts'

/** Der Titel, wie das Panel ihn zeigt (Bereiche eingerechnet), und ob er Termine hat — der Tab-Titel vor dem Panel steht in `lib/tab-titel.ts`. */
export function panelTitel(data: Pick<Dataset, 'titleById' | 'releasesByTitle'>, id: number): { title: Title | undefined; mitTermin: boolean } {
  const releases = data.releasesByTitle.get(id) ?? []
  return { title: titelMitTerminBereichen(data.titleById.get(id), releases), mitTermin: releases.length > 0 }
}

/**
 * `panelTitel` als Hook. Der Rohtitel steht in den Abhängigkeiten: `ladeTitelBestand` trägt Titel nachträglich in dieselbe
 * `titleById` ein (`data` bleibt dieselbe Instanz); ohne ihn bliebe das Panel eines nachgeladenen Titels leer (03.11.2026).
 */
export function usePanelTitel(data: Pick<Dataset, 'titleById' | 'releasesByTitle'>, id: number): { title: Title | undefined; mitTermin: boolean } {
  const roh = data.titleById.get(id)
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `roh` ist der Auslöser, kein Eingabewert
  return useMemo(() => panelTitel(data, id), [roh, data, id])
}

/**
 * **Der eine Ort für alles, was beim Titelwechsel im offenen Panel mitwechseln muss:** das Panel steht oben (der Container
 * `data-panel` scrollt, nicht die Seite; kein `scrollIntoView`, kein Gleiten — das scrollte das Panel vor, 09.10.2026) und der
 * Tab heißt wie der Titel. Panel zu: Tab zurück auf den Grundtitel. Links im Panel (Ähnliche, Reihe, `wechsleZu`) ändern nur die Adresse.
 */
export function useTitelwechsel(titleId: number, title: Title | undefined, mitTermin: boolean): void {
  useTeilenAdresse(title)
  const gesehen = useRef(titleId)
  useEffect(() => {
    if (gesehen.current === titleId) return
    gesehen.current = titleId
    const panel = document.querySelector<HTMLElement>(`[data-panel="${PANEL_KENNUNG}"]`)
    if (panel) panel.scrollTop = 0
  }, [titleId])
  const tab = title ? tabTitel(title, mitTermin) : undefined
  useEffect(() => {
    if (tab === undefined) return
    document.title = tab // title-ok: Tabtitel
    return () => {
      document.title = GRUNDTITEL // title-ok: Tabtitel
    }
  }, [tab])
}
