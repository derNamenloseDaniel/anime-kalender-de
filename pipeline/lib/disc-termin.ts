/**
 * **Welche aniSearch-Ausgabe ein Disc-Termin aus den News meint** (26.09.2026).
 *
 * Anime2You meldete „Dragon Ball Z: Box 4 erscheint am 20.11.2026" — der Termin stand als nackte
 * Pille „Kaufausgabe" da, ohne Namen und ohne Ziel. In `data/disc-ausgaben.json` steht dieselbe Box
 * längst („Dragon Ball Z – Box 04/10 (Uncut)", als DVD und Blu-ray, mit dem Platzhalter 31.12.2026).
 * Daniel hat die Zuordnung am selben Tag an Amazons Seite bestätigt.
 *
 * Verknüpft wird nur über **dieselbe Nummer** (Box, Volume) — der Name allein ist kein Beleg — und
 * nur mit Ausgaben, die nicht lange vor dem Termin erschienen sind: Dragon Ball Z hat eine zweite
 * „Box 04/10" als DVD von 2011, und die ist eine andere Ware. Treffen mehrere verschiedene Ausgaben,
 * bleibt der Termin unverknüpft.
 */

export interface DiscAusgabe {
  edition: string
  datum: string
  url?: string
  format?: string
  kurz?: string
}

const NUMMER = /\b(box|vol(?:ume)?)[\s._-]*0*(\d{1,2})(?!\d)/i

/** „box", „4" aus „…/dragon-ball-z-box-4-termin/" oder „Box 04/10 (Uncut)". */
export function discNummer(text: string): { art: string; nr: number } | null {
  const m = NUMMER.exec(text)
  if (!m) return null
  return { art: m[1]!.toLowerCase().startsWith('vol') ? 'vol' : 'box', nr: Number(m[2]) }
}

const TAG = 86_400_000

export function ausgabeZumDiscTermin(
  termin: { datum: string; hinweise: string[] },
  ausgaben: DiscAusgabe[],
): { edition: string; url: string } | null {
  const nummer = termin.hinweise.map(discNummer).find(Boolean)
  if (!nummer) return null
  const frueheste = Date.parse(termin.datum) - 400 * TAG
  const treffer = ausgaben.filter((a) => {
    const n = discNummer(a.kurz ?? a.edition)
    return n && n.art === nummer.art && n.nr === nummer.nr && Date.parse(a.datum) >= frueheste
  })
  if (!treffer.length) return null
  const namen = [...new Set(treffer.map((a) => (a.kurz ?? a.edition).trim()))]
  if (namen.length > 1) return null
  const formate = [...new Set(treffer.map((a) => a.format).filter(Boolean))].sort()
  const ziel = treffer.find((a) => a.format === 'Blu-ray' && a.url) ?? treffer.find((a) => a.url)
  if (!ziel?.url) return null
  return { edition: [namen[0], formate.join(' + ')].filter(Boolean).join(' · '), url: ziel.url }
}

/** Was ein Disc-Termin über seine Ausgabe sagt: Artikeladresse(n) und Herkunftstext (`bau/11-1-disc-und-zugang.ts`). */
function discHinweise(r: { sources?: string[]; herkunft?: string }): string[] {
  return [...(r.sources ?? []), r.herkunft ?? '']
}

const ORDINALE = ['erste', 'zweite', 'dritte', 'vierte', 'fünfte', 'sechste', 'siebte', 'achte', 'neunte', 'zehnte']
/** „fünfte Volume“, „vierte »Dragon Ball Z«-Box“: Ordnungszahl, dann (ohne Satzende und Ziffer dazwischen) das Wort Box/Volume. */
const ORDINAL_BOX = new RegExp(`\\b(${ORDINALE.join('|')})[nmrs]?\\b[^.\\d]{0,40}?\\b(box|vol(?:ume)?)\\b`, 'gi')
const NUMMER_ALLE = new RegExp(NUMMER.source, 'gi')
const hinweisWort = (art: string, nr: number): string => `${art === 'vol' ? 'Vol' : 'Box'} ${nr}`

/**
 * **Welche Ausgabe das Zitat eines einzelnen Termins nennt** (N-215): „Box 5“ / „Vol 2“ oder `null`. Nennt das Zitat keine oder mehrere
 * verschiedene Nummern, ist die Ausgabe offen — nie raten. Die Artikeladresse sagt das nicht: ein Artikel kann mehrere Termine tragen.
 */
export function discNummerImZitat(zitat: string): string | null {
  const funde = new Set<string>()
  for (const m of zitat.matchAll(NUMMER_ALLE)) funde.add(hinweisWort(m[1]!.toLowerCase().startsWith('vol') ? 'vol' : 'box', Number(m[2])))
  for (const m of zitat.matchAll(ORDINAL_BOX)) funde.add(hinweisWort(m[2]!.toLowerCase().startsWith('vol') ? 'vol' : 'box', ORDINALE.indexOf(m[1]!.toLowerCase()) + 1))
  return funde.size === 1 ? [...funde][0]! : null
}

/** Wie viele Termine je Artikeladresse stehen (Release zählt einmal je Adresse in `sources`). */
export function termineJeArtikel(releases: { sources?: string[] }[]): Map<string, number> {
  const z = new Map<string, number>()
  for (const r of releases) for (const u of new Set(r.sources ?? [])) z.set(u, (z.get(u) ?? 0) + 1)
  return z
}

/**
 * Hinweise für die Ausgabe **dieses** Termins: das Zitat des Termins (`quellen[].ausgabeHinweis`) zuerst; ohne Nummer im Zitat gilt die Artikeladresse
 * nur, wenn der Artikel genau diesen einen Termin liefert, sonst gibt es keinen Hinweis (N-209: Box 5 und Filmkollektion standen im selben Artikel).
 */
export function discHinweiseFuerTermin(
  r: { sources?: string[]; herkunft?: string; quellen?: { ausgabeHinweis?: string }[] },
  jeArtikel: Map<string, number>,
): string[] {
  const eigener = (r.quellen ?? []).map((q) => q.ausgabeHinweis).find(Boolean)
  if (eigener) return [eigener]
  const termine = Math.max(0, ...(r.sources ?? []).map((u) => jeArtikel.get(u) ?? 0))
  return termine <= 1 ? discHinweise(r) : []
}
