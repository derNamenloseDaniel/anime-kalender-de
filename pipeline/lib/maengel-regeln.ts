import { laufzeitAusnahme, wertungAusnahme } from './maengel-wertung.ts'
import { PLATFORMS, type PlatformId, type Release, type Title } from '../../shared/types.ts'
import { verlagIstAnbieter } from '../../shared/verlag-anbieter.ts'
import { istSichererTermin } from '../bau/11-7-wege-aus-terminen.ts'
import { ANISEARCH_ID_BASIS } from '../bau/anisearch-titel.ts'
import { fehlendes } from '../bau/luecken-titel.ts'
import { alleFolgenGeliefert } from './alle-folgen-geliefert.ts'
import { zaehleErstausgabeOhneWeg } from './erstausgabe-ohne-weg.ts'
import { folgenzahlAusnahme, type FranchiseTeil } from './folgenzahl-erklaerung.ts'
import { hatEigenenSatz } from './handlung-ohne-satz.ts'
import { herkunftFremderTitel } from './herkunft-fremder-titel.ts'
import { ohneSprachurteil } from './ohne-sprachurteil.ts'
import { sperreZu, type Sperre, type SperrListe } from './maengel-gesperrt.ts'
import { STAFFEL_AUSNAHME, type StaffelBefund } from './maengel-staffel.ts'
import { fremdeBilder, KEINE_LESBARE, type BildLookup, type PlakatWahl } from './bild-sprache.ts'

/**
 * **Regeltabelle des Mängel-Registers** (Entscheidung 16.11.2026, `docs/wissen/maengel.md`). Jede Mangelart ist eine Zeile: Gruppe, Wirkung, wer sie abbaut,
 * eine reine Zählfunktion je Titel und die Ausnahme mit Grund („zu Recht leer“). Eine neue Art ist eine neue Zeile, sonst nichts.
 */
/** Handliste (Kennung → Grund), von Hand gepflegt, nicht von einem Lauf geschrieben. */
export const COVER_BEKANNT_DATEI = 'data/cover-ohne-bekannt.json'
/** Handliste `Kennung → Beleg` (`folgenFilm`): Die Folgenliste führt einen Film als Folge mehr als AniList zählt; als Objekt `{ mehr, beleg }` bündelt sie `mehr` weitere AniList-Einträge. */
export const FOLGEN_FILM_DATEI = 'data/folgenzahl-film-in-liste.json'
/** Handliste `Kennung → Beleg` (`tvFolgeOhneQuelle`): Die Folgentitel der TV-Sichtungen stehen in keiner Folgenliste, die ihrem Titel zugeordnet ist (keine belegte Nummer vergebbar). */
export const TV_FOLGE_OHNE_QUELLE_DATEI = 'data/tv-folge-ohne-quelle.json'

export type FolgenFilmEintrag = string | { mehr: number; beleg: string }

export type Gruppe = 'fehlend' | 'schwach' | 'falsch'
export type Wer = `auto:${string}` | `hand:${string}` | 'daniel'

type Synopse = { satz?: string; satzReihe?: boolean }
type FolgenListe = { f?: [number, string][] }

