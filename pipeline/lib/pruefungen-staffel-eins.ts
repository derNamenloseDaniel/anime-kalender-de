/**
 * Staffel 1 auf einer fremden Prime-Seite (aus `fetch-pruefungen.ts` herausgelöst, Ausgabe unverändert).
 */
import type { Pruefung } from './pruefungen-hilfen.ts'
import { staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'

/**
 * **Staffel 1 nach einem Wechsel auf einer Sammelseite gehört nicht dem Auftrag.**
 * (19.09.2026, JoJo): Der Auftrag galt „Stardust Crusaders“ auf der Sammelseite
 * B0CG7S59KL; gemeldet wurde auch Prime-Staffel 1 (Teil 1, Seite B0CH1GVRKK). Der
 * Staffelblock greift erst ab Staffel 2, also landete Teil 1 als Beleg auf Stardust
 * Crusaders. Erkennbar ist der Fall daran, dass die gemeldete Seite eine andere
 * ist als die Auftragsadresse und der Auftragstitel in seiner Reihe nicht Staffel 1
 * ist. Dann bleibt die Meldung liegen — eine Prime-Einzelseite („Staffel 1“ jeder
 * Fortsetzung, etwa Motto To Love-Ru) trägt ihre eigene Adresse und fällt nicht darunter.
 *
 * Gibt die fremde Seite zurück, sonst `null`.
 */
export function staffelEinsFremdeSeite(p: Pick<Pruefung, 'url' | 'seiten_kennung'>, staffelnDerGruppe: ReadonlySet<number>, id: number | undefined, reihe: Reiheneintrag[] | undefined): string | null {
  const kennungDerAdresse = /amazon\.de\/(?:dp|gp\/video\/detail)\/([A-Z0-9]{10,26})/.exec(p.url)?.[1]
  const seite = String(p.seiten_kennung ?? '')
  const nurStaffelEins = staffelnDerGruppe.size === 1 && staffelnDerGruppe.has(1)
  if (!nurStaffelEins || !kennungDerAdresse || !seite || seite === kennungDerAdresse || !reihe) return null
  const nr = staffelNummern(reihe).get(id!)
  return nr != null && nr !== 1 ? seite : null
}
