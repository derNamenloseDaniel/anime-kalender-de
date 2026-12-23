import type { CrSerie } from './crunchyroll-dub.ts'

/** Sagt der deutsche Katalog zu dieser Adresse selbst, dass es die Seite nicht gibt? */
const seiteWeg = (s: CrSerie): boolean => Boolean(s.nichtVerfuegbar) && s.katalog === 'de'

/**
 * **Meldet die jüngste Prüfung einer Serienkennung „Seite nicht gefunden“, gilt das für jede Adresse dieser Kennung** (23.12.2026, Steins;Gate 0).
 *
 * Die Serie `GYW4D15K6` steht unter drei Schreibweisen im Bestand: `/steinsgate-0` meldet seit dem 05.10.2026 „404“, zwei Einträge mit `/de/` halten
 * noch die 24 Folgen vom 21.09.2026, weil ein Fehlersatz keinen guten Eintrag überschreibt (`serieAblegen`). Steins;Gate 0 bekam darüber die tote Seite
 * statt der Folge, die es bei Crunchyroll gibt.
 *
 * Die älteren Einträge werden zum selben Befund. Prüfungen aus dem US-Katalog und Nichtauskünfte (`fehler` ohne `nichtVerfuegbar`) lösen nichts ab,
 * eine jüngere oder gleich alte gute Prüfung bleibt.
 */
export function ohneAbgeloesteAbrufe(serien: readonly CrSerie[]): CrSerie[] {
  const wegAm = new Map<string, CrSerie>()
  for (const s of serien) {
    if (s.seriesId && seiteWeg(s) && s.geprueftAm > (wegAm.get(s.seriesId)?.geprueftAm ?? '')) wegAm.set(s.seriesId, s)
  }
  return serien.map((s) => {
    const weg = s.seriesId ? wegAm.get(s.seriesId) : undefined
    return weg && s.geprueftAm < weg.geprueftAm ? { ...weg, url: s.url } : s
  })
}
