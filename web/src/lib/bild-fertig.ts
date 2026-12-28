/** Was `bildFertig` von einem Bild liest. */
export interface Bild {
  complete: boolean
  dataset?: { kachelBild?: string }
}

/** Der Wert von `data-kachel-bild` an einer Kachel, die noch nicht dran ist (`KachelBildPlan.wartet` in `kachel-bild.ts`). */
export const KACHEL_BILD_WARTET = 'wartet'

/** Geladen oder gescheitert. Ein Bild ohne Quelle meldet der Browser auch als geladen; wartet es nur, ist es nicht fertig. Eigene Datei: Der Start braucht sie, den Plan nicht. */
export const bildFertig = (b: Bild): boolean => b.complete && b.dataset?.kachelBild !== KACHEL_BILD_WARTET
