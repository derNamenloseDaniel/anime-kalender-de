import { fuegeEin, NEWS_REST } from '@shared/news-teil.ts'
import type { StartKopf } from '@shared/start-koepfe.ts'
import { baueDataset, bereiteNewsAuf, loadJson, type Dataset } from './data.ts'
import { gemerkt } from './lade-neuversuch.ts'

/** Der Ausschnitt der News mit allen Meldungen der letzten 14 Tage und dem Kino: die Kopfdatei (`data`) und `news-rest.json` zusammen. */
export function ganzeNews(data: Dataset): Promise<Dataset> {
  const { news = [], newsErst } = data
  if (!newsErst) return Promise.resolve(data)
  return gemerkt('news-rest', () => loadJson<StartKopf>(`${NEWS_REST}.json`).then((r) => ({
    ...baueDataset(r.titles, r.releases, [], data.meta),
    teil: true as const,
    news: bereiteNewsAuf(fuegeEin(news, r.news ?? [], newsErst.plaetze)),
  })))
}
