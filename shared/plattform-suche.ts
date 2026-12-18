/** Amazon-Suchlink als Fallback für Kauf-Releases. */
export function amazonSearchUrl(query: string): string {
  return `https://www.amazon.de/s?k=${encodeURIComponent(`${query} Anime Blu-ray`)}`
}

/** Amazon-Suche nach der EAN: zeigt das genau eine Produkt (Conan Box 1, gemessen 27.10.2026), anders als die Namenssuche. */
export function amazonEanUrl(ean: string): string {
  return `https://www.amazon.de/s?k=${ean}`
}

/** Die ASIN einer Amazon-Produktseite (`/dp/<ASIN>`, `/<Titel>/dp/<ASIN>`, `/gp/product/<ASIN>`); Suchen und andere Shops: nichts. */
export function amazonAsin(url: string | undefined): string | undefined {
  return /^https:\/\/(?:www\.)?amazon\.de\/(?:[^/?#]+\/)?(?:dp|gp\/product)\/([A-Z0-9]{10})(?:[/?#]|$)/.exec(url ?? '')?.[1]
}

/** Produktseite einer ASIN auf amazon.de, ohne Partner-Kennung und Zusätze. */
export function amazonProduktUrl(asin: string): string {
  return `https://www.amazon.de/dp/${asin}`
}

/** Wie genau führt ein Amazon-Link zum Produkt? `name` = Namenssuche (viele Treffer), `ean` = ein Treffer, `produkt` = Produktseite. */
export function amazonLinkArt(url: string | undefined): 'name' | 'ean' | 'produkt' | undefined {
  const m = /^https:\/\/(?:www\.)?amazon\.[a-z.]+\/(s\?|(?:[^/?#]+\/)?dp\/|gp\/product\/)(?:k=([^&]*))?/.exec(url ?? '')
  if (!m) return undefined
  if (m[1] !== 's?') return 'produkt'
  return /^\d{8,14}$/.test(m[2] ?? '') ? 'ean' : 'name'
}

/**
 * Prime-Video-Links laufen bei uns grundsätzlich über **amazon.de**.
 *
 * Zwei Gründe. Erstens: Die ASIN ist **nicht** marktübergreifend gleich —
 * `amazon.com/dp/B0H1QXXRG1` auf `amazon.de` umzuschreiben führt zuverlässig
 * auf eine Fehlerseite (am 08.08.2026 genau so passiert). AniList verlinkt fast
 * immer die US-Storefront, ihre Kennungen sind hier also wertlos.
 * Zweitens: `amazon.de` ist die vertrautere Adresse als `primevideo.com` und
 * führt zur selben Inhalteseite.
 *
 * Ein brauchbarer Deeplink kann deshalb nur aus der Kuratierung kommen; alles
 * andere wird zur Suche.
 */
export function isUnusablePrimeLink(url: string): boolean {
  return !/^https:\/\/(www\.)?amazon\.de\//.test(url)
}

/** Suche auf amazon.de statt eines Deeplinks, der ins Leere führt. */
export function primeVideoSearchUrl(query: string): string {
  return `https://www.amazon.de/s?k=${encodeURIComponent(query)}&i=instant-video`
}

/*
  Suchadressen der Streamingdienste (`platformSearchUrl`) und `searchableName` sind am 17.12.2026 entfallen: Daniel, „keine
  suchadresse fallback … dürfen wir auch nirgends benutzen“. Eine Pille ohne Titelseite zeigt „Link folgt“ (`shared/pillen-ziel.ts`).
*/
