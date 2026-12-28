import { PLATFORMS, type PlatformId } from '@shared/types.ts'
import { anbieterDesShops } from './anbieter-des-wegs.ts'

/** Anzahl der Genres, die der Kalender-Filter ohne Klick auf „alle anzeigen“ vorschlägt. */
export const GENRE_VORSCHAU = 12

/**
 * Alle Einträge, die häufigsten des Zeitraums zuerst, der Rest in Ausgangsreihenfolge.
 * Ein Eintrag ohne Termin im Zeitraum bleibt auffindbar (Suche, „alle anzeigen“).
 */
export function nachZahlGeordnet<T>(alle: readonly T[], zaehlung: ReadonlyMap<T, number>): T[] {
  return alle.slice().sort((a, b) => (zaehlung.get(b) ?? 0) - (zaehlung.get(a) ?? 0))
}

/**
 * **Die Anbieter-Pillen der Datenbank:** erst die mit Terminen (`meta.platforms`), dann jeder Anbieter, den Titel nur als Weg nennen (YouTube, WOW,
 * Pluto TV; bis 28.12.2026 fehlten sie). Steht die Zählung, entfällt eine Pille ohne Treffer, außer sie ist gesetzt. Der Kalender bleibt bei `meta.platforms`.
 */
export function anbieterDerDatenbank(mitTerminen: readonly PlatformId[], gesetzt: readonly PlatformId[], zaehlung?: ReadonlyMap<PlatformId, number>): PlatformId[] {
  const alle = [...new Set([...mitTerminen, ...(Object.keys(PLATFORMS) as PlatformId[]).filter((p) => p !== 'unbekannt')])]
  return zaehlung ? alle.filter((p) => zaehlung.get(p) || gesetzt.includes(p)) : alle
}

/** Die Pillen unter „Bezugsquelle“: ohne die Namen, die schon eine Anbieter-Pille sind („RTL+“, „YouTube“); ein Prime-Kanal bleibt, ein gesetzter Name auch. */
export function bezugsquellenOhneAnbieter(namen: readonly string[], gesetzt: readonly string[]): string[] {
  return namen.filter((n) => {
    const { id, kanal } = anbieterDesShops(n)
    return !(id in PLATFORMS) || kanal !== undefined || gesetzt.includes(n)
  })
}

/**
 * Welche Genres der Filter zeigt: die ersten `GENRE_VORSCHAU` plus gewählte; mit Suche oder
 * aufgeklappt alle. `versteckt` ist die Zahl der Genres hinter dem Knopf.
 */
export function genreAnzeige(geordnet: readonly string[], gewaehlt: readonly string[], alle: boolean, sucht: boolean): { sichtbar: string[]; versteckt: number } {
  if (alle || sucht) return { sichtbar: geordnet.slice(), versteckt: 0 }
  const sichtbar = geordnet.filter((g, i) => i < GENRE_VORSCHAU || gewaehlt.includes(g))
  return { sichtbar, versteckt: geordnet.length - sichtbar.length }
}