/** Alles, was eine Regel außer dem Titel selbst braucht; die Eingaben lesen `13-12-maengel.ts` bzw. der Test. */
export interface Kontext {
  heute: string
  /** Kennung → Grund der Handliste (`COVER_BEKANNT_DATEI`): Titel, für die es nachweislich kein Cover gibt. */
  coverBekannt: Record<string, string>
  /** Kennung → Beleg der Handliste (`FOLGEN_FILM_DATEI`): Titel, deren Folgenliste einen Film als Folge mitführt (Text) oder `mehr` weitere AniList-Einträge bündelt (Objekt). */
  folgenFilm: Record<string, FolgenFilmEintrag>
  /** Kennung → Beleg der Handliste (`TV_FOLGE_OHNE_QUELLE_DATEI`): Titel, deren Sender-Folgentitel keine Quelle nummeriert (Ausnahme der Art `tv-sichtung-ohne-folge`). */
  tvFolgeOhneQuelle: Record<string, string>
  /** Kennung → Grund der Einträge `ohneStudio` in `data/studio-von-hand.yaml`: Titel, die belegbar kein Animationsstudio haben. */
  studioOhne: Record<string, string>
  synopse: (id: number) => Synopse | undefined
  folgen: (id: number) => FolgenListe | undefined
  /** Titel mit mindestens einem Termin ab heute. */
  kuenftig: Set<number>
  releases: Map<number, Release[]>
  /** Titel mit einem Disc-Termin (`discTitelIds`): der Disc-Kasten ist ein Weg. */
  discTitel: ReadonlySet<number>
  /** Titel, deren Stream-Adresse bei einem anderen Titel wieder vorkommt (`adresseMehrfach`). */
  adresseMehrfach: Map<number, 'fremd' | 'franchise'>
  /** Titel, deren Staffel-Zuordnung an einer geteilten Netflix-Adresse nicht zur Staffelliste des Anbieters passt (`staffelZuordnung`). */
  staffelZuordnung: Map<number, StaffelBefund>
  /** Titel mit einer TV-Sichtung ohne Folgennummer, über alle Sichtungen gemessen (`titelMitSichtungOhneFolge`). */
  tvOhneFolge: ReadonlySet<number>
  /** Die anderen Titel desselben Franchise (Format, Folgenzahl), ohne den Titel selbst. */
  franchiseTeile: (t: Title) => FranchiseTeil[]
  /** Verneint ein Handbeleg die Plattform für einen Termin ab diesem Tag (`baueNeinGilt`)? */
  neinGilt: (id: number, plattform: string, ab: string) => boolean
  /** Eintrag in `data/tmdb-poster.json` bzw. `data/tmdb-banner.json` (Sprache und Abruftag des gewählten Bildes). */
  plakat: BildLookup<PlakatWahl>
  banner: BildLookup<{ p: string }>
  /** Zeigt das TMDB-Banner des Titels womöglich einen anderen Teil (`serienbildFremd`, `bau/banner-serienbild.ts`)? */
  serienbildFremd: (t: Title) => boolean
  /** Führt AniList den Titel selbst mit leerer Genre-Liste (`anilistOhneGenre`)? */
  quelleOhneGenre: (t: Title) => boolean
  /** AniList-Status des Titels (`anilistStatus`), wo der Titel kein `jpStatus` trägt (Hauptbestand). */
  anilistStatus: (t: Title) => string | undefined
  /** Handliste `QUELLE_GESPERRT_DATEI`: Mängel, deren einzige Quelle gesperrt ist (Status `blockiert`); ohne sie bleibt jeder Treffer offen. */
  quelleGesperrt?: SperrListe
}

export interface Regel {
  art: string
  gruppe: Gruppe
  /** 1 = Randfeld, 2 = Panel/Filter, 3 = Besucher steht vor dem Nichts oder dem Falschen. */
  wirkung: 1 | 2 | 3
  wer: Wer
  zaehle: (t: Title, k: Kontext) => boolean
  /** Gilt auch für Cartoons (`cartoons.json`); alle übrigen Arten kennt nur der Hauptbestand. */
  cartoons?: true
  /** Grund, warum die Lücke zu Recht besteht; sonst `undefined`. */
  ausnahme?: (t: Title, k: Kontext) => string | undefined
}

const SERIE = new Set(['TV', 'ONA', 'OVA', 'TV_SHORT'])
const KEIN_STREAM = new Set(['disc', 'kino', 'tv'])

const hatSynchro = (t: Title): boolean => Boolean(t.streams?.some((s) => s.dub === true) || t.deErstausgabe?.synchro)
const hatEinenWeg = (t: Title): boolean => Boolean(t.streams?.length || t.watchLinks?.length)
const luecke = (kuerzel: string) => (t: Title): boolean => fehlendes(t, undefined, undefined).includes(kuerzel)

