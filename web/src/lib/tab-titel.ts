import type { Title } from '@shared/types.ts'
import { anzeigeName } from '@shared/titles.ts'
import { seitenTitel } from '@shared/seiten-titel.ts'
import type { Dataset } from './data.ts'

/** Tab-Titel der Ansicht ohne offenes Panel; gleicht `<title>` in `web/index.html` (Test in `pipeline/check-titelwechsel.ts`). */
export const GRUNDTITEL = 'Deutscher Anime-Kalender: Anime mit deutscher Synchro'

/** Tab-Titel eines offenen Titels, im Format der Teilseite; „Termine“ nur, wo der Titel welche hat. */
export function tabTitel(title: Title, mitTermin: boolean): string {
  return seitenTitel(anzeigeName(title), title, mitTermin)
}

/**
 * Tab-Titel zu einer Kennung, wie das Panel ihn setzt; ohne Titel in den Daten nichts. Aus dem Rohtitel: Das Panel rechnet nur die Folgenbereiche seiner Wege
 * dazu (`titelMitTerminBereichen`), und die liest der Tab-Titel nicht. So bleibt diese Rechnung aus dem Start-Bündel (4 KB).
 */
export function tabTitelFuerId(data: Pick<Dataset, 'titleById' | 'releasesByTitle'>, id: number): string | undefined {
  const title = data.titleById.get(id)
  return title && tabTitel(title, (data.releasesByTitle.get(id) ?? []).length > 0)
}
