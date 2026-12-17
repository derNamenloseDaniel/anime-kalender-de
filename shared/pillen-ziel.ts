import { PLATFORMS, type PlatformId } from './types.ts'
import { platformSearchUrl, primeVideoSearchUrl, searchableName } from './plattform-suche.ts'
import { istLink } from './quelle.ts'

/**
 * **Wohin eine Anbieter-Pille führt — immer irgendwohin** (Daniel, 17.12.2026, Heidi auf RTL+: „kein Klick möglich … das muss
 * immer funktionieren"). Eine Funktion für Termin-Pillen, Weg-Pillen, Disc- und Kinoangaben; die Oberfläche fragt nur sie.
 *
 * - `direkt`: die echte Adresse (Kauf-, Anbieter- oder Weg-Adresse).
 * - `suche`: keine Adresse bekannt → die Suche des Anbieters mit dem Titel; die Oberfläche kennzeichnet sie (Lupe, Hinweis).
 *   Die Daten behalten ihre Regel (`11-3-3`): Suchadressen stehen nie im Datensatz, nur hier im Rückfall.
 * - `quelle`: Fernsehen und Kino haben keine Suche, die man belegen könnte (Kinoheld sperrt Agenten); dort führt die Pille zur
 *   Quelle des Termins (Programm, Kinoheld-Filmseite, sonst die Meldung), nur eine echte Seite (`istLink`, nie eine API-Adresse).
 */
export type PillenZiel = { url: string; art: 'direkt' | 'suche' | 'quelle'; suche: boolean; /** Name des Anbieters für den Hinweis „Suche bei …“. */ anbieter?: string }

export type PillenEingabe = {
  platform: PlatformId
  /** Titel bzw. Anzeigename, nach dem gesucht wird (bei Prime unverändert, sonst gekürzt: ohne „– Staffel 2“). */
  name?: string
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

/** Das Ziel einer Pille; `undefined` nur, wenn weder Adresse noch Suche noch Quelle möglich sind (Anbieter ohne Suche, z. B. `unbekannt`). */
export function pillenZiel(e: PillenEingabe): PillenZiel | undefined {
  const adresse = e.buyUrl || e.url
  if (adresse) return { url: adresse, art: 'direkt', suche: false }
  if (e.platform === 'tv' || e.platform === 'kino') {
    const kinoheld = e.platform === 'kino' ? e.sources?.find((q) => KINOHELD.test(q)) : undefined
    const quelle = [e.ersatz, kinoheld, ...(e.sources ?? [])].find(istLink)
    return quelle ? { url: quelle, art: 'quelle', suche: false } : undefined
  }
  const name = e.name?.trim()
  if (!name) return undefined
  const url = e.platform === 'primevideo' ? primeVideoSearchUrl(name) : platformSearchUrl(e.platform, searchableName(name) ?? name)
  return url ? { url, art: 'suche', suche: true, anbieter: e.platform === 'disc' ? 'Amazon' : PLATFORMS[e.platform]?.name ?? e.platform } : undefined
}

/** Der Name, nach dem ein Titel gesucht wird: deutsch, sonst englisch, sonst Romaji. */
export function suchNameVon(t: { titleDe?: string; titleEn?: string; titleRomaji?: string } | undefined): string | undefined {
  return t?.titleDe || t?.titleEn || t?.titleRomaji || undefined
}