/**
 * Läuft noch: eine Gesamtzahl der Folgen gibt es nicht (One Piece, Beyblade X). Ohne `jpEnd` zählt nur Belegtes:
 * ein Wochentakt-Start (Fernsehen/Stream) ohne belegtes Ende, ein Termin ab heute, Jahr dieses Jahres oder gar
 * kein Jahr (den Status liefert im Hauptbestand `k.anilistStatus`, am Titel steht `jpStatus` nur beim Katalog); eine alte abgeschlossene Serie ohne
 * `jpEnd` bleibt offen (Mängelregister, PR 4046). Der Wochentakt-Start überbrückt die Lücke zwischen zwei Folgen.
 */
export function laeuftNoch(t: Title, k: Kontext): boolean {
  /* Eine Staffel aus einem Sammeltitel (`staffelTitel`) ohne Folgenzahl ist die offene, laufende Staffel (Yaml `offen`). */
  if (t.staffelTitel && !t.episodes) return true
  if (t.jpEnd) return t.jpEnd >= k.heute
  const status = t.jpStatus ?? k.anilistStatus(t)
  if (status === 'FINISHED' || status === 'CANCELLED') return false
  if (status === 'RELEASING' || !t.jpYear || t.jpYear >= Number(k.heute.slice(0, 4))) return true
  return k.kuenftig.has(t.id) || (k.releases.get(t.id) ?? []).some((r) => wochentaktOhneEnde(r, k.heute))
}

function wochentaktOhneEnde(r: Release, heute: string): boolean {
  const s = r.schedule
  return r.releaseType === 'weekly' && Boolean(s.firstEpisodeDate) && s.firstEpisodeDate <= heute && !s.lastEpisodeDate
}

function folgentitelFehlen(t: Title, k: Kontext): boolean {
  const n = t.episodes ?? 0
  if (n < 2) return false
  const f = k.folgen(t.id)?.f ?? []
  return f.filter((x) => x[1]).length < n
}

const listenLaenge = (t: Title, k: Kontext): number => k.folgen(t.id)?.f?.length ?? 0

function folgenzahlWiderspruch(t: Title, k: Kontext): boolean {
  const n = t.episodes ?? 0
  if (!n) return false
  const zuViele = (k.releases.get(t.id) ?? []).some((r) => r.releaseType !== 'disc' && (r.schedule?.episodeCount ?? 0) > n)
  return zuViele || listenLaenge(t, k) > n
}

/**
 * Zu Recht länger: Der Titel steht mit Beleg auf der Handliste `FOLGEN_FILM_DATEI`, die Folgenliste ist genau einen Eintrag länger als `episodes`
 * (der Film; Grund `film-in-liste`) oder, bei einem Objekt `{ mehr, beleg }`, genau `mehr` Einträge länger (aniSearch bündelt weitere AniList-Einträge in
 * einem Eintrag; Grund `liste-buendelt`), und kein Termin nennt mehr Folgen als `episodes`. Weicht die Länge ab oder kommt ein Termin dazu, bleibt der Mangel offen.
 */
function filmInListe(t: Title, k: Kontext): string | undefined {
  const n = t.episodes ?? 0
  const eintrag = k.folgenFilm[t.id]
  const terminZuViele = (k.releases.get(t.id) ?? []).some((r) => r.releaseType !== 'disc' && (r.schedule?.episodeCount ?? 0) > n)
  if (!eintrag || terminZuViele) return undefined
  const buendel = typeof eintrag === 'object'
  const mehr = buendel ? eintrag.mehr : 1
  return listenLaenge(t, k) === n + mehr ? (buendel ? 'liste-buendelt' : 'film-in-liste') : undefined
}

/** Streaming-Termine mit Quelle, die begonnen haben, ohne dass der Titel einen Weg zu dieser Plattform führt. */
function begonnenOhneWegAlle(t: Title, k: Kontext): Release[] {
  const plattformen = new Set<string>((t.streams ?? []).map((s) => s.platform))
  return (k.releases.get(t.id) ?? []).filter(
    (r) => !KEIN_STREAM.has(r.platform) && r.releaseType !== 'disc' && (r.sources?.length ?? 0) > 0 && (r.schedule?.firstEpisodeDate ?? '9') <= k.heute && !plattformen.has(r.platform),
  )
}

