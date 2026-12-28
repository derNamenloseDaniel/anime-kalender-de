import { addDays } from './time.ts'
import { gleicheSaison, saisonVon, type SaisonTag } from './saison-tag.ts'
import type { Release, Title } from './types.ts'

/**
 * **Kopfdatei der Saison** (`saison-kopf.json`): die Serien der laufenden Saison mit ihren Releases, damit der Reiter „Jetzt“ ohne den vollen Datensatz zeichnet.
 *
 * Die Saison-Ansicht wartete mit dem ersten Bild auf Kern, Releases und Termine (zusammen rund 475 KB gzip, N-750: LCP 4,6 s statt Budget 2,5 s), obwohl sie
 * nur die Serien der einen Saison (`zeilenDerSaison`) und deren Releases (Anbieter, Termin) liest. Die Kopfdatei trägt genau diese Titel (dieselben Objekte
 * wie in `titles-core.json`) und alle ihre Releases. Alles Weitere (Reiter „Zuletzt“ und „Ausblick“, Panel, Suche) lädt die App danach: Ein Titel außerhalb
 * der Saison steht nur im vollen Datensatz. Gilt nur in der Saison, für die sie gebaut ist, und am Tag des Baus und am Tag danach, sofern die Saison dieselbe bleibt.
 */
export const SAISON_KOPF_DATEI = 'saison-kopf'

export interface SaisonKopf {
  /** Der Tag des Baus (Europe/Berlin). */
  stand: string
  /** Die Saison, deren Serien die Datei trägt. */
  saison: SaisonTag
  titles: Title[]
  releases: Release[]
}

/**
 * Das Fenster, in dem die Kopfdatei gilt (`von` und `bis`, beide eingeschlossen): der Tag des Baus und der Tag danach — der aber nur, wenn die Saison bis dahin dieselbe bleibt
 * (am 1. Januar, April, Juli, Oktober zählt eine andere Saison als „jetzt“, dann fehlen die Serien).
 */
export function saisonKopfFenster(stand: string): { von: string; bis: string } {
  const morgen = addDays(stand, 1)
  return { von: stand, bis: gleicheSaison(saisonVon(stand), saisonVon(morgen)) ? morgen : stand }
}

/** Ob die Kopfdatei für den heutigen Besuch gilt: heute im Fenster und dieselbe Saison wie beim Bau (die Ansicht rechnet die „jetzige“ Saison aus dem Tag). */
export const saisonKopfGiltHeute = (kopf: Pick<SaisonKopf, 'stand' | 'saison'>, heute: string): boolean => {
  const f = saisonKopfFenster(kopf.stand)
  return heute >= f.von && heute <= f.bis && gleicheSaison(kopf.saison, saisonVon(heute))
}
