/**
 * Felder, die aus dem aniSearch-Bestand an den Titel kommen: Disc-Bonus-Beleg und Laufzeit.
 *
 * Laufzeit (Daniel, 04.10.2026): Ein Special mit drei Folgen à zwei Minuten ist für Nutzer weniger interessant
 * als eines in Serien- oder Filmlänge — die Angabe gehört in jedes Detail-Panel. Quelle ist die Laufzeit je
 * Folge laut aniSearch (`info.runtimeMinutes`, bei 3.166 von 3.190 Einträgen gesetzt, 04.10.2026). Sie überschreibt den
 * AniList-Rückfall (`laufzeitAusAnilist`; Stichprobe 21.11.2026: 44 von 50 auf ±2 min gleich).
 */
import type { Title } from '../../shared/types.ts'
import { discBonusAnwenden } from './disc-bonus.ts'
import { ladeAnisearchAbruf } from './anisearch-verworfen.ts'
import { EIGENE_ID_BASIS } from '../../shared/eigene-titel.ts'
import { ladeLaufzeitHand } from './laufzeit-hand.ts'

export function anisearchFelderAnwenden(titles: Map<number, Title>): string {
  const bonus = discBonusAnwenden(titles)
  const roh = ladeAnisearchAbruf<{ info?: { runtimeMinutes?: number } }>()
  const hand = ladeLaufzeitHand()
  let laufzeit = 0
  let ausAnilist = 0
  for (const t of titles.values()) {
    const min = roh[String(t.id)]?.info?.runtimeMinutes
    if (min && min > 0) {
      t.runtimeMin = min
      laufzeit++
    } else if (t.runtimeMin && t.id < EIGENE_ID_BASIS) ausAnilist++
    else if (!t.runtimeMin && hand.has(t.id)) t.runtimeMin = hand.get(t.id)
  }
  return `${bonus.belegt} Titel als Bonus auf einer deutschen Disc belegt (${bonus.nebenbei.length} nur als Bonus neben anderem Inhalt, ohne Marke: ${bonus.nebenbei.join(', ') || '–'}), ${laufzeit} mit Laufzeit aus aniSearch, ${ausAnilist} aus AniList`
}

let laufzeiten: Map<number, number> | undefined

function anisearchLaufzeit(id: number): number | undefined {
  laufzeiten ??= new Map(
    Object.entries(ladeAnisearchAbruf<{ info?: { runtimeMinutes?: number } }>())
      .filter(([, e]) => (e.info?.runtimeMinutes ?? 0) > 0)
      .map(([id, e]) => [Number(id), e.info!.runtimeMinutes!]),
  )
  return laufzeiten.get(id)
}

/** Für Titel, die nicht durch die Titelkarte laufen (Katalog hinter dem Toggle): Laufzeit aus aniSearch, wo bekannt. */
export function mitLaufzeit<T extends { id: number; runtimeMin?: number }>(t: T): T {
  const min = anisearchLaufzeit(t.id)
  return min && t.runtimeMin === undefined ? { ...t, runtimeMin: min } : t
}

/** Die Laufzeit, die der Titel am Ende des Baus zeigt (aniSearch vor AniList), für Phasen vor `anisearchFelderAnwenden`. */
export function mitGezeigterLaufzeit<T extends { id: number; runtimeMin?: number }>(t: T): T {
  const min = anisearchLaufzeit(t.id)
  return min ? { ...t, runtimeMin: min } : t
}