/** Die sicheren davon (wie `11-7`: belegt, nicht geschätzt): Dort müsste ein Weg stehen. Ein geschätzter Termin baut keinen (`termin-geschaetzt-ohne-weg`). */
const begonnenOhneWeg = (t: Title, k: Kontext): Release[] => begonnenOhneWegAlle(t, k).filter(istSichererTermin)

const erschienenOhneWeg = (t: Title, k: Kontext): boolean => begonnenOhneWeg(t, k).length > 0
/** Handbeleg „kein Deutsch“, aber der Kalendertermin trägt keine Sprachkennzeichnung (`omu`/`offen`): Der Besucher sieht einen Termin ohne Hinweis (103631, 105228, 180829). */
const terminTrotzNein = (t: Title, k: Kontext): boolean =>
  begonnenOhneWeg(t, k).some((r) => !r.sprache && k.neinGilt(t.id, r.platform, r.schedule?.firstEpisodeDate ?? ''))
/**
 * Ein geschätzter Prime-Termin mit Zusatzkanal (`kanal`: „Aniverse“, „Crunchyroll“) ist schon bedient, wenn der Titel einen Weg der Kanal-Plattform hat (N-435, Chrono Crusade 60):
 * Ein zweiter Weg `primevideo` mit derselben Adresse wäre eine doppelte Pille, der Mangel mit Daten nicht lösbar. Andere Plattform, anderer Kanal oder kein Kanal zählen weiter.
 */
const kanalWegVorhanden = (r: Release, t: Title): boolean => r.platform === 'primevideo' && !!r.kanal && (t.streams ?? []).some((s) => s.platform === r.kanal!.toLowerCase())
const geschaetztOhneWeg = (t: Title, k: Kontext): Release[] => begonnenOhneWegAlle(t, k).filter((r) => r.schedule?.estimated && !kanalWegVorhanden(r, t) && !aniverseTerminAmTag(r, t, k))
/** Ein belegter Aniverse-Termin (ist er selbst geschätzt, bleibt er als eigener Mangel offen) desselben Titels am selben Tag bedient den geschätzten Prime-Termin mit Kanal „Aniverse“ (N-457); anderer Kanal, anderer Tag oder anderer Titel nicht. */
const aniverseTerminAmTag = (r: Release, t: Title, k: Kontext): boolean =>
  r.platform === 'primevideo' && r.kanal?.toLowerCase() === 'aniverse'
  && (k.releases.get(t.id) ?? []).some((a) => a.platform === 'aniverse' && (a.sources?.length ?? 0) > 0 && a.schedule?.firstEpisodeDate === r.schedule?.firstEpisodeDate)

/** Zu Recht ohne Weg: Für jeden dieser Termine (`termine`) belegt ein Handbeleg „nicht verfügbar“ (nicht älter als der Termin) oder „ohne deutschen Ton“. */
const belegtesNein = (termine: (t: Title, k: Kontext) => Release[]) => (t: Title, k: Kontext): string | undefined =>
  termine(t, k).every((r) => k.neinGilt(t.id, r.platform, r.schedule?.firstEpisodeDate ?? '')) ? 'belegtes-nein' : undefined

function terminFehltLaufend(t: Title, k: Kontext): boolean {
  if (!(t.format === 'TV' || t.format === 'ONA') || !t.streams?.some((s) => s.dub === true)) return false
  /* Japans Ende sagt nichts über die deutschen Folgen: Sind alle geliefert, fehlt kein Termin (189123 vor `jpEnd`, 212888 ohne `jpEnd`, 209872 am Endtag). */
  return (!t.jpEnd || t.jpEnd >= k.heute) && !k.kuenftig.has(t.id) && !alleFolgenGeliefert(t.episodes, k.releases.get(t.id) ?? [], k.heute)
}

