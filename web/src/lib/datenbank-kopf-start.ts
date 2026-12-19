import { EMPTY_FILTERS } from './filters.ts'
import type { AppRoute } from './router.ts'

/** Was die Kopfdatei für ihre Vorgabe voraussetzt (Adresse, Schalter, Ecchi): sonst startet die Datenbank wie früher aus den vollen Dateien. */
export interface VorgabeLage {
  view: AppRoute['view']
  filters: AppRoute['filters']
  sort?: AppRoute['sort']
  grouped: boolean
  zeigeOhneSynchro: boolean
  ecchiZeigen: boolean
}

/**
 * Die Datenbank in der Vorgabe, die `datenbank-kopf.json` trägt (`shared/datenbank-kopf.ts`): Relevanz, kein Filter, keine Suche, Staffeln einzeln,
 * ohne Titel ohne Synchro, Ecchi aus. Ein offenes Panel ändert die Liste nicht. Nur dann darf die erste Seite aus der Kopfdatei stehen.
 */
export function istVorgabe(l: VorgabeLage): boolean {
  return l.view === 'datenbank' && (l.sort === undefined || l.sort === 'relevanz') && !l.grouped && !l.zeigeOhneSynchro && !l.ecchiZeigen
    && JSON.stringify(l.filters) === JSON.stringify(EMPTY_FILTERS)
}
