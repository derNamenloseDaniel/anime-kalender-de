/** Der Bauschritt zu den TV-Guides von Anime2You (N170): liest `guides` aus `data/tv-programm.json` und hängt ihre Sendungen an die der Programmseiten. */
import type { Title } from '../../shared/types.ts'
import { namenIndex, titelZuordnen, type TvSendung } from '../fetch-tv-programm.ts'
import type { Guides } from '../lib/tv-guide-abruf.ts'
import { guideSendungen } from '../lib/tv-guide-sendungen.ts'
import type { WikiListen } from '../lib/tv-termine.ts'
import { log, readJson, warn } from '../lib/util.ts'

/** Die zugeordneten Programmsendungen plus die Guide-Sendungen, die ihnen fehlen; Widersprüche und Auslassungen gehen ins Bauprotokoll. */
export function mitGuideSendungen<T extends TvSendung>(programm: T[], titles: Map<number, Title>, wiki: WikiListen): (T | TvSendung)[] {
  const guides = readJson<{ guides?: Guides }>('data/tv-programm.json', {}).guides ?? {}
  if (!Object.keys(guides).length) {
    warn('TV-Guide: kein Guide im Bestand (data/tv-programm.json), ProSieben MAXX und FUN bleiben ohne Programm')
    return programm
  }
  const namen = namenIndex()
  const { sendungen, doppelt, meldungen } = guideSendungen(guides, programm, { titles, wiki, zuordnen: (titel) => titelZuordnen(titel, namen) })
  for (const m of meldungen) warn(m)
  log(`TV-Guide: ${sendungen.length} Sendungen aus ${Object.keys(guides).length} Guides, ${doppelt} weitere führt schon die Programmseite`)
  return [...programm, ...sendungen]
}