/** Nur Sichtungen schreiben nichts fort (`expandEvents`); nur wöchentliche Releases zählen, ein alter Batch (Disney+) erklärt keinen künftigen Termin. */
function nurSichtungen(t: Title, k: Kontext): string | undefined {
  const rs = (k.releases.get(t.id) ?? []).filter((r) => r.releaseType === 'weekly')
  return rs.length > 0 && rs.every((r) => r.tvLetzteSichtung) ? 'nur-sichtung' : undefined
}

/**
 * Zu Recht ohne Weg (17.11.2026): ein belegter Kinostart ab heute ist der Weg (Witch on the Holy Night, 26.01.2027); ohne Erscheinungsdatum und ohne
 * jeden Termin gibt es noch nichts, worauf ein Weg zeigen könnte (Princess Principal: Crown Handler Chapter 5/6).
 */
function keinWegAusnahme(t: Title, k: Kontext): string | undefined {
  const termine = k.releases.get(t.id) ?? []
  if (termine.some((r) => r.platform === 'kino' && (r.sources?.length ?? 0) > 0 && (r.schedule?.firstEpisodeDate ?? '') >= k.heute)) return 'kinostart'
  if (verlagVerneint(t, k)) return 'belegtes-nein'
  return !t.jpYear && !t.jpStart && !t.jpEnd && termine.length === 0 ? 'unveroeffentlicht' : undefined
}

/** Der Verlag der Erstausgabe ist selbst ein Anbieter (Netflix, Crunchyroll, Prime Video) und ein Handbeleg „nicht verfügbar“ nach dem Erstausgabe-Tag verneint ihn dort. */
function verlagVerneint(t: Title, k: Kontext): boolean {
  const { von, publisher } = t.deErstausgabe ?? {}
  if (!von || !publisher) return false
  return (Object.keys(PLATFORMS) as PlatformId[]).some((p) => verlagIstAnbieter(publisher, p) && k.neinGilt(t.id, p, von))
}

/** Zu Recht ohne Banner (22.11.2026): TMDB führt keins (`null`, nicht „nie gesucht“) und kein Teil der Reihe hat eins zum Übernehmen. */
const keinBannerBekannt = (t: Title, k: Kontext): string | undefined =>
  k.banner(t.id) === null && !k.franchiseTeile(t).some((x) => x.hatBanner) ? 'kein-banner-bekannt' : undefined

/** Zu Recht ohne Jahr (23.11.2026): AniList führt Ankündigungen ohne Startdatum (`NOT_YET_RELEASED`, `seasonYear` und `startDate` leer); solange weder ein Stream noch ein Nicht-Disc-Termin existiert, gibt es kein Jahr zu füllen. */
const jahrNochOhneStart = (t: Title, k: Kontext): string | undefined =>
  t.streams?.length || (k.releases.get(t.id) ?? []).some((r) => r.platform !== 'disc') ? undefined : 'noch-ohne-start'

/** Zu Recht ohne Adresse (29.11.2026): Jeder Weg ohne Adresse gehört zu einem belegten Termin, der erst nach heute beginnt (Trinity Blood, Chrono Crusade: Aniverse 10. bis 31.12.). Mit dem Start fällt die Ausnahme, die Adresse kommt dann über `uebernehmeBezugswegAdressen`. */
function adresseErstZumStart(t: Title, k: Kontext): string | undefined {
  const termine = k.releases.get(t.id) ?? []
  const spaeter = (platform: string): boolean => {
    const mit = termine.filter((r) => r.platform === platform && r.releaseType !== 'disc' && (r.sources?.length ?? 0) > 0)
    return mit.length > 0 && mit.every((r) => (r.schedule?.firstEpisodeDate ?? '') > k.heute)
  }
  return (t.streams ?? []).filter((s) => !s.url).every((s) => spaeter(s.platform)) ? 'adresse-erst-zum-start' : undefined
}

