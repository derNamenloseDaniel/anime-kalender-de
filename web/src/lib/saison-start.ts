import { saisonKopfGiltHeute } from '@shared/saison-kopf.ts'
import type { Dataset, SaisonStart } from './data.ts'
import type { AppRoute } from './router.ts'

/** Der Reiter der Saison-Ansicht (ohne Angabe „jetzt“). */
export const saisonReiter = (route: AppRoute): string => route.saison ?? 'jetzt'

/** Ob die Adresse den Reiter „Jetzt“ der Saison meint (kein Titel: ein geteilter Link braucht die vollen Daten) und das Skript im Kopf die Kopfdatei der Saison vorgeladen hat (`tools/vite-vorladen.ts`). */
export const saisonStartMoeglich = (route: AppRoute): boolean =>
  route.view === 'saison' && route.title === undefined && saisonReiter(route) === 'jetzt' && (window as { __akSaison?: boolean }).__akSaison !== false

/**
 * Was die Kopfdatei der Saison (`shared/saison-kopf.ts`) der Ansicht gibt: `data` ist ihr Datensatz, solange sie gilt (Tag des Baus und Tag danach, dieselbe Saison) und die Adresse bei der Saison bleibt;
 * `gueltig` heißt, dass sie für die Adresse reicht. Ein Panel, ein anderer Reiter und jede andere Ansicht verlangen die vollen Dateien; die Saison-Ansicht bleibt dabei stehen und zeigt für „Zuletzt“ und
 * „Ausblick“ die Ladeanzeige (`SaisonView`), damit der Reiterwechsel nicht das Gerüst der ganzen Seite zeigt.
 */
export function saisonLage(teil: SaisonStart | undefined, route: AppRoute, heute: string): { data?: Dataset; gueltig: boolean } {
  const ansicht = teil !== undefined && saisonKopfGiltHeute(teil, heute) && route.view === 'saison'
  return { data: ansicht ? teil.data : undefined, gueltig: ansicht && route.title === undefined && saisonReiter(route) === 'jetzt' }
}
