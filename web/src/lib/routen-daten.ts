import type { DataMeta } from '@shared/types.ts'
import type { Dataset } from './data.ts'
import type { AppRoute, ViewId } from './router.ts'

/**
 * **Welche Ansicht braucht welche Daten** (19.12.2026, N-668): Der Erstaufruf jeder Adresse außer dem Kalender wartete auf den vollen Datensatz
 * (≈ 475 KB gzip), auch Abo und Quellen, die nur `meta` lesen. `nichts`: die Ansicht liest `data` gar nicht, `meta`: nur `data.meta` (kleine Datei `meta.json`,
 * die der Fuß ohnehin zeigt), `voll`: Titel, Veröffentlichungen oder Termine. Die Tabelle ist je Ansicht vollständig (`Record<ViewId, …>`): eine neue Ansicht
 * kompiliert erst mit ihrer Rolle.
 */
export type DatenBedarf = 'nichts' | 'meta' | 'voll'

const BEDARF: Record<ViewId, DatenBedarf> = {
  woche: 'voll',
  monat: 'voll',
  datenbank: 'voll',
  news: 'voll',
  saison: 'voll',
  verpasst: 'meta' /* die Liste der Favoriten wartet in der Ansicht auf den vollen Datensatz (`data.teil`) */,
  entdecken: 'voll',
  newsletter: 'voll' /* zeigt die Namen übernommener Titel (`uebernommene-namen.ts`) */,
  abo: 'meta',
  quellen: 'meta',
  impressum: 'nichts',
  datenschutz: 'nichts',
}

/** Die Ansichten, die ohne Titel, Veröffentlichungen und Termine zeichnen; das Vorlade-Skript im Kopf holt für sie nur `meta.json` (`tools/vite-vorladen.ts`). */
export const NUR_META = (Object.keys(BEDARF) as ViewId[]).filter((v) => BEDARF[v] !== 'voll')

/** Was die Adresse an Daten braucht; ein geöffneter Titel (Panel, geteilter Link) braucht immer alles. */
export function datenBedarf(route: Pick<AppRoute, 'view' | 'title'>): DatenBedarf {
  return route.title === undefined ? BEDARF[route.view] : 'voll'
}

/** Ob die Ansicht aus `meta.json` allein zeichnen kann (`nichts` oder `meta`). */
export const brauchtNurMeta = (route: Pick<AppRoute, 'view' | 'title'>): boolean => datenBedarf(route) !== 'voll'

/**
 * Der Datensatz einer Ansicht ohne Titel: leere Listen, echte `meta`. So bleibt der Baum der App derselbe, wenn später der volle Datensatz
 * kommt (kein Neuaufbau von Kopf und Suchfeld, kein Fokusverlust), und die Ansicht ändert sich nicht, weil sie nur `meta` liest.
 */
export function metaDataset(meta: DataMeta): Dataset {
  return {
    titles: [],
    titleById: new Map(),
    releases: [],
    releaseBySlug: new Map(),
    events: [],
    eventsByDate: new Map(),
    releasesByTitle: new Map(),
    nurUntertitelByTitle: new Map(),
    meta,
    teil: true,
  }
}