/**
 * Zu Recht mit geteilter Adresse (19.12.2026): Jede Stream-Adresse des Titels ist die Startseite des Anbieters (`platformUrl` eines belegten Termins), und dieser Termin beginnt erst nach heute
 * (SSS-Class Revival Hunter, The Guy She Was Interested In: Crunchyroll `/de/`, Start Januar 2027). Die Serienadresse gibt es erst zum Start; mit ihm fällt die Ausnahme, der Mangel steht dann wieder offen.
 */
function adresseMehrfachErstZumStart(t: Title, k: Kontext): string | undefined {
  const termine = k.releases.get(t.id) ?? []
  const streams = (t.streams ?? []).filter((s) => s.url)
  const spaeter = (s: { platform: string; url?: string }): boolean =>
    termine.some((r) => r.platform === s.platform && r.platformUrl === s.url && r.releaseType !== 'disc' && (r.sources?.length ?? 0) > 0 && (r.schedule?.firstEpisodeDate ?? '') > k.heute)
  return streams.length > 0 && streams.every(spaeter) ? 'adresse-erst-zum-start' : undefined
}

/**
 * Zu Recht schwach (26.12.2026): Die deutsche Fassung ist erst angekündigt. Der Titel hat einen belegten Kino- oder Disc-Termin, und kein Termin mit deutscher
 * Sprache (ohne `sprache` omu/offen) liegt zurück, es gibt also noch nichts zu belegen (Mahoutsukai no Yoru, Housenka). Nach dem Starttag zählt er wieder.
 */
function synchroErstZumStart(t: Title, k: Kontext): string | undefined {
  if (hatSynchro(t)) return undefined
  const termine = (k.releases.get(t.id) ?? []).filter((r) => !r.sprache)
  const angekuendigt = termine.some((r) => (r.platform === 'disc' || r.platform === 'kino') && (r.sources?.length ?? 0) > 0)
  return angekuendigt && termine.every((r) => (r.schedule?.firstEpisodeDate ?? '') >= k.heute) ? 'synchro-erst-zum-start' : undefined
}

