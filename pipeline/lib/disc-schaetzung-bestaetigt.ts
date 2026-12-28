/**
 * **Nennt die Disc-Monatsübersicht denselben Tag, ist er nicht mehr geschätzt** (28.12.2026: sechs Ausgaben zum 15.01.2027 standen mit „≈“,
 * weil die Shop-Tabelle kein Jahr nannte; „Disc-Neuheiten Januar 2027“ nennt den Tag samt Jahr).
 *
 * Streng: derselbe Tag, alle tragenden Wörter des kürzeren Namens im längeren, Volume und Staffel ohne Widerspruch. Lieber bleibt ein „≈“ stehen.
 */
import type { Release } from '../../shared/types.ts'
import { DISC_UEBERSICHT, teileVertraeglich, titelKern, type DiscZeile } from './disc-uebersicht.ts'
import { quellenName } from './meldungen.ts'
import { log } from './util.ts'

export interface UebersichtsArtikel {
  articleUrl: string
  discZeilen?: DiscZeile[]
}

function gleicheAusgabe(zeile: string, name: string): boolean {
  const [klein, gross] = [new Set(titelKern(zeile)), new Set(titelKern(name))].sort((a, b) => a.size - b.size) as [Set<string>, Set<string>]
  return klein.size > 0 && [...klein].every((w) => gross.has(w)) && teileVertraeglich(zeile, name)
}

/** Nimmt „geschätzt“ weg, wo eine Übersicht den Tag nennt, und führt sie als Quelle. Gibt die Namen der bestätigten Ausgaben zurück. */
export function discSchaetzungBestaetigen(releases: Release[], artikel: UebersichtsArtikel[], heute: string): string[] {
  const uebersichten = artikel.filter((a) => DISC_UEBERSICHT.test(a.articleUrl) && a.discZeilen?.length)
  const bestaetigt: string[] = []
  releases.forEach((r, i) => {
    if (r.releaseType !== 'disc' || !r.schedule.estimated) return
    const tag = r.schedule.firstEpisodeDate
    const url = uebersichten.find((a) => a.discZeilen!.some((z) => z.datum === tag && gleicheAusgabe(z.titel, r.name)))?.articleUrl
    if (!url) return
    const { estimated: _weg, ...schedule } = r.schedule
    const quellen = r.quellen && !r.quellen.some((q) => q.url === url) ? [...r.quellen, { url, name: quellenName(url), gesehenAm: heute, sagt: tag, stand: 'aktuell' as const }] : r.quellen
    releases[i] = { ...r, schedule, sources: [...new Set([...r.sources, url])], ...(quellen ? { quellen } : {}) }
    bestaetigt.push(r.name)
  })
  if (bestaetigt.length) log(`${bestaetigt.length} geschätzte Disc-Termine laut Monatsübersicht bestätigt: ${bestaetigt.join(', ')}`)
  return bestaetigt
}
