import { kinoFilmeAus, type KinoFilm } from '@shared/kino-filme.ts'
import { type Dataset } from './data.ts'
import { ohneAusgeblendete } from './ecchi.ts'

export type { KinoFilm }

/** Die Filme des Karussells: `kinoFilmeAus`, ohne unbekannte und ausgeblendete Titel. */
export function kinoFilme(data: Dataset, heute: string): KinoFilm[] {
  return ohneAusgeblendete(kinoFilmeAus(data.releases, heute).filter((f) => data.titleById.has(f.titelId)), data.titleById)
}