export const REGELN: Regel[] = [
  { art: 'cover', gruppe: 'fehlend', wirkung: 3, wer: 'auto:tmdb-poster', zaehle: luecke('c'), ausnahme: (t, k) => (k.coverBekannt[t.id] ? 'ohne-bekanntes-cover' : undefined) },
  { art: 'banner', gruppe: 'fehlend', wirkung: 1, wer: 'auto:tmdb-banner', zaehle: (t) => !t.bannerImage, ausnahme: keinBannerBekannt },
  { art: 'bild-fremdsprachig', gruppe: 'schwach', wirkung: 2, wer: 'auto:tmdb-poster', zaehle: (t, k) => fremdeBilder(t, k.plakat, k.banner, k.serienbildFremd).length > 0, ausnahme: (t, k) => (fremdeBilder(t, k.plakat, k.banner, k.serienbildFremd).every(Boolean) ? KEINE_LESBARE : undefined) },
  { art: 'titel-de', gruppe: 'fehlend', wirkung: 3, wer: 'hand:synchro-belegen', zaehle: luecke('t'), ausnahme: (t) => (hatEinenWeg(t) || t.deErstausgabe ? undefined : 'ohne-deutsche-fassung') },
  { art: 'handlung-satz', gruppe: 'fehlend', wirkung: 2, wer: 'hand:handlung-satz', cartoons: true, zaehle: (t, k) => !hatEigenenSatz(k.synopse(t.id)) },
  { art: 'folgentitel', gruppe: 'fehlend', wirkung: 2, wer: 'auto:tmdb', zaehle: folgentitelFehlen, ausnahme: (t) => (t.format === 'MOVIE' ? 'film' : undefined) },
  { art: 'folgenzahl', gruppe: 'fehlend', wirkung: 3, wer: 'auto:anilist', zaehle: (t) => SERIE.has(t.format ?? '') && !t.episodes, ausnahme: (t, k) => (laeuftNoch(t, k) ? 'laeuft' : undefined) },
  { art: 'fsk', gruppe: 'fehlend', wirkung: 2, wer: 'auto:justwatch', zaehle: (t) => t.fsk == null },
  { art: 'wertung', gruppe: 'fehlend', wirkung: 1, wer: 'auto:anilist', zaehle: (t) => !t.score, ausnahme: wertungAusnahme },
  { art: 'studio', gruppe: 'fehlend', wirkung: 1, wer: 'hand:studio-von-hand', zaehle: (t) => !t.studios?.length, ausnahme: (t, k) => (k.studioOhne[t.id] ? 'ohne-studio-belegt' : t.id >= ANISEARCH_ID_BASIS ? 'quelle-ohne-studio' : undefined) },
  { art: 'genre', gruppe: 'fehlend', wirkung: 1, wer: 'auto:anilist', zaehle: (t) => !t.genres?.length, ausnahme: (t, k) => (t.id >= ANISEARCH_ID_BASIS || k.quelleOhneGenre(t) ? 'quelle-ohne-genre' : undefined) },
  { art: 'laufzeit', gruppe: 'fehlend', wirkung: 1, wer: 'auto:anisearch', zaehle: (t) => !t.runtimeMin, ausnahme: laufzeitAusnahme },
  { art: 'jahr', gruppe: 'fehlend', wirkung: 2, wer: 'auto:anilist', zaehle: luecke('j'), ausnahme: jahrNochOhneStart },
  { art: 'sprecher', gruppe: 'fehlend', wirkung: 1, wer: 'auto:anisearch', zaehle: (t) => !t.hasVoices, ausnahme: (t) => (hatSynchro(t) ? undefined : 'ohne-synchro') },
  { art: 'kein-weg', gruppe: 'fehlend', wirkung: 3, wer: 'daniel', zaehle: (t, k) => !hatEinenWeg(t) && !k.discTitel.has(t.id), ausnahme: keinWegAusnahme },
  { art: 'erstausgabe-ohne-weg', gruppe: 'fehlend', wirkung: 3, wer: 'daniel', zaehle: (t, k) => zaehleErstausgabeOhneWeg([t], k.discTitel) === 1, ausnahme: (t, k) => (verlagVerneint(t, k) ? 'belegtes-nein' : undefined) },
  { art: 'termin-fehlt-laufend', gruppe: 'fehlend', wirkung: 3, wer: 'auto:anbieterkalender', zaehle: terminFehltLaufend, ausnahme: nurSichtungen },
  { art: 'sprachurteil-offen', gruppe: 'schwach', wirkung: 2, wer: 'hand:synchro-belegen', zaehle: ohneSprachurteil },
  { art: 'synchro-schwach', gruppe: 'schwach', wirkung: 2, wer: 'hand:synchro-belegen', zaehle: (t) => t.dubConfidence === 'low', ausnahme: synchroErstZumStart },
  { art: 'erschienen-ohne-weg', gruppe: 'falsch', wirkung: 3, wer: 'hand:synchro-belegen', zaehle: erschienenOhneWeg, ausnahme: belegtesNein(begonnenOhneWeg) },
  { art: 'termin-trotz-nein', gruppe: 'falsch', wirkung: 3, wer: 'hand:synchro-belegen', zaehle: terminTrotzNein },
  { art: 'termin-geschaetzt-ohne-weg', gruppe: 'schwach', wirkung: 2, wer: 'hand:synchro-belegen', zaehle: (t, k) => geschaetztOhneWeg(t, k).length > 0, ausnahme: belegtesNein(geschaetztOhneWeg) },
  { art: 'folgenzahl-widerspruch', gruppe: 'falsch', wirkung: 2, wer: 'hand:synchro-belegen', zaehle: folgenzahlWiderspruch, ausnahme: (t, k) => folgenzahlAusnahme(t, k.releases.get(t.id) ?? [], listenLaenge(t, k), k.franchiseTeile(t), (k.folgen(t.id)?.f ?? []).map((x) => x[1] ?? '')) ?? filmInListe(t, k) },
  { art: 'adresse-mehrfach', gruppe: 'falsch', wirkung: 3, wer: 'hand:synchro-belegen', zaehle: (t, k) => k.adresseMehrfach.has(t.id), ausnahme: (t, k) => (k.adresseMehrfach.get(t.id) === 'franchise' ? 'gleiches-franchise' : adresseMehrfachErstZumStart(t, k)) },
  { art: 'staffel-zuordnung', gruppe: 'falsch', wirkung: 2, wer: 'hand:synchro-belegen', zaehle: (t, k) => k.staffelZuordnung.has(t.id), ausnahme: (t, k) => STAFFEL_AUSNAHME[k.staffelZuordnung.get(t.id)!] ?? (laeuftNoch(t, k) ? 'laeuft' : undefined) },
  { art: 'herkunft-fremder-titel', gruppe: 'falsch', wirkung: 3, wer: 'auto:bau', zaehle: (t, k) => herkunftFremderTitel(t, k.releases.get(t.id) ?? []) },
  { art: 'weg-ohne-adresse', gruppe: 'fehlend', wirkung: 3, wer: 'auto:anbieterkalender', zaehle: (t) => Boolean(t.streams?.some((s) => !s.url)), ausnahme: adresseErstZumStart },
  { art: 'tv-sichtung-ohne-folge', gruppe: 'fehlend', wirkung: 2, wer: 'auto:bau', zaehle: (t, k) => k.tvOhneFolge.has(t.id), ausnahme: (t, k) => (k.tvFolgeOhneQuelle[t.id] ? 'folgentitel-in-keiner-quelle' : undefined) },
]

