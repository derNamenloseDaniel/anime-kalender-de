/**
 * Fällige Termine bestätigen (23.12.2026, Issue 7911 mit Nachtrag): Eine Meldung von Anime2You allein belegt den Anbieter nicht. Ein „im Angebot seit“-Termin
 * verliert sein „≈“ (`estimated`) und ein Termin mit „offen“ seine Sprachfrage (`sprache`) erst, wenn eine zweite Quelle den Titel beim selben Anbieter,
 * derselben Staffel und mit deutschem Ton nennt: JustWatch oder ein Handbeleg (`dub-confirmed.yaml`), am Starttag oder danach geprüft. Führt JustWatch die
 * Staffel einen Tag nach dem Start nur bei anderen Anbietern, ist der gemeldete Neuzugang widerlegt (`widerlegeDurchZweiteQuelle`).
 *
 * Staffel: Film oder einstaffelige Serie zählt am Titel; bei mehreren Staffeln nur, wenn der Terminname „Staffel N“ nennt und JustWatch genau diese Staffel
 * führt. Eine Wochenfolge belegt eine Titelangabe nicht. ADN bleibt aussen vor.
 *
 * **Bei Prime genügt JustWatch nicht** (DRAMAtical Murder, 23.12.2026): JustWatch nannte für zwei Prime-Kanäle Deutsch, die Seite führte in allen 12 Folgen
 * nur Japanisch. Dort muss zusätzlich eine Messung genau der Seite, die JustWatch nennt, am Starttag oder danach Deutsch zeigen.
 */
import { KEIN_STREAMING_FILM } from '../../shared/logic.ts'
import type { Release } from '../../shared/types.ts'
import { istAmazonKanal } from './amazon-kanal-name.ts'
import { adressKern } from './dub-confirmed.ts'

export interface JwAngebotKurz {
  anbieter: string
  art: string
  audio: string[]
  url?: string
}
export interface JwBefundKurz {
  geprueftAm?: string
  ohneTreffer?: boolean
  jwPfad?: string
  angebote?: JwAngebotKurz[]
  staffeln?: {
    nr: number
    folgen?: number
    angebote?: JwAngebotKurz[]
  }[]
}
export interface HandbelegKurz {
  anilistId: number
  platform: string
  dub?: boolean
  checkedAt?: string
  url?: string
  note?: string
  kanalMessung?: string
  /** Nur ein Artikel sagt es (`DubCheck.nurArtikel`): keine zweite Quelle neben der Meldung. */
  nurArtikel?: true
}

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
  if (r.kanal) return istAmazonKanal(anbieter, r.kanal)
  return DIREKT[r.platform]?.test(anbieter) ?? false
}

/** Alle Anbieternamen, die in den Befunden vorkommen. */
const namenIn = (befunde: Record<string, JwBefundKurz>): Set<string> =>
  new Set(Object.values(befunde).flatMap((b) => [b.angebote, ...(b.staffeln ?? []).map((s) => s.angebote)].flatMap((l) => (l ?? []).map((a) => a.anbieter))))

/**
 * Führt JustWatch den Anbieter dieses Termins überhaupt unter einem Namen, den wir zuordnen können? Sonst sagt sein Fehlen nichts: RTL+, WOW oder ein Kanal
 * mit anderem Namen (JustWatch: „RTL+ Max“) stünden immer als „nicht dabei“ da, und ein richtiger Termin fiele still weg.
 */
const anbieterErkennbar = (r: Release, namen: ReadonlySet<string>): boolean => [...namen].some((n) => passtAnbieter(r, n))

/** Die Angebote genau der Staffel des Termins; `undefined`, wenn JustWatch die Staffel nicht eindeutig trennt. */
export function angeboteDerStaffel(r: Release, befund: JwBefundKurz): JwAngebotKurz[] | undefined {
  const staffeln = befund.staffeln ?? []
  if (r.releaseType === 'movie' || staffeln.length === 1) return befund.angebote
  const nr = /\bStaffel (\d+)\b/.exec(r.name)?.[1]
  return nr ? staffeln.find((s) => s.nr === Number(nr))?.angebote : undefined
}

