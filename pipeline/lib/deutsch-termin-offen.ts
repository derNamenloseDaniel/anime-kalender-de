/**
 * **„Deutsch (Termin offen)“ ist eine Zusage, kein deutscher Start** (Anime2You 1086054, 15.12.2026: „Start: 9. Januar 2027 · Sprache: Japanisch (UT),
 * Deutsch (Termin offen)“). Der Leser suchte nur nach dem Wort „Deutsch“; elf Crunchyroll-Titel standen so am OmU-Tag als „alle Folgen“ auf Deutsch.
 *
 * Eine Stelle für die Frage, drei Verwender: die Leser der Sammelartikel, der Bau (gespeicherte Lesungen, die den Zusatz noch nicht kannten) und die
 * Gegenprobe über alle Termine (`termineTrotzOffen`). Die Ankündigung selbst führt `data/synchro-ankuendigungen.yaml` bzw. `data/ankuendigungen.yaml`.
 */
import type { Release } from '../../shared/types.ts'
import type { Aussage } from './aussagen.ts'
import type { Vorschlag } from './meldungen.ts'
import { log, readJson } from './util.ts'

/** Was hinter „Deutsch“ oder „Synchro“ sagt, dass der Tag fehlt. */
const OFFEN = String.raw`(?:Termin\s+(?:noch\s+)?(?:offen|unbekannt)|ohne\s+Termin|noch\s+offen|folgt|TBA|(?:erst\s+)?(?:später|zu\s+einem\s+späte\w+\s+Zeitpunkt))(?!\p{L})`
const SYNCHRO = String.raw`(?:Synchro(?:n\w*)?|Dub|Sprachfassung|Vertonung)`
/** „Sprache: Japanisch (UT), Deutsch (Termin offen)“, „Deutsch folgt“. „Deutsch, Japanisch (UT, Termin offen)“ ist es nicht: der Zusatz steht am Original. */
const SPRACHE_OFFEN = new RegExp(String.raw`(?<!\p{L})Deutsch\s*\(?\s*${OFFEN}`, 'iu')
/** „Termin der deutschen Synchronfassung noch offen“ (Anime2You 1086051). */
const TERMIN_DER_SYNCHRO = new RegExp(String.raw`Termin\s+(?:der|für\s+die)\s+deutschen?\s+${SYNCHRO}\s+(?:ist\s+|steht\s+)?(?:noch\s+)?(?:offen|unbekannt|aus)(?!\p{L})`, 'iu')
/** „Synchro später“, „Eine deutsche Synchronisation folgt zu einem späteren Zeitpunkt“, „… startet zu einem späterem Zeitpunkt“. */
const SYNCHRO_OFFEN = new RegExp(String.raw`(?<!\p{L})${SYNCHRO}\s*\(?\s*(?:(?:erscheint|startet|kommt)\s+)?${OFFEN}`, 'iu')

/** „Synchro-Termin: noch offen“ (Anime2You 1037014, Hell Mode): das eigene Feld der Synchro-Listen. */
const FELD_SYNCHRO_TERMIN = /(?<!\p{L})Synchro-Termin:?\s*(?:noch\s+)?(?:offen|unbekannt)(?!\p{L})/iu
/** „Eine deutsche Synchronfassung wurde ebenfalls angekündigt, hat allerdings noch keinen Termin“ (1089273, 1089055, 1064175): im selben Satz, so weit er reicht. */
const NOCH_KEIN_TERMIN = new RegExp(String.raw`(?<!\p{L})(?!Synchronsprech)${SYNCHRO}(?!\p{L})[^.]*(?<!\p{L})noch\s+kein(?:en)?\s+(?:\p{L}+)?termin(?!\p{L})`, 'iu')
/** „Hinweis: Deutsche Synchronisation angekündigt“ (1059679) als ganze Zeile; „… für Frühjahr 2027 mit deutscher Synchronisation angekündigt“ nennt eine Zeit und zählt nicht. */
const NUR_ANGEKUENDIGT = new RegExp(String.raw`^\s*(?:Hinweis:\s*)?(?:Eine\s+)?deutsche\s+${SYNCHRO}\s+(?:(?:ist|wurde|ebenfalls|bereits)\s+)*angekündigt\.?\s*$`, 'iu')
const MUSTER = [SPRACHE_OFFEN, TERMIN_DER_SYNCHRO, SYNCHRO_OFFEN, FELD_SYNCHRO_TERMIN, NOCH_KEIN_TERMIN, NUR_ANGEKUENDIGT]