/**
 * Titel mit Stream-Adresse, die auch bei einem anderen Titel steht, unabhängig von `sharedWith` (der Bau-Vermerk gilt der Oberfläche und
 * würde jede gleiche Adresse verdecken). `fremd`: ein Partner gehört zu einem anderen Franchise; `franchise`: alle Partner teilen es.
 * Eine leere Adresse ist keine gleiche (Art `weg-ohne-adresse`).
 */
export function adresseMehrfach(titel: Title[]): Map<number, 'fremd' | 'franchise'> {
  const je = new Map<string, Title[]>()
  for (const t of titel) for (const s of t.streams ?? []) if (s.url) (je.get(s.url) ?? je.set(s.url, []).get(s.url)!).push(t)
  const aus = new Map<number, 'fremd' | 'franchise'>()
  for (const gruppe of [...je.values()].filter((g) => new Set(g.map((t) => t.id)).size > 1)) {
    const fremd = new Set(gruppe.map((t) => t.franchiseId ?? t.id)).size > 1
    for (const t of gruppe) if (fremd || !aus.has(t.id)) aus.set(t.id, fremd ? 'fremd' : 'franchise')
  }
  return aus
}

/** `grund` gesetzt = Ausnahme (zu Recht leer); `blockiert` gesetzt = offen, aber die Quelle ist gesperrt (nie zusammen mit `grund`). */
export interface Treffer { t: number; art: string; wirkung: number; wer: Wer; grund?: string; blockiert?: Sperre }

/** Jeder Titel mit jeder zutreffenden Regel; `grund` gesetzt = Ausnahme (zu Recht leer), sonst offen. Sortiert nach Art (Tabellenreihenfolge), dann Kennung. */
export function zaehleMaengel(titel: Title[], k: Kontext, regeln: Regel[] = REGELN): Treffer[] {
  const aus: Treffer[] = []
  for (const r of regeln) {
    for (const t of titel) {
      if (!r.zaehle(t, k)) continue
      const grund = r.ausnahme?.(t, k)
      const sperre = grund ? undefined : sperreZu(k.quelleGesperrt, r.art, t.id)
      aus.push({ t: t.id, art: r.art, wirkung: r.wirkung, wer: r.wer, ...(grund ? { grund } : {}), ...(sperre ? { blockiert: sperre } : {}) })
    }
  }
  const rang = new Map(regeln.map((r, i) => [r.art, i]))
  return aus.sort((a, b) => rang.get(a.art)! - rang.get(b.art)! || a.t - b.t)
}