/** JustWatchs Angebote zu diesem Release beim selben Anbieter mit deutschem Ton. */
const deutscheAngebote = (r: Release, befund: JwBefundKurz): JwAngebotKurz[] =>
  (angeboteDerStaffel(r, befund) ?? []).filter((a) => STREAMING.has(a.art) && a.audio.includes('de') && passtAnbieter(r, a.anbieter))

/** Belegt JustWatch für diesen Release Anbieter, Staffel und deutschen Ton, geprüft am Starttag oder danach? */
export function jwBelegtTitel(r: Release, befund: JwBefundKurz | undefined): boolean {
  const start = r.schedule.firstEpisodeDate
  if (!befund || befund.ohneTreffer || !befund.jwPfad || !start || (befund.geprueftAm ?? '') < start) return false
  if (r.releaseType !== 'movie' && r.releaseType !== 'batch') return false
  return deutscheAngebote(r, befund).length > 0
}

const gtiVon = (text: string | undefined): string | undefined => /amzn1\.dv\.gti\.[a-z0-9-]+/i.exec(text ?? '')?.[0].toLowerCase()

/**
 * Die Messung der Prime-Seite, die JustWatch nennt (gleiche gti in Adresse oder Notiz), am Starttag oder danach; nur wenn die jüngste Deutsch zeigt.
 * Eine Kanal-Messung zählt hier: Sie bestätigt die Meldung und JustWatch, sie steht nicht allein.
 */
function primeSeiteDeutsch(r: Release, befund: JwBefundKurz, belege: readonly HandbelegKurz[]): HandbelegKurz | undefined {
  const start = r.schedule.firstEpisodeDate ?? '9999'
  const seiten = new Set(deutscheAngebote(r, befund).flatMap((a) => gtiVon(a.url) ?? []))
  const [juengste] = belege
    .filter((b) => b.anilistId === r.titleId && b.platform === r.platform && (b.checkedAt ?? '') >= start && seiten.has(gtiVon(b.url) ?? gtiVon(b.note) ?? ''))
    .sort((a, b) => b.checkedAt!.localeCompare(a.checkedAt!))
  if (!juengste || juengste.kanalMessung === 'nein') return undefined
  return juengste.dub === true || juengste.kanalMessung === 'ja' ? juengste : undefined
}

/**
 * Ein Handbeleg am selben Anbieter (ohne Kanal, den er nicht unterscheidet), deutsch, am Starttag oder danach. Ein Artikel zählt nicht. Eine Kanal-Messung zählt nicht (Amazons
 * Sprachangabe ist dort kein Beleg), und nennen Termin und Beleg eine Adresse, muss es dieselbe Seite sein (eine andere Seite kann eine andere Staffel sein).
 */
function handbeleg(r: Release, belege: readonly HandbelegKurz[]): HandbelegKurz | undefined {
  const start = r.schedule.firstEpisodeDate
  if (!start || r.kanal) return undefined
  /* Prime hat je Staffel eine eigene Seite: Ohne Adresse am Termin (sie kommt erst später im Bau) ist kein Beleg zuzuordnen (Demon Slayer). */
  if (r.platform === 'primevideo' && !r.platformUrl) return undefined
  const seite = r.platformUrl ? adressKern(r.platformUrl) : undefined
  return belege.find(
    (b) => b.anilistId === r.titleId && b.platform === r.platform && b.dub === true && !b.nurArtikel && b.kanalMessung === undefined && (b.checkedAt ?? '') >= start && (!seite || !b.url || adressKern(b.url) === seite),
  )
}

const imAngebot = (r: Release): boolean => r.dateMeaning === 'available-from' || (r.releaseType === 'movie' && !KEIN_STREAMING_FILM.has(r.platform))

