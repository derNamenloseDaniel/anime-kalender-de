import type { Title } from '../../shared/types.ts'
import { anisearchBruecke } from '../lib/anisearch-katalog-ids.ts'
import { ausAnisearchDubs } from '../lib/anisearch-synchro-ids.ts'
import { ladeKatalogEintraege } from '../lib/katalog-eingefroren.ts'
import { log } from '../lib/util.ts'
import { ANISEARCH_ID_BASIS } from './anisearch-titel.ts'
import { legeKatalogTitelAn } from './katalog-titel.ts'
import { deutschLautAnisearch } from './ohne-beleg.ts'

/**
 * **Ein Titel, den aniSearch seit heute als vertont (`d`) oder abgebrochen (`c`) führt, kommt sofort aus dem Katalog in den Bestand** (24.12.2026,
 * Lauf 51505192322, Titel 202282: `-` → `d` am Tag nach dem japanischen Start). `data:fetch` nimmt ihn über dieselbe Liste auf (`ausAnisearchDubs`), läuft
 * aber nur einmal täglich und vor der Dub-Liste: Bis zum nächsten Abruf fehlte sein AniList-Eintrag, er blieb hinter dem Toggle, und DD-06 brach Probebau
 * und Bestandslauf ab. Ausgenommen: Seine aniSearch-Seite steht schon als eigene Zeile im Bestand (`ergaenzeAnisearchTitel`, muss vorher laufen);
 * der Titel zieht dann mit dem nächsten Abruf um, wie bisher. Termin oder Weg entstehen hier nicht; steht der japanische Start noch aus, legt ihn
 * `verschiebeHinterToggle` zurück.
 * @param abgerufen die AniList-Einträge aus dem Abruf-Cache, auch die nicht übernommenen (Erwachsenentitel): Die holt der Katalog nicht zurück
 * @returns die geholten AniList-Kennungen
 */
export function holeVertonteAusKatalog(titles: Map<number, Title>, jpStart: Map<number, string>, jpStartAnzeige: Map<number, string>, abgerufen: { id: number }[]): number[] {
  const fehlen = ausAnisearchDubs(abgerufen).filter((id) => !titles.has(id) && deutschLautAnisearch({ id }))
  /* Der Regelfall: nichts fehlt, dann bleiben Brücke und Katalog ungelesen. */
  if (!fehlen.length) return []
  const seite = anisearchBruecke()
  const katalog = new Map(ladeKatalogEintraege().map((e) => [e.id, e]))
  const geholt: number[] = []
  for (const id of fehlen) {
    const e = katalog.get(id)
    if (!e || titles.has(ANISEARCH_ID_BASIS + Number(seite.get(String(id))))) continue
    legeKatalogTitelAn({ titles, jpStart, jpStartAnzeige }, e, { dubConfidence: 'normal' })
    geholt.push(id)
  }
  if (geholt.length) log(`Vertont laut aniSearch, noch ohne AniList-Abruf: ${geholt.length} Titel aus dem Katalog geholt (${geholt.join(', ')})`)
  return geholt
}
