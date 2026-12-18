/**
 * **Händler-Weg aus der EAN für Titel, die nur den aniSearch-Artikel als Bezugsweg haben.**
 *
 * Der Kauflink aus der EAN (`disc-ean.ts`) hing bisher nur an Disc-Terminen in `releases.json`. Ein Titel mit belegter
 * deutscher Disc-Ausgabe, aber ohne Termin, zeigte nur den aniSearch-Artikel. Hier bekommt er zusätzlich die Amazon-Produktseite
 * der EAN einer deutschen Ausgabe (Tonspurzeile des Artikels nennt „Deutsch“; ohne Audio-Feld kein Weg), sofern
 * `data/disc-asin.json` ihre ASIN kennt. Eine Suche ist nie ein Weg (Daniel, 17.12.2026); ohne ASIN steht der Titel auf der
 * Restliste (`ohneAsin`, `pipeline/disc-asin-offen.ts`).
 *
 * Kein Abruf und keine Aussage über Lieferbarkeit. Nur Titel ohne Stream und ohne anderen Weg als aniSearch; wer schon einen
 * Händler hat, behält ihn.
 */
import type { Title } from '../../shared/types.ts'
import { eigeneSynchroMarke, erbtTonspur } from './disc-bonus.ts'
import { discEan, discIndexLaden, eanProduktUrl, type DiscIndex } from './disc-ean.ts'
import { log } from './util.ts'

const nurAniSearch = (t: Title): boolean => {
  const w = t.watchLinks ?? []
  return !(t.streams ?? []).length && w.length > 0 && w.every((l) => l.name === 'aniSearch')
}

/**
 * Bauschritt: läuft ganz hinten im Wege-Abschluss. Davor entfernt `bereinigeWege` jede Amazon-Suche als „belegtes Nein“
 * (Adresse ohne Query), und die Händler-Ergänzung aus JustWatch weicht einem vorhandenen Händler.
 */
export function baueEanHaendlerWege(titles: Map<number, Title>): void {
  const { gesetzt, nebenbei, ohneAsin } = ergaenzeEanHaendlerWege(titles.values(), discIndexLaden())
  log(`${gesetzt} Titel bekamen neben dem aniSearch-Artikel die Amazon-Produktseite der EAN, ${ohneAsin.length} nicht (ASIN unbekannt, Restliste: npm run data:disc:asin-offen; ${nebenbei.length} nur als Bonus neben anderem Inhalt ohne eigene Marke: ${nebenbei.join(', ') || '–'})`)
}

/** Artikel einer Ausgabe nennt in der Tonspurzeile „Deutsch“ (ohne Audio-Feld nicht belegt); der Titel erbt sie (`erbtTonspur`) oder trägt selbst eine deutsche Marke (`eigen`). */
function mitDeutsch(index: DiscIndex, url: string | undefined, aid: number | undefined, eigen: boolean): boolean {
  const a = index.artikel[/article\/(\d+)/.exec(url ?? '')?.[1] ?? '']
  if (!a?.audio?.some((z) => /deutsch/i.test(z))) return false
  const i = aid === undefined ? undefined : a.enthalten?.find((x) => x.anisearchId === aid)
  return !i || eigen || erbtTonspur({ enthalten: a.enthalten ?? [] }, i)
}

/** EAN der ersten Ausgabe des Titels mit deutscher Tonspur und eindeutiger EAN (bei mehreren Ausgaben eine deutsche, nicht zwingend die des aniSearch-Wegs). */
function deutscheEan(titleId: number, aid: number | undefined, index: DiscIndex, eigen: boolean): string | undefined {
  for (const a of index.ausgaben[String(titleId)] ?? []) {
    const ean = mitDeutsch(index, a.url, aid, eigen) ? discEan(index, titleId, a.datum) : undefined
    if (ean) return ean
  }
  return undefined
}

/** Hängt den Weg an; `nebenbei` nennt die Titel, die ihn nur als Bonus neben anderem Inhalt bekämen, `ohneAsin` die mit EAN, aber ohne bekannte ASIN. */
export function ergaenzeEanHaendlerWege(
  titles: Iterable<Title>,
  index: DiscIndex,
): { gesetzt: number; nebenbei: number[]; ohneAsin: { id: number; name: string; ean: string }[] } {
  let gesetzt = 0
  const nebenbei: number[] = []
  const ohneAsin: { id: number; name: string; ean: string }[] = []
  for (const title of titles) {
    if (!nurAniSearch(title)) continue
    const ean = deutscheEan(title.id, title.anisearchId, index, eigeneSynchroMarke(title))
    if (!ean) {
      if (title.anisearchId !== undefined && deutscheEan(title.id, undefined, index, false)) nebenbei.push(title.id)
      continue
    }
    const url = eanProduktUrl(index, ean)
    if (!url) {
      ohneAsin.push({ id: title.id, name: title.titleDe ?? title.titleRomaji ?? String(title.id), ean })
      continue
    }
    title.watchLinks = [...(title.watchLinks ?? []), { name: 'Amazon', url, kind: 'buy', zugang: 'kauf' }]
    gesetzt++
  }
  return { gesetzt, nebenbei, ohneAsin }
}
