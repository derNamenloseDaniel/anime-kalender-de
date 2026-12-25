import { todayIso } from '../../shared/time.ts'
import { ladeHandSeiten } from '../lib/anisearch-hand.ts'
import { ladeAnisearchMal } from '../lib/anisearch-verworfen.ts'
import { meldeAnClaude } from '../lib/meldung.ts'
import { log, readJson, warn, writeJson } from '../lib/util.ts'
import type { AnisearchEintrag } from './01-quellen.ts'
import { anisearchSpalte } from './anisearch-spalte.ts'
import { alle as anisearchEintraege } from './anisearch-titel.ts'
import { findeSeitenVerdacht, verdachtText, type Seite, type SeitenVerdacht } from './seiten-verdacht.ts'
import type { WerkTitel } from './werk-doppelt.ts'

/** Die offenen Fälle, vom Bau geschrieben; leer heißt: keine Zuordnung unter Verdacht. */
export const VERDACHT_LISTE = 'data/anisearch-seiten-verdacht.json'

type Liste = { stand?: string; anzahl?: number; faelle?: SeitenVerdacht[] }
const schluesselVon = (v: SeitenVerdacht): string => `${v.titel}:${v.seite}:${v.passt}`

/** Angaben einer Seite aus dem Abruf ihres Titels; gebaut wird die Karte erst, wenn ein Fall sie braucht. */
export function seitenAusAbruf(anisearch: Record<string, AnisearchEintrag>): (seite: number) => Seite | undefined {
  let karte: Map<number, AnisearchEintrag> | undefined
  return (seite) => {
    karte ??= new Map(Object.values(anisearch).filter((e) => e.anisearchId && e.info).map((e) => [e.anisearchId!, e]))
    const e = karte.get(seite)
    if (!e) return undefined
    const s = anisearchSpalte(e)
    return { namen: [], format: s.format, folgen: s.episodes, jahr: s.jpYear }
  }
}

/**
 * Meldet Titel, die vermutlich an der falschen aniSearch-Seite hängen (`seiten-verdacht.ts`): jede Zeile im Protokoll, neue Fälle zusätzlich an den Posteingang, die Liste
 * nur bei Änderung. **Nie ein Abbruch**: Ein Fehler der fremden ID-Brücke darf nicht den ganzen Tagesfund anhalten (PR 7985, 8107).
 */
export function meldeSeitenVerdacht(titel: WerkTitel[], anisearch: Record<string, AnisearchEintrag>): SeitenVerdacht[] {
  const faelle = findeSeitenVerdacht(titel, { eintraege: anisearchEintraege(), malZuSeite: ladeAnisearchMal(), ausAbruf: seitenAusAbruf(anisearch), hand: ladeHandSeiten() })
  for (const v of faelle) warn(`aniSearch-Zuordnung: ${verdachtText(v)}`)
  const alt = readJson<Liste>(VERDACHT_LISTE, {}).faelle ?? []
  const bekannt = new Set(alt.map(schluesselVon))
  const neu = faelle.filter((v) => !bekannt.has(schluesselVon(v)))
  if (neu.length) meldeAnClaude('anisearch-zuordnung', 'warnung', neu.map(verdachtText).join(' · '), VERDACHT_LISTE)
  if (JSON.stringify(alt) !== JSON.stringify(faelle)) writeJson(VERDACHT_LISTE, { stand: todayIso(), anzahl: faelle.length, faelle })
  log(`aniSearch-Zuordnung: ${faelle.length} Titel vermutlich an der falschen Seite, davon ${neu.length} neu (${VERDACHT_LISTE})`)
  return faelle
}
