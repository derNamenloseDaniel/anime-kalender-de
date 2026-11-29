/**
 * Welche Abweichungen des Wochenprogramms noch gemeldet werden müssen (29.11.2026): Der Lauf läuft stündlich, der Worker
 * entdoppelt nur je Tag, und abgeholte Vorfälle werden gelöscht — dieselbe Abweichung kam darum jede Stunde als neuer
 * Vorfall wieder. Gemeldet wird, was der vorige Lauf (`data/crunchyroll-woche.json`) noch nicht trug.
 */
interface Abweichung {
  titel: string
  seriesId: string | null
  von: number
  bis: number
  datum: string
  grund: string
}

const schluessel = (a: Abweichung): string => JSON.stringify([a.seriesId ?? a.titel, a.von, a.bis, a.datum, a.grund])

/** Die Abweichungen aus `jetzt`, die in `vorher` (dem Stand des vorigen Laufs) nicht standen. */
export function neueAbweichungen(jetzt: Abweichung[], vorher: Abweichung[]): Abweichung[] {
  const bekannt = new Set(vorher.map(schluessel))
  return jetzt.filter((a) => !bekannt.has(schluessel(a)))
}
