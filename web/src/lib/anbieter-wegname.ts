import { PLATFORMS, type PlatformId } from '@shared/types.ts'

/**
 * Schreibweisen, unter denen JustWatch/TMDB einen Anbieter als Bezugsweg (`watchLinks[].name`) führen, obwohl wir ihn
 * als Plattform kennen. Der Schlüssel ist klein geschrieben, ohne Klammerzusatz und ohne „über …“.
 */
const ALIASE: Record<string, PlatformId> = {
  'disney plus': 'disneyplus',
  'animation digital network': 'adn',
  'rtl+': 'rtlplus',
  'netflix standard with ads': 'netflix',
  'paramount+': 'paramountplus',
}

/** Die Plattform hinter dem Namen eines Bezugswegs, wenn er nur anders geschrieben ist als in `PLATFORMS`. */
export function plattformVonWegName(name: string): PlatformId | undefined {
  const kern = name.toLowerCase().replace(/(^|\S)\s*\(.*$/, '$1').replace(/(^|\S)\s+über\s.*$/, '$1').trim()
  // Nur eigene Einträge: „constructor“ oder „__proto__“ träfe sonst Geerbtes des Objekts.
  return Object.hasOwn(ALIASE, kern) ? ALIASE[kern] : undefined
}

/** Der Kanal aus dem Namen eines Prime-Bezugswegs („Amazon Prime (Crunchyroll)“); sonst `undefined`. */
export const kanalAusShop = (shop: string): string | undefined => /^(?:Amazon Prime|Prime Video) \((.+)\)$/i.exec(shop)?.[1]

/** Amazons Stream-Angebot unter seinen Namen als Bezugsweg; „Amazon Video“ (Kaufladen) und „Amazon (DVD / Blu-ray)“ gehören nicht dazu. */
const PRIME_NAMEN = /^(?:Amazon Prime(?: Video)?|Prime Video)$/i

/**
 * **Zu welchem Anbieter ein Bezugsweg gehört** (PR 7812: je Bereich eine Pille pro Anbieter): Prime mit und ohne Kanal, eine Plattform unter
 * ihrem Namen, sonst der Shop selbst. Wörtlich verglichen: „Paramount+ über Apple TV“ ist ein anderes Angebot als „Paramount+“.
 */
export function anbieterDesShops(shop: string): { id: PlatformId | (string & {}); kanal?: string } {
  const kanal = kanalAusShop(shop)
  if (kanal) return { id: 'primevideo', kanal }
  const name = shop.replace(/ \((?:über|via) TMDB\)$/, '')
  if (PRIME_NAMEN.test(name)) return { id: 'primevideo' }
  const plattform = (Object.keys(PLATFORMS) as (keyof typeof PLATFORMS)[]).find((p) => PLATFORMS[p].name.toLowerCase() === name.toLowerCase())
  return { id: plattform ?? (/\(| über /i.test(name) ? undefined : plattformVonWegName(name)) ?? name }
}