/** Bestätigt Releases, deren Starttag erreicht ist; liefert die Kennungen und hängt die zweite Quelle an. */
export function bestaetigeFaellige(releases: Release[], befunde: Record<string, JwBefundKurz>, heute: string, belege: readonly HandbelegKurz[] = []): string[] {
  const bestaetigt: string[] = []
  for (const r of releases) {
    const geschaetzt = Boolean(r.schedule.estimated) && imAngebot(r)
    if ((!geschaetzt && r.sprache !== 'offen') || r.platform === 'adn' || r.widerlegt || (r.schedule.firstEpisodeDate ?? '9999') > heute) continue
    const befund = befunde[String(r.titleId)]
    const jwSagtJa = jwBelegtTitel(r, befund)
    const anPrime = r.platform === 'primevideo'
    const jw = jwSagtJa && !anPrime
    const hand = jw ? undefined : (handbeleg(r, belege) ?? (jwSagtJa && anPrime ? primeSeiteDeutsch(r, befund!, belege) : undefined))
    if (!jw && !hand) continue
    if (geschaetzt) delete r.schedule.estimated
    if (r.sprache === 'offen') delete r.sprache
    const url = jw ? `https://www.justwatch.com${befund!.jwPfad}` : hand!.url
    if (url) {
      r.sources = [...(r.sources ?? []), url]
      r.quellen = [...(r.quellen ?? []), { url, name: jw ? 'justwatch.com' : new URL(url).hostname.replace(/^www\./, ''), gesehenAm: (jw ? befund!.geprueftAm : hand!.checkedAt)!, stand: 'aktuell' }]
    }
    bestaetigt.push(r.slug)
  }
  return bestaetigt
}

/** Ein Meldungstermin, den JustWatch bei anderen Anbietern, aber nicht beim gemeldeten führt: widerlegt. Der Starttag muss vorbei sein. */
export function zweiteQuelleWiderspricht(r: Release, befund: JwBefundKurz | undefined): boolean {
  const start = r.schedule.firstEpisodeDate
  if (!befund || befund.ohneTreffer || !befund.jwPfad || !start || (befund.geprueftAm ?? '') <= start) return false
  if (r.releaseType !== 'movie' && r.releaseType !== 'batch') return false
  const angebote = angeboteDerStaffel(r, befund)
  if (!angebote || angebote.some((a) => STREAMING.has(a.art) && passtAnbieter(r, a.anbieter))) return false
  return angebote.some((a) => STREAMING.has(a.art) && a.audio.includes('de'))
}

/**
 * Widerlegt automatisch übernommene Anime2You-Termine, die nach `bestaetigeFaellige` noch geschätzt sind und denen die zweite Quelle widerspricht:
 * kein Kalendertermin. Nur bei Anbietern, die JustWatch erkennbar führt. Still (`gemeldet: false`), denn behauptet war nur „≈“. Liefert die Kennungen.
 */
export function widerlegeDurchZweiteQuelle(releases: Release[], befunde: Record<string, JwBefundKurz>, heute: string): string[] {
  const widerlegt: string[] = []
  const namen = namenIn(befunde)
  for (const r of releases) {
    if (!r.automatisch || r.widerlegt || r.platform === 'adn' || !r.schedule.estimated || !imAngebot(r)) continue
    if (!(r.sources ?? []).some((u) => u.includes('anime2you.de/news/'))) continue
    const befund = befunde[String(r.titleId)]
    if (!anbieterErkennbar(r, namen) || !zweiteQuelleWiderspricht(r, befund)) continue
    const quelle = `https://www.justwatch.com${befund!.jwPfad}`
    r.widerlegt = { am: heute, grund: 'JustWatch führt die Staffel bei anderen Anbietern, nicht beim gemeldeten.', quelle, gemeldet: false }
    widerlegt.push(r.slug)
  }
  return widerlegt
}
