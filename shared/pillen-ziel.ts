import type { PlatformId } from './types.ts'
import { istLink } from './quelle.ts'

/**
 * **Wohin eine Anbieter-Pille führt** (Daniel, 17.12.2026, Heidi auf RTL+): Eine Funktion für Termin-Pillen, Weg-Pillen, Disc- und
 * Kinoangaben; die Oberfläche fragt nur sie.
 *
 * - `direkt`: die echte Adresse (Kauf-, Anbieter- oder Weg-Adresse).
 * - `quelle`: Fernsehen und Kino haben keine Titelseite beim Anbieter; dort führt die Pille zur Quelle des Termins (Programm,
 *   Kinoheld-Filmseite, sonst die Meldung), nur eine echte Seite (`istLink`, nie eine API-Adresse).
 * - kein Ziel: Die Pille zeigt „Link folgt“, bis die Titelseite gefunden ist.
 *
 * **Nie eine Suchadresse** (Daniel, 17.12.2026 20:10: „keine suchadresse fallback … dürfen wir auch nirgends benutzen“): Eine
 * Suche als Adresse zählt wie keine Adresse. Ausnahme bis zu Daniels Entscheidung: Disc-Kauflinks über die Amazon-Suche
 * (`amazonEanUrl`, 27.10.2026: die EAN-Suche zeigt genau ein Produkt), gezählt im Bau-Wächter `pillen-ziel-fehler.ts`.
 */
export type PillenZiel = { url: string; art: 'direkt' | 'quelle' }

export type PillenEingabe = {
  platform: PlatformId
  /** Echte Adresse (Weg-Adresse oder Anbieteradresse), falls bekannt. */
  url?: string
  /** Kaufadresse; geht vor `url`. */
  buyUrl?: string
  /** Quellen des Termins, für Kino (Kinoheld zuerst) und als letzter Halt bei TV. */
  sources?: string[]
  /** TV: Programmadresse oder Quelle, die die Zeile schon kennt. */
  ersatz?: string
}

const KINOHELD = /^https:\/\/www\.kinoheld\.de\/film\//

/**
 * Suchadresse eines Anbieters oder einer Suchmaschine: Pfad `/search`, `/suche`, `/s` oder `/results`, Parameter `q`, `k`, `search`,
 * `query` oder `search_query`, `s` nur auf der Startseite (WordPress, AniVerse `/?s=`; bei ADN ist `?s=2` die Staffel). Dieselben
 * Merkmale wie `11-3-3`, um die übrigen Anbieter ergänzt.
 */
export function istSuchadresse(url: string | undefined): boolean {
  if (!url) return false
  try {
    const u = new URL(url)
    if (/\/(search|suche|results)(\/|$)|^\/s\/?$/i.test(u.pathname)) return true
    if (u.pathname === '/' && u.searchParams.has('s')) return true
    return ['q', 'k', 'search', 'query', 'search_query'].some((p) => u.searchParams.has(p))
  } catch {
    return false
  }
}

/** Disc-Kauflink über die Amazon-Suche: die gezählte Ausnahme (siehe oben). */
export function istDiscSuchausnahme(platform: PlatformId, url: string | undefined): boolean {
  return platform === 'disc' && /^https:\/\/www\.amazon\.de\/s\?k=/.test(url ?? '')
}

const brauchbar = (platform: PlatformId, url: string | undefined): url is string =>
  Boolean(url) && (!istSuchadresse(url) || istDiscSuchausnahme(platform, url))

/** Das Ziel einer Pille; `undefined`, solange keine Titelseite (bzw. bei TV/Kino keine Quelle) bekannt ist. */
export function pillenZiel(e: PillenEingabe): PillenZiel | undefined {
  const adresse = [e.buyUrl, e.url].find((u) => brauchbar(e.platform, u))
  if (adresse) return { url: adresse, art: 'direkt' }
  if (e.platform !== 'tv' && e.platform !== 'kino') return undefined
  const kinoheld = e.platform === 'kino' ? e.sources?.find((q) => KINOHELD.test(q)) : undefined
  const quelle = [e.ersatz, kinoheld, ...(e.sources ?? [])].find((q) => istLink(q) && !istSuchadresse(q))
  return quelle ? { url: quelle, art: 'quelle' } : undefined
}
