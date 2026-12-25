import { useRef } from 'react'
import type { Title } from '@shared/types.ts'

/** Die drei Zeilen neben dem Poster als Text: Name, Teil samt Altersfreigabe, Laufzeit/Start/Studio. */
export interface KopfZeilen {
  name: string
  unter: string
  meta: string
}

/** Leere Zeile mit Höhe: hält den Platz der Unterzeile, bis die Reihe den Teilnamen nennt. */
const LEERE_ZEILE = '\u00a0'

/**
 * Sicher Teil einer Reihe, die noch nicht geladen ist: Die Unterzeile mit dem Teilnamen kommt dann fast immer (369 von 400 Titeln
 * ohne FSK, 25.12.2026). Der erste Teil trägt die eigene Kennung als Reihe und bleibt bei der Mehrzahl ohne Teilnamen.
 */
export const teilnameKommt = (title: Pick<Title, 'id' | 'franchiseId'>, reiheGeladen: boolean): boolean =>
  !reiheGeladen && title.franchiseId !== undefined && title.franchiseId !== title.id

/**
 * **Der Kopf behält mindestens die Höhe, mit der er zuerst stand.** Bei einem direkt geöffneten Titel kommt `franchises.json` erst Sekunden nach dem Panel
 * (`loadFranchisesNachTiteln`): Aus „Bleach: The Movie - Hell Verse“ wird „Bleach“ mit der Unterzeile „The Movie - Hell Verse“, der Name braucht eine Zeile
 * weniger, und alles darunter rückte um 8 bis 42 px (CLS bis 0,24; 1.606 von 2.933 Titeln ändern dabei ihren Kopf, 25.12.2026).
 * Liefert die Zeilen des ersten Zeichnens dieses Titels, solange sie andere sind als jetzt, sonst nichts.
 */
export function useErsterKopf(titelId: number, jetzt: KopfZeilen, unterzeileKommt: boolean): KopfZeilen | undefined {
  const erster = useRef<{ id: number; zeilen: KopfZeilen } | undefined>(undefined)
  if (erster.current?.id !== titelId) {
    erster.current = { id: titelId, zeilen: { ...jetzt, unter: jetzt.unter || (unterzeileKommt ? LEERE_ZEILE : '') } }
  }
  const { zeilen } = erster.current
  return zeilen.name === jetzt.name && zeilen.unter === jetzt.unter && zeilen.meta === jetzt.meta ? undefined : zeilen
}

const TEXT = 'before:content-[attr(data-text)]'

/** Unsichtbar in derselben Rasterzelle wie die echten Zeilen: Die Zelle wird so hoch wie die höhere der beiden Fassungen, in jeder Schriftgröße und Breite. Kein Textknoten. */
export function KopfPlatz({ zeilen }: { zeilen: KopfZeilen | undefined }) {
  if (!zeilen) return null
  return (
    <div aria-hidden="true" data-kopf-platz className="invisible col-start-1 row-start-1 min-w-0">
      <div data-text={zeilen.name} className={`${TEXT} line-clamp-2 text-t1 font-bold`} />
      {zeilen.unter && <div data-text={zeilen.unter} className={`${TEXT} mt-1 text-t3`} />}
      <div data-text={zeilen.meta} className={`${TEXT} mt-1 text-t4`} />
    </div>
  )
}
