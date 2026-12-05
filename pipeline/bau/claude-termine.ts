import { readJson, writeJson, log } from '../lib/util.ts'
import { alsTitel, type CartoonEintrag } from '../lib/cartoons.ts'
import { ohneTote } from '../lib/cartoon-aufnahme.ts'
import { synonymeJeTitel } from '../lib/sammel-titel.ts'
import type { NichtZugeordnet } from '../lib/sammel-unzugeordnet.ts'
import { uebernahmeAus, uebernahmeZeile } from '../lib/anime2you-uebernahme.ts'
import type { Bestand } from '../lib/anime2you-bestand.ts'
import { ergaenzeProtokoll, LESER_DATEI, leserFuerBau, leserScharf, leserZeile, schattenLauf, type LeserEintrag, type LeserLauf, type LeserProtokoll } from '../lib/anime2you-leser.ts'
import { todayIso } from '../../shared/time.ts'
import type { Release, Title } from '../../shared/types.ts'

/**
 * Belastbare Claude-Vorschläge als automatische Termine (`lib/anime2you-uebernahme.ts`), von Phase 08 hinter den Feed-Meldungen aufgerufen: was dort oder
 * von Hand schon steht, gewinnt. Die Verluste (kein Titel, mehrdeutig, Handeintrag gewinnt, Riegel …) gehen mit Grund nach `data/proposals/nicht-zugeordnet.json`.
 *
 * Die Leser-Aussagen (`data/proposals/aussagen.json`, `lib/anime2you-leser.ts`) laufen mit: ohne `ANIME2YOU_LESER_SCHARF` nur als Schattenzeile (`leser`,
 * Phase 08 schreibt sie über `schreibeLeserSchatten`), der Bau bleibt gleich; scharf werden sie wie Claudes Vorschläge übernommen.
 */
export function termineAusClaude(
  titles: Map<number, Title>,
  vorhanden: Release[],
  lies: typeof readJson = readJson,
  scharf: boolean = leserScharf(),
): { releases: Release[]; nichtZugeordnet: NichtZugeordnet[]; leser: LeserLauf } {
  const bestand = lies<Bestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
  const roh = lies<{ aussagen?: LeserEintrag[] }>('data/proposals/aussagen.json', {}).aussagen
  const aussagen = (Array.isArray(roh) ? roh : []).flatMap((e) => (e?.ergebnis?.quelle ? [e.ergebnis] : []))
  const heute = todayIso()
  const leser = schattenLauf(heute, aussagen, bestand.vorschlaege)
  log(leserZeile(leser, scharf))
  const bau = scharf ? leserFuerBau(aussagen, bestand.vorschlaege) : undefined
  if (bau) log(`Leser scharf: ${Object.entries(bau.gezaehlt).map(([k, n]) => `${k} ${n}`).join(', ') || 'nichts'}`)
  const discTage = new Set(Object.entries(lies<Record<string, { datum: string }[]>>('data/disc-ausgaben.json', {})).flatMap(([id, l]) => l.map((a) => `${id}|${a.datum}`)))
  const erg = uebernahmeAus({
    vorschlaege: bau ? [...bestand.vorschlaege.filter((v) => !bau.gesperrt.has(v)), ...bau.neu] : bestand.vorschlaege,
    titel: [...titles.values()],
    cartoons: Object.values(ohneTote(lies<Record<string, CartoonEintrag>>('data/cartoons.json', {}))).map(alsTitel),
    vorhanden,
    heute,
    synonyme: synonymeJeTitel([...titles.keys()], lies),
    discTage,
  })
  log(uebernahmeZeile(erg.gezaehlt))
  if (erg.releases.length) log(`Aus Claude-Vorschlägen übernommen: ${erg.releases.map((r) => `${r.name} (${r.sender ?? r.platform}, ${r.schedule.firstEpisodeDate})`).join(', ')}`)
  const nichtZugeordnet = [
    ...erg.verluste.map(({ v, grund, text }) => ({ titel: v.titel, artikel: v.quelle, tag: v.datum!, anbieter: [v.plattform ?? ''], quelle: v.leser ? 'Leser' : 'Claude-Lesung', grund: `${grund}: ${text}` })),
    ...(bau?.widersprueche ?? []).map(({ leser: l, claude, felder }) => ({
      titel: l.titel,
      artikel: l.quelle,
      tag: l.datum!,
      anbieter: [l.plattform ?? ''],
      quelle: 'Leser gegen Claude',
      grund: `widerspruch: Leser und Claude sagen Verschiedenes (${felder.join(', ')}; Claude ${claude.datum ?? 'ohne Tag'}): kein Termin`,
    })),
  ]
  return { releases: erg.releases, nichtZugeordnet, leser }
}

/** Die Tageszeile des Leser-Schattens in `LESER_DATEI`; ein Fehler beim Schreiben stoppt den Bau nicht (er wird gemeldet), die Datei ist nur Messung. */
export function schreibeLeserSchatten(lauf: LeserLauf, lies: typeof readJson = readJson, schreibe: typeof writeJson = writeJson): LeserProtokoll {
  const p = ergaenzeProtokoll(lies<Partial<LeserProtokoll> | null>(LESER_DATEI, null), lauf)
  schreibe(LESER_DATEI, p, true)
  return p
}
