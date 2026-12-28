import type { StartKopf } from '@shared/start-koepfe.ts'
import type { DataMeta } from '@shared/types.ts'
import { baueDataset, bereiteNewsAuf, type Dataset } from './data.ts'

/** Eine Kopfdatei (`shared/start-koepfe.ts`) als kleiner Datensatz; `teil`: Was darüber hinausgeht, wartet auf den vollen. */
export const kopfDatensatz = (k: StartKopf, meta: DataMeta): Dataset => ({
  ...baueDataset(k.titles, k.releases, [], meta),
  teil: true,
  ...(k.news ? { news: bereiteNewsAuf(k.news), newsErst: k.erst } : {}),
})
