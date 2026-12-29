import { stripAffiliate } from '../../shared/mappings-anbieter.ts'

/** Ob eine Adresse als tot gilt; jede Runde, die Wege anlegt, nimmt dieses Prädikat statt einer der Quellen allein. */
export type IstTot = (url: string) => boolean

/**
 * Beide Quellen von „tot“: Handbeleg „nicht verfügbar“ und Linkprüfung (404/Regionssperre). Beide nennen die Adresse, wie die Seite sie zeigt; die
 * Runden fragen mit der Adresse von JustWatch samt fremder Partnerkennung, deshalb zählt auch die bereinigte.
 */
export function baueIstTot(toteAdressen: Set<string>, lautPruefungTot: IstTot): IstTot {
  const tot = (url: string): boolean => toteAdressen.has(url) || lautPruefungTot(url)
  return (url) => tot(url) || tot(stripAffiliate(url))
}
