import type { Title } from './types.ts'

/**
 * `cartoon-seiten/<letzte Ziffer>.json`: Kennung (ohne Minus) → Adresse der Titelseite. Cartoons und westliche Filme stehen unter `/t/<Name>-<Nummer>/`, eine Adresse
 * `#/…?t=-<Nummer>` nennt den Namen nicht. Zehn Dateien, weil eine für alle 54 KB gzip wog (26.12.2026: 3.966 Titel); eine Weiterleitung je Titel zählte dagegen mit
 * tausenden Dateien gegen die Grenze des Hosters (`tools/dateibudget.ts`).
 */
export const CARTOON_SEITEN_ORDNER = 'cartoon-seiten'

/** Die Datei der Ziffer 0, stellvertretend für alle zehn: Das Skript im Kopf tauscht nur die Ziffer (`tools/vite-vorladen-titel.ts`), die Kennung gilt dem Ordner. */
export const CARTOON_SEITEN_MUSTER = `${CARTOON_SEITEN_ORDNER}/0`

/** Ein Titel ohne Adresse (`undefined`) fällt beim Schreiben als JSON weg. */
export type CartoonSeiten = Record<string, string | undefined>

/** Je letzter Ziffer die Adressen. `umleitung`: zusammengelegte Titel `[alt, neu]`; ein alter Cartoon führt auf die Seite des neuen, auch wenn der ein Anime ist. */
export function cartoonSeiten(westliche: Pick<Title, 'id' | 'slug'>[], umleitung: [number, number, ...unknown[]][]): CartoonSeiten[] {
  const name = new Map(westliche.map((t) => [t.id, t.slug]))
  const alte = umleitung.filter(([alt]) => alt < 0).map(([alt, neu]): [number, string | undefined] => [alt, neu < 0 ? name.get(neu) : String(neu)])
  const alle = [...name, ...alte]
  return Array.from({ length: 10 }, (_, ziffer) => Object.fromEntries(alle.filter(([id]) => -id % 10 === ziffer).map(([id, adresse]) => [String(-id), adresse])))
}
