import { PLATFORMS, type PlatformId } from '@shared/types.ts'

/**
 * Schreibweisen, unter denen JustWatch/TMDB einen Anbieter als Bezugsweg (`watchLinks[].name`) führen, obwohl wir ihn
 * als Plattform kennen. Der Schlüssel ist klein geschrieben, ohne Klammerzusatz und ohne „über …“.
 */
export const ALIASE: Record<string, PlatformId> = {
  'disney plus': 'disneyplus',
  'animation digital network': 'adn',
  'rtl+': 'rtlplus',
  'netflix standard with ads': 'netflix',
  'paramount+': 'paramountplus',
}

/** Der Kanal aus dem Namen eines Prime-Bezugswegs („Amazon Prime (Crunchyroll)“); sonst `undefined`. */
const kanalAusShop = (shop: string): string | undefined => /^(?:Amazon Prime|Prime Video) \((.+)\)$/i.exec(shop)?.[1]

/** Amazons Stream-Angebot unter seinen Namen als Bezugsweg; „Amazon Video“ (Kaufladen) und „Amazon (DVD / Blu-ray)“ gehören nicht dazu. */
const PRIME_NAMEN = /^(?:Amazon Prime(?: Video)?|Prime Video)$/i

type Anbieter = { id: PlatformId | (string & {}); kanal?: string }

/** Rund 100 Namen, aber 4668 Stream-Links je Zählung des Filters (28.12.2026): jeder Name wird einmal zerlegt. */
const merker = new Map<string, Anbieter>()

/**
 * **Zu welchem Anbieter ein Bezugsweg gehört** (PR 7812: je Bereich eine Pille pro Anbieter): Prime mit und ohne Kanal, eine Plattform unter
 * ihrem Namen, sonst der Shop selbst. Wörtlich verglichen: „Paramount+ über Apple TV“ ist ein anderes Angebot als „Paramount+“.
 * Die eine Ableitung für die Pillen der Titelansicht und den Anbieter-Filter der Datenbank (`wege-filter.ts`); eigene Datei, weil der Filter im Start liegt.
 */
export function anbieterDesShops(shop: string): Anbieter {
  let anbieter = merker.get(shop)
  if (!anbieter) {
    anbieter = ermittle(shop)
    merker.set(shop, anbieter)
  }
  return anbieter
}

function ermittle(shop: string): Anbieter {
  const kanal = kanalAusShop(shop)
  if (kanal) return { id: 'primevideo', kanal }
  const name = shop.replace(/ \((?:über|via) TMDB\)$/, '')
  if (PRIME_NAMEN.test(name)) return { id: 'primevideo' }
  const klein = name.toLowerCase()
  const plattform = (Object.keys(PLATFORMS) as PlatformId[]).find((p) => PLATFORMS[p].name.toLowerCase() === klein)
  // Nur eigene Einträge: „constructor“ oder „__proto__“ träfe sonst Geerbtes des Objekts.
  return { id: plattform ?? (Object.hasOwn(ALIASE, klein) ? ALIASE[klein]! : name) }
}
