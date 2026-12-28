/**
 * **Kauflink einer Disc: nur Produktseiten, nie eine Suche** (Daniel, 17.12.2026: „keine Suchadresse … nirgends“; vorher
 * EAN-Suche > Handlink > Namenssuche, 06.11.2026).
 *
 * Reihenfolge: Handlink eines anderen Händlers bleibt; sonst die ASIN zur eindeutigen EAN der Ausgabe (`data/disc-asin.json`,
 * belegt aus der Produktseite), sonst die ASIN eines Amazon-Handlinks (`/dp/`, `/gp/product/`), beides als
 * `https://www.amazon.de/dp/<ASIN>`. Fehlt beides, hat die Disc keinen Kauflink (Termin und Ausgabe bleiben); die Restliste mit
 * Titel und EAN schreibt `pipeline/disc-asin-offen.ts` für einen lokalen Lauf (amazon.de ist aus der Cloud gesperrt).
 *
 * Die EAN steht in `data/anisearch-artikel.json`; die Ausgabe ordnet `data/disc-ausgaben.json` dem Titel und Tag zu. Gilt nur,
 * wenn die Zuordnung eindeutig ist (eine Ausgabe, ggf. in mehreren Medien).
 */
import { amazonAsin, amazonProduktUrl } from '../../shared/plattform-suche.ts'
import { readJson } from './util.ts'
import type { Artikel } from './anisearch-artikel.ts'
import type { TagStand } from './anisearch-tag-seit.ts'

export interface DiscAusgabeRoh {
  datum: string
  url?: string
  format?: string
  kurz?: string
  /** Voller Name mit Staffel („Tsubasa Chronicle: Staffel 2 - Vol. 1/3“); `kurz` lässt sie weg. */
  edition?: string
}
export interface DiscIndex {
  ausgaben: Record<string, DiscAusgabeRoh[]>
  artikel: Record<string, Pick<Artikel, 'ean' | 'publisher' | 'umfang' | 'audio'> & Partial<Pick<Artikel, 'enthalten'>> & TagStand & { fetchedAt?: string }>
  /** EAN → ASIN der Produktseite (`data/disc-asin.json`, Feld `zuordnung`). */
  asin?: Record<string, string>
}

export const discIndexLaden = (): DiscIndex => ({
  ausgaben: readJson('data/disc-ausgaben.json', {}),
  artikel: readJson('data/anisearch-artikel.json', {}),
  asin: readJson<{ zuordnung?: Record<string, string> }>('data/disc-asin.json', {}).zuordnung ?? {},
})

/** Produktseite zur EAN, wenn `data/disc-asin.json` ihre ASIN kennt. */
export function eanProduktUrl(index: DiscIndex, ean: string | undefined): string | undefined {
  const asin = ean ? index.asin?.[ean] : undefined
  return asin ? amazonProduktUrl(asin) : undefined
}

const istEan = (e: string | undefined): e is string => /^\d{8,14}$/.test(e ?? '')

/** Verlage unabhängig von der Reihenfolge („Crunchyroll , Kazé Deutschland“ = „Kazé Deutschland , Crunchyroll“, Princess Principal). */
const verlage = (publisher: string | undefined): string =>
  (publisher ?? '').split(',').map((v) => v.trim()).sort().join('|')

/** Die EAN der Ausgabe von Titel und Tag — oder nichts, wenn mehrere verschiedene Ausgaben am selben Tag erscheinen. */
export function discEan(index: DiscIndex, titleId: number | undefined, datum: string): string | undefined {
  const treffer = (index.ausgaben[String(titleId)] ?? []).filter((a) => a.datum === datum)
  if (!treffer.length) return undefined
  const mitArtikel = treffer.map((a) => ({ a, art: index.artikel[/article\/(\d+)/.exec(a.url ?? '')?.[1] ?? ''] }))
  const schluessel = new Set(mitArtikel.map(({ a, art }) => `${a.kurz}|${verlage(art?.publisher)}|${art?.umfang}`))
  if (schluessel.size !== 1) return undefined
  const eans = mitArtikel.filter(({ art }) => istEan(art?.ean))
  if (eans.length === 1) return eans[0]!.art!.ean
  const blurays = eans.filter(({ a }) => a.format === 'Blu-ray')
  return blurays.length === 1 ? blurays[0]!.art!.ean : undefined
}

/** Ein Händler-Handlink, der bleibt: nicht Amazon (die EAN-Zuordnung ersetzt nur Amazon-Adressen). */
const fremderHaendler = (url: string | undefined): boolean => !!url && !/^https:\/\/(?:www\.)?amazon\./.test(url)

export function discKaufUrl(
  entry: { buyUrl?: string; ean?: string; releaseType: string },
  titleId: number | undefined,
  datum: string,
  index: DiscIndex,
): string | undefined {
  if (entry.releaseType !== 'disc') return entry.buyUrl
  if (fremderHaendler(entry.buyUrl)) return entry.buyUrl
  const ean = istEan(entry.ean) ? entry.ean : discEan(index, titleId, datum)
  const hand = amazonAsin(entry.buyUrl)
  return eanProduktUrl(index, ean) ?? (hand ? amazonProduktUrl(hand) : undefined)
}

/** Nach einer Terminverschiebung: kennt `data/disc-asin.json` die ASIN der am neuen Tag eindeutigen Ausgabe, ersetzt ihre Produktseite den Amazon-Link; sonst bleibt er. */
export function buyUrlNachVerschiebung(buyUrl: string | undefined, titleId: number | undefined, nach: string, index: DiscIndex): string | undefined {
  if (!buyUrl || fremderHaendler(buyUrl)) return buyUrl
  return eanProduktUrl(index, discEan(index, titleId, nach)) ?? buyUrl
}

/**
 * Automatische Disc-Termine (aus Meldungen, Phase 08) entstehen nach `05-releases` und bekamen nie einen Kaufweg.
 * Derselbe Helfer wie bei Handeinträgen; läuft erst nach der Ausgabe-Verknüpfung in `11-1`, die Termine mit `buyUrl` überspringt.
 * Letzte Stelle für Disc-Kauflinks: eine Amazon-Suche aus einer Quelle fällt hier weg. `geaendert` zählt gesetzte und
 * entfernte Links, `ohneLink` die Disc-Termine, die danach keinen Kauflink haben.
 */
export function kaufwegFuerDiscs(
  releases: { releaseType: string; buyUrl?: string; titleId: number; schedule?: { firstEpisodeDate?: string } }[],
  index: DiscIndex,
): { geaendert: number; ohneLink: number } {
  let geaendert = 0
  let ohneLink = 0
  for (const r of releases) {
    if (r.releaseType !== 'disc') continue
    const url = discKaufUrl(r, r.titleId, r.schedule?.firstEpisodeDate ?? '', index)
    if (!url) ohneLink++
    if (url === r.buyUrl) continue
    if (url) r.buyUrl = url
    else delete r.buyUrl
    geaendert++
  }
  return { geaendert, ohneLink }
}
