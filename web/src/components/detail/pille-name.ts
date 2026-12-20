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

/** Name einer Anbieter-Pille: mit Kanal „<Kanal>-Kanal“, sonst der Anbietername. */
export function pillenName(anbieter: string, kanal?: string): PillenName {
  return kanal ? { kurz: `${kanal}-Kanal`, voll: `${anbieter} (${kanal})` } : { kurz: anbieter, voll: anbieter }
}

/** Name eines Bezugswegs über Prime: der Shop-Name wird gekürzt, wo er „Amazon Prime (<Kanal>)“ lautet. */
export function shopName(shop: string): PillenName {
  const kanal = kanalAusShop(shop)
  return kanal ? pillenName(shop.slice(0, shop.indexOf('(')).trim(), kanal) : { kurz: shop, voll: shop }
}
