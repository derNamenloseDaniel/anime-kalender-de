import { paketVorab } from '../components/SeitenAnsichtLazy.tsx'
import { REISE_SCHLUESSEL } from '@shared/entdecken-mosaik.ts'
import { erstReicht } from '@shared/news-teil.ts'
import { START_KOEPFE, type KopfAnsicht, type StartKopf } from '@shared/start-koepfe.ts'
import { todayIso } from '@shared/time.ts'
import { baueDataset, bereiteNewsAuf, loadJson, loadMeta, type Dataset } from './data.ts'
import { ecchiZeigen } from './ecchi.ts'
import { lesFavoriten } from './favorites.ts'
import { gemerkt } from './lade-neuversuch.ts'
import { ganzeNews } from './news-ganz.ts'
import type { AppRoute } from './router.ts'
import { speicherLesen } from './speicher.ts'

/** Der Start von „News“ und „Entdecken“ aus ihrer Kopfdatei (`shared/start-koepfe.ts`). */
export interface AnsichtStart {
  view: KopfAnsicht
  data: Dataset
  /** Ohne Belang (die Dateien hängen an keinem Tag); `holeKopf` verlangt das Feld. */
  stand: string
}

type Adresse = Pick<AppRoute, 'view' | 'title'>

/** „Entdecken“ zeigt mit gemerkten Vorschlägen sofort deren Cover, mit eingeschaltetem Ecchi ein anderes Mosaik: beides steht nicht in der Kopfdatei. */
const entdeckenVonVorn = (): boolean => !ecchiZeigen() && speicherLesen(REISE_SCHLUESSEL) === undefined

/** Die Ansicht, die aus ihrer Kopfdatei startet; `undefined`: der bisherige Weg. Hat das Skript im Kopf etwas anderes vorgeladen (`tools/vite-vorladen.ts`), gilt das. */
export function ansichtStartFuer(route: Adresse): KopfAnsicht | undefined {
  const view = route.view
  if (route.title !== undefined || (view !== 'news' && view !== 'entdecken')) return undefined
  const vorgeladen = (window as { __akKopf?: string }).__akKopf
  if (vorgeladen !== undefined && vorgeladen !== view) return undefined
  return view === 'news' || entdeckenVonVorn() ? view : undefined
}

/**
 * Der Kasten der Favoriten steht über der Liste und liest alle Tage; später als am Tag nach dem Bau kann eine andere Kachel groß sein. Beides käme sonst nachträglich
 * dazu und schöbe die Seite. Das Skript im Kopf holt `news-rest.json` dann mit (`tools/vite-vorladen.ts`). Fehlt sie, startet die Seite mit dem Anfang.
 */
export const newsZumStart = (data: Dataset): Dataset | Promise<Dataset> =>
  data.newsErst && (lesFavoriten().size > 0 || !erstReicht(data.newsErst, todayIso())) ? ganzeNews(data).catch(() => data) : data

/** Die Kopfdatei und `meta.json` als kleiner Datensatz; `teil`: Was darüber hinausgeht, wartet auf den vollen. */
export function ladeAnsichtStart(view: KopfAnsicht): Promise<AnsichtStart> {
  return gemerkt(`kopf-${view}`, () => Promise.all([loadJson<StartKopf>(`${START_KOEPFE[view]}.json`), loadMeta()]).then(async ([k, meta]) => ({
    view,
    stand: '',
    data: await newsZumStart({ ...baueDataset(k.titles, k.releases, [], meta), teil: true as const, ...(k.news ? { news: bereiteNewsAuf(k.news), newsErst: k.erst } : {}) }),
  })))
}

/**
 * Was die Kopfdatei der Adresse gibt; ein Panel und jede andere Ansicht verlangen die vollen Dateien. Scheitern die (`fehler`), bleibt „News“ stehen,
 * „Entdecken“ nicht: Ohne sie hätten die Duelle keine Bilder, dort steht dann die Fehleranzeige.
 */
export function ansichtLage(teil: AnsichtStart | undefined, route: Adresse, fehler: boolean): { data?: Dataset; gueltig: boolean } {
  const da = teil !== undefined && route.view === teil.view && !(fehler && teil.view === 'entdecken')
  return { data: da ? teil.data : undefined, gueltig: da && route.title === undefined }
}

/** So lange warten fertige Daten auf das Paket ihrer Ansicht; danach steht die Seite mit dem Ladeplatz da. */
export const PAKET_GEDULD_MS = 300

/** Daten und Paket der Ansicht kommen zusammen an, dann zeichnet sie in einem Zug (`lazyMitRueckfall`). Beides startet sofort. */
export function mitPaket<T>(lade: () => Promise<T>, view: AppRoute['view'], paket: (view: AppRoute['view']) => Promise<void> = paketVorab): () => Promise<T> {
  return async () => {
    const da = paket(view)
    const daten = await lade()
    await Promise.race([da, new Promise((los) => window.setTimeout(los, PAKET_GEDULD_MS))])
    return daten
  }
}

/** „Verpasst?“ mit Favoriten: Die Überschrift steht aus `meta.json`, die Liste braucht den vollen Datensatz sofort. */
export const listeBrauchtVoll = (route: Adresse): boolean => route.view === 'verpasst' && lesFavoriten().size > 0
