/** Liest den Programmbestand (`data/tv-programm.json`) für den Bau: die Sendungen der Programmseiten und die TV-Guides von Anime2You (N170), die ihre Lücken füllen. */
import type { Title } from '../../shared/types.ts'
import { namenIndex, titelZuordnen, type TvSendung } from '../fetch-tv-programm.ts'
import type { Guides } from '../lib/tv-guide-abruf.ts'
import { guideSendungen } from '../lib/tv-guide-sendungen.ts'
import type { WikiListen } from '../lib/tv-termine.ts'
import { log, readJson, warn } from '../lib/util.ts'

/** Die Sendungen der Programmseiten. Der Schlüssel „tvde_<sender>+<kennung>" trägt die tv.de-Kennung der Sendung — für den Link zum Programm. */
export function programmSendungen(): (TvSendung & { kennung?: string })[] {
  const { sendungen } = readJson<{ sendungen?: Record<string, TvSendung> }>('data/tv-programm.json', {})
  return Object.entries(sendungen ?? {}).map(([k, s]) => ({ ...s, kennung: /^tvde_[^+]+\+(\d+)$/.exec(k)?.[1] }))
}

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
