/**
 * Fällige Termine bestätigen (23.12.2026): Führt JustWatch den Titel beim Anbieter des Termins mit deutschem Ton, verliert ein „im Angebot seit“-Termin
 * sein „≈“ (`estimated`) und ein Termin mit „offen“ seine Sprachfrage (`sprache`). Widerlegt wird hier nie: Ein fehlendes Angebot belegt nichts.
 *
 * Nur wo die Angabe den ganzen Titel trägt: Film oder einstaffelige Serie (bei Mehrteilern sagt der Titelknoten nur „irgendwo in der Serie“, `jw-staffeln.ts`),
 * Komplettveröffentlichung oder Film (eine Wochenfolge belegt eine Titelangabe nicht), geprüft am Termintag oder danach. ADN bleibt aussen vor.
 */
import { KEIN_STREAMING_FILM } from '../../shared/logic.ts'
import type { Release } from '../../shared/types.ts'

export interface JwAngebotKurz { anbieter: string; art: string; audio: string[] }
export interface JwBefundKurz { geprueftAm?: string; ohneTreffer?: boolean; jwPfad?: string; angebote?: JwAngebotKurz[]; staffeln?: unknown[] }

const STREAMING = new Set(['FLATRATE', 'ADS', 'FREE'])
/** JustWatchs Anbietername je Plattform ohne Kanal; ein Kanal heisst „<Kanal> Amazon Channel“. */
const DIREKT: Record<string, RegExp> = {
  netflix: /^Netflix( Standard with Ads)?$/,
  disneyplus: /^Disney Plus$/,
  crunchyroll: /^Crunchyroll$/,
  primevideo: /^Amazon Prime Video( with Ads)?$/,
  joyn: /^Joyn( Plus)?$/,
}

function passtAnbieter(r: Release, anbieter: string): boolean {
  if (r.kanal) return anbieter === `${r.kanal} Amazon Channel`
  return DIREKT[r.platform]?.test(anbieter) ?? false
}

/** Belegt JustWatch für diesen Release den ganzen Titel beim Anbieter mit deutschem Ton? */
export function jwBelegtTitel(r: Release, befund: JwBefundKurz | undefined): boolean {
  const start = r.schedule.firstEpisodeDate
  if (!befund || befund.ohneTreffer || !befund.jwPfad || !start || (befund.geprueftAm ?? '') < start) return false
  if (r.releaseType !== 'movie' && !(r.releaseType === 'batch' && befund.staffeln?.length === 1)) return false
  return (befund.angebote ?? []).some((a) => STREAMING.has(a.art) && a.audio.includes('de') && passtAnbieter(r, a.anbieter))
}

const imAngebot = (r: Release): boolean => r.dateMeaning === 'available-from' || (r.releaseType === 'movie' && !KEIN_STREAMING_FILM.has(r.platform))

/** Bestätigt fällige Releases (Starttag bis heute); liefert die Kennungen und hängt JustWatch als Quelle an. */
export function bestaetigeFaellige(releases: Release[], befunde: Record<string, JwBefundKurz>, heute: string): string[] {
  const bestaetigt: string[] = []
  for (const r of releases) {
    const geschaetzt = Boolean(r.schedule.estimated) && imAngebot(r)
    if ((!geschaetzt && r.sprache !== 'offen') || r.platform === 'adn' || r.widerlegt || (r.schedule.firstEpisodeDate ?? '9999') > heute) continue
    const befund = befunde[String(r.titleId)]
    if (!jwBelegtTitel(r, befund)) continue
    const url = `https://www.justwatch.com${befund!.jwPfad}`
    if (geschaetzt) delete r.schedule.estimated
    if (r.sprache === 'offen') delete r.sprache
    r.sources = [...(r.sources ?? []), url]
    r.quellen = [...(r.quellen ?? []), { url, name: 'justwatch.com', gesehenAm: befund!.geprueftAm!, stand: 'aktuell' }]
    bestaetigt.push(r.slug)
  }
  return bestaetigt
}
