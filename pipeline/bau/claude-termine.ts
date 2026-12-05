import { readJson, log } from '../lib/util.ts'
import { alsTitel, type CartoonEintrag } from '../lib/cartoons.ts'
import { ohneTote } from '../lib/cartoon-aufnahme.ts'
import { synonymeJeTitel } from '../lib/sammel-titel.ts'
import type { NichtZugeordnet } from '../lib/sammel-unzugeordnet.ts'
import { uebernahmeAus, uebernahmeZeile } from '../lib/anime2you-uebernahme.ts'
import type { Bestand } from '../lib/anime2you-bestand.ts'
import { todayIso } from '../../shared/time.ts'
import type { Release, Title } from '../../shared/types.ts'

/**
 * Belastbare Claude-Vorschläge als automatische Termine (`lib/anime2you-uebernahme.ts`), von Phase 08 hinter den Feed-Meldungen aufgerufen: was dort oder
 * von Hand schon steht, gewinnt. Die Verluste (kein Titel, mehrdeutig, Handeintrag gewinnt, Riegel …) gehen mit Grund nach `data/proposals/nicht-zugeordnet.json`.
 */
export function termineAusClaude(titles: Map<number, Title>, vorhanden: Release[], lies: typeof readJson = readJson): { releases: Release[]; nichtZugeordnet: NichtZugeordnet[] } {
  const bestand = lies<Bestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
  const discTage = new Set(Object.entries(lies<Record<string, { datum: string }[]>>('data/disc-ausgaben.json', {})).flatMap(([id, l]) => l.map((a) => `${id}|${a.datum}`)))
  const erg = uebernahmeAus({
    vorschlaege: bestand.vorschlaege,
    titel: [...titles.values()],
    cartoons: Object.values(ohneTote(lies<Record<string, CartoonEintrag>>('data/cartoons.json', {}))).map(alsTitel),
    vorhanden,
    heute: todayIso(),
    synonyme: synonymeJeTitel([...titles.keys()], lies),
    discTage,
  })
  log(uebernahmeZeile(erg.gezaehlt))
  if (erg.releases.length) log(`Aus Claude-Vorschlägen übernommen: ${erg.releases.map((r) => `${r.name} (${r.sender ?? r.platform}, ${r.schedule.firstEpisodeDate})`).join(', ')}`)
  const nichtZugeordnet = erg.verluste.map(({ v, grund, text }) => ({ titel: v.titel, artikel: v.quelle, tag: v.datum!, anbieter: [v.plattform ?? ''], quelle: 'Claude-Lesung', grund: `${grund}: ${text}` }))
  return { releases: erg.releases, nichtZugeordnet }
}
