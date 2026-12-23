import { PLATFORMS } from '@shared/types.ts'
import { plattformVonWegName } from '../../lib/anbieter-wegname.ts'
import type { PillenAnbieter } from './prime-zugaenge.tsx'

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

/** Name eines Bezugswegs: über Prime immer „Prime Video“ (den Kanal sagt sein Zeichen, `PrimeZugaenge`), sonst der Name des Shops. */
export const shopName = (shop: string): string => (anbieterDesShops(shop).id === 'primevideo' ? PLATFORMS.primevideo.name : shop)
