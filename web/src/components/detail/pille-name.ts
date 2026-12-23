import { PLATFORMS } from '@shared/types.ts'
import { plattformVonWegName } from '../../lib/anbieter-wegname.ts'
import type { PillenAnbieter } from './sammel-pille.tsx'

/**
 * **Kanal-Pillen tragen den Kanal als Namen** (Daniel, 20.12.2026: „Amazon Prime (Crunchyroll)“ → Prime-Zeichen und „Crunchyroll-Kanal“):
 * die Pille bleibt einzeilig, der Anbieter steckt im Zeichen. Der volle Name steht im Hinweis und für Screenreader (`sr-only`).
 */
export interface PillenName {
  /** Sichtbarer Name der Pille. */
  kurz: string
  /** Voller Name („Amazon Prime (Crunchyroll)“) für Hinweis und Vorlesen; gleich `kurz`, wo nichts gekürzt wurde. */
  voll: string
}

/** Der Kanal aus dem Namen eines Prime-Bezugswegs („Amazon Prime (Crunchyroll)“); sonst `undefined`. */
export const kanalAusShop = (shop: string): string | undefined => /^(?:Amazon Prime|Prime Video) \((.+)\)$/i.exec(shop)?.[1]

/** Amazons Stream-Angebot unter seinen Namen als Bezugsweg; „Amazon Video“ (Kaufladen) und „Amazon (DVD / Blu-ray)“ gehören nicht dazu. */
const PRIME_NAMEN = /^(?:Amazon Prime(?: Video)?|Prime Video)$/i

/**
 * **Zu welchem Anbieter ein Bezugsweg gehört** (PR 7812: je Bereich eine Pille pro Anbieter): Prime mit und ohne Kanal, eine Plattform unter
 * ihrem Namen, sonst der Shop selbst. Wörtlich verglichen: „Paramount+ über Apple TV“ ist ein anderes Angebot als „Paramount+“.
 */
export function anbieterDesShops(shop: string): PillenAnbieter {
  const kanal = kanalAusShop(shop)
  if (kanal) return { id: 'primevideo', kanal }
  const name = shop.replace(/ \((?:über|via) TMDB\)$/, '')
  if (PRIME_NAMEN.test(name)) return { id: 'primevideo' }
  const plattform = (Object.keys(PLATFORMS) as (keyof typeof PLATFORMS)[]).find((p) => PLATFORMS[p].name.toLowerCase() === name.toLowerCase())
  return { id: plattform ?? (/\(| über /i.test(name) ? undefined : plattformVonWegName(name)) ?? name }
}

/** Name einer Anbieter-Pille: mit Kanal „<Kanal>-Kanal“, sonst der Anbietername. */
export function pillenName(anbieter: string, kanal?: string): PillenName {
  return kanal ? { kurz: `${kanal}-Kanal`, voll: `${anbieter} (${kanal})` } : { kurz: anbieter, voll: anbieter }
}

/** Name eines Bezugswegs über Prime: der Shop-Name wird gekürzt, wo er „Amazon Prime (<Kanal>)“ lautet. */
export function shopName(shop: string): PillenName {
  const kanal = kanalAusShop(shop)
  return kanal ? pillenName(shop.slice(0, shop.indexOf('(')).trim(), kanal) : { kurz: shop, voll: shop }
}