/** Sagt ein Feld, ein Hinweis oder ein ganzes Zitat, dass der Tag der deutschen Fassung offen ist? Je Zeile, damit kein Satzteil über den Umbruch greift. */
export const deutschTerminOffen = (text: string): boolean =>
  text.split('\n').some((z) => MUSTER.some((m) => m.test(z)))

/** Ein Satz aus `data/proposals/aussagen.json`, soweit er hier gebraucht wird. */
export interface OffeneLesung {
  ergebnis?: Pick<Aussage, 'titel' | 'zusatz' | 'zitat' | 'quelle'> & { zuordnung?: { anilistId?: number } }
}
type LiesJson = typeof readJson

const artikelNr = (url: string): string => /\/news\/\d+/.exec(url)?.[0] ?? url
const name = (titel: string, zusatz?: string): string => `»${titel}«${zusatz ? ` – ${zusatz}` : ''}`
/** Nur Buchstaben und Ziffern: Die beiden Leser schreiben dieselbe Zeile verschieden („Staffel 2“ mit geschütztem Leerzeichen, 1086054). */
const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')
/** Der Name der Zeile, aus der ein automatischer Termin entstand (`herkunft`: Automatisch übernommen aus „…".). */
const herkunftsName = (r: Release): string => glatt(/„.+"/.exec(r.herkunft ?? '')?.[0] ?? '')

/** Je Artikel die Titel, deren deutscher Termin dort offen ist: nach Name (`glatt`) und nach Kennung. */
function offeneTitel(lesungen: OffeneLesung[]): Map<string, Set<string | number>> {
  const raus = new Map<string, Set<string | number>>()
  for (const { ergebnis: e } of lesungen) {
    if (!e?.zitat || !deutschTerminOffen(e.zitat)) continue
    const nr = artikelNr(e.quelle.url)
    const titel = raus.get(nr) ?? new Set()
    titel.add(glatt(name(e.titel, e.zusatz)))
    if (e.zuordnung?.anilistId !== undefined) titel.add(e.zuordnung.anilistId)
    raus.set(nr, titel)
  }
  return raus
}

const lesungen = (lies: LiesJson): OffeneLesung[] => lies<{ aussagen?: OffeneLesung[] }>('data/proposals/aussagen.json', {}).aussagen ?? []

/** Trägt `terminOffen` an gespeicherten Sammelzeilen nach, die vor dieser Regel gelesen wurden: der Wortlaut steht im Zitat derselben Meldung. */
function mitOffenenTerminen(proposals: Vorschlag[], offen: Map<string, Set<string | number>>): Vorschlag[] {
  return proposals.map((p) => {
    const titel = offen.get(artikelNr(p.articleUrl))
    if (!titel || !p.sammel?.length) return p
    return { ...p, sammel: p.sammel.map((e) => (e.deutsch && titel.has(glatt(name(e.titel, e.zusatz))) ? { ...e, terminOffen: true } : e)) }
  })
}

/** Die Anime2You-Meldungen für den Bau, mit nachgetragenem `terminOffen`; jede Zeile ohne deutschen Tag steht im Protokoll. */
export function meldungenFuerBau(lies: LiesJson = readJson): Vorschlag[] {
  const proposals = mitOffenenTerminen(lies<{ proposals?: Vorschlag[] }>('data/proposals/anime2you.json', {}).proposals ?? [], offeneTitel(lesungen(lies)))
  const zeilen = proposals.flatMap((p) => (p.sammel ?? []).filter((e) => e.deutsch && e.terminOffen).map((e) => name(e.titel, e.zusatz)))
  log(`${zeilen.length} Sammelzeilen nennen den deutschen Termin offen — kein deutscher Termin daraus${zeilen.length ? `: ${zeilen.join(' | ')}` : ''}`)
  return proposals
}

/**
 * **Gegenprobe im Bau: kein deutscher Termin, dessen Quellen den deutschen Termin alle offen nennen.** Eine Quelle, die nichts dazu sagt, lässt den
 * Termin stehen; `sprache` (OmU oder offen) behauptet kein Deutsch.
 */
export function termineTrotzOffen(releases: Release[], lies: LiesJson): string[] {
  const offen = offeneTitel(lesungen(lies))
  return releases
    .filter((r) => !r.sprache && r.sources.length > 0 && r.sources.every((url) => {
      const titel = offen.get(artikelNr(url))
      return titel !== undefined && (titel.has(r.titleId) || titel.has(herkunftsName(r)))
    }))
    .map((r) => `"${r.slug}": deutscher Termin ${r.schedule.firstEpisodeDate}, die einzige Quelle nennt den deutschen Termin offen (${r.sources.join(', ')})`)
}
