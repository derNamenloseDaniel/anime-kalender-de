/**
 * **Wodurch ein Weg als deutsch belegt ist** (Daniel, 03.12.2026: der Hinweis am Abzeichen „✓ Deutsch“ soll sagen, wie genau wir es belegt haben).
 *
 * Der Bau setzt `dub: true` an über dreißig Stellen und hält nicht fest, welche es war. Dieser Nachlauf schreibt deshalb nicht die Ursache,
 * sondern die Belege, die für den Weg in den Quelldateien stehen — jeder davon ist für sich eine überprüfbare Aussage:
 *
 * - `hand@JJJJ-MM-TT`   Handbeleg (`data/dub-confirmed.yaml`), mit Prüfdatum; gilt je Adresse, sonst je Anbieter des Titels
 * - `katalog@JJJJ-MM-TT` Crunchyroll-Katalog nennt Deutsch für die Serie (`data/crunchyroll-dub.json`) oder für das eine Video des Titels (`data/crunchyroll-offene.json`), mit Abrufdatum
 * - `adn`               ADN nennt an jeder Folge des Wegs den Sprachcode `vde` (`data/adn-raw`, `beurteileAdnVerweis`); ohne Datum, das Archiv führt keines je Folge
 * - `meldung`           Sprachangabe der Anbieterseite, von einer angemeldeten Sitzung gelesen (`data/prime-zugeordnet.json`, auch Disney+ und Netflix);
 *                       bei Netflix auch die gemessene Staffelliste (`data/anbieter-roh.json`) samt gemessenem Urteil des Titels,
 *                       bei YouTube die Tonangabe der Videoseite („Audio: Deutsch“, `data/youtube-befunde.json`)
 * - `tonspur`           Tonspur laut Streaming-Availability-API (`motnTon`)
 * - `artikel@JJJJ-MM-TT` ein Artikel nennt die deutsche Synchro bei diesem Anbieter, dessen Seite hat niemand gelesen (`nurArtikel` am Handbeleg,
 *                       Zitat am kuratierten Termin), mit Eintragsdatum; schwächer als jede gelesene Angabe und keine Messung (24.12.2026)
 *
 * Wo keiner davon steht, kennzeichnet der Eintrag das Ja als **nicht an dieser Seite geprüft** (kein Beleg, 23.12.2026, DD-30):
 * - `netflix-eigen`     Netflix-Eigenproduktion, deren deutsche Synchro die Erstausgabe nennt (`netflixOriginalMitSynchro`)
 * - `anderswo`          Ja stammt von einer anderen Seite desselben Anbieters (Handbeleg oder Urteil aus Stufe 3); an dieser Adresse steht nichts
 *
 * Nicht erfasst (Kernsatz bleibt): Termin des Anbieters, Messurteile der Linkprüfung. Wege mit `dubAbgeleitet` bekommen nichts:
 * sie zeigen „Deutsch laut Anbieter“, kein „✓ Deutsch“. Reihenfolge = Stärke; die Oberfläche zeigt den ersten Eintrag (`web/.../beleg-text.ts`).
 */
import { adressKern, crunchyrollKern } from '../../shared/adresse-kern.ts'
import type { StreamLink, Title } from '../../shared/types.ts'
import type { DubCheck } from '../lib/dub-confirmed.ts'
import { motnTonSchluessel } from '../lib/belegstaerke.ts'
import { amazonTitelAdresse } from '../lib/amazon-adresse.ts'
import { gruppiereJeKennung } from '../lib/je-kennung.ts'
import { befundJeSeite } from './offene-befunde-spaet.ts'

export interface BelegQuellen {
  /** `titel|adressKern` oder `titel|anbieter` → jüngstes Prüfdatum eines Handbelegs mit Deutsch, der an der Seite nachgesehen ist. */
  hand: ReadonlyMap<string, string>
  /** Wie `hand`, für Handbelege, die nur ein Artikel trägt (`artikelQuelle`). */
  artikel: ReadonlyMap<string, string>
  /** Adresskern und Serienkennung der Crunchyroll-Serien mit Deutsch im Katalog → Abrufdatum. */
  katalog: ReadonlyMap<string, string>
  /** `titel|adressKern` → Prüfdatum: das Video hinter der Adresse ist der ganze Titel und führt Deutsch (`videoQuelle`). */
  video: ReadonlyMap<string, string>
  /** Führt ADN an dieser Adresse jede Folge des Titels mit deutschem Ton? */
  adn: (url: string, titleId: number) => boolean
  /** `titel|anbieter|adressKern` der Anbieterseiten, deren gelesene Sprachangabe Deutsch nennt. */
  meldung: ReadonlySet<string>
  /** Adresskerne der YouTube-Videos, deren Seite Deutsch als Ton nennt (`youtubeAudioQuelle`). */
  youtube: ReadonlySet<string>
  /** Streams, deren Ton nur die Streaming-Availability-API belegt (`motnTonSchluessel`). */
  motnTon: ReadonlySet<string>
  /** Misst die Netflix-Staffelliste an dieser Seite Deutsch, und steht ein gemessenes Urteil des Titels dazu (`netflixMessungQuelle`)? */
  netflixGemessen: (titleId: number, url: string) => boolean
  /** Titel mit einem Netflix-Eigenproduktions-Termin und genannter deutscher Synchro. */
  netflixEigen: ReadonlySet<number>
  /** Woher ein Ja ohne Beleg an dieser Seite stammen kann (`anderswoQuelle`). */
  anderswo: { beiAnbieter: ReadonlySet<string>; anAdresse: ReadonlySet<string> }
}

/** Steht für den Titel bei Netflix ein gemessenes Ja, und nennt die gelesene Staffelliste dieser Seite gemessenen deutschen Ton? */
export function netflixMessungQuelle(
  urteile: Readonly<Record<string, { urteil?: string; art?: string }>>,
  seiten: Readonly<Record<string, { folgen?: Record<string, { ton?: string; b?: string }> }>>,
): BelegQuellen['netflixGemessen'] {
  const gemessen = new Set(Object.entries(urteile).filter(([k, u]) => k.split('|')[1] === 'netflix' && u.urteil === 'deutsch' && u.art === 'gemessen').map(([k]) => Number(k.split('|')[0])))
  return (titleId, url) => {
    const kennung = /netflix\.com\/(?:[a-z-]+\/)?title\/(\d+)/i.exec(url)?.[1]
    return gemessen.has(titleId) && Object.values(seiten[kennung ?? '']?.folgen ?? {}).some((f) => f.ton === 'gemessen' && f.b === 'dub')
  }
}

/** Bei welchem Anbieter eines Titels ein Ja vorliegt (`titel|anbieter`) und zu welchen Adressen schon ein Handbeleg steht (`titel|adressKern`). */
export function anderswoQuelle(checks: readonly DubCheck[], urteilJa: ReadonlySet<string>): BelegQuellen['anderswo'] {
  const ja = checks.filter((c) => c.dub)
  return {
    beiAnbieter: new Set([...urteilJa, ...ja.map((c) => `${c.anilistId}|${c.platform}`)]),
    anAdresse: new Set(checks.filter((c) => c.url).map((c) => `${c.anilistId}|${adressKern(c.url!)}`)),
  }
}

const juenger = (a: string | undefined, b: string): string => (a && a > b ? a : b)

/**
 * Fehlt einem Ja die Grundlage? Eine Kanal-Zeile (`kanalOhneBeleg`) zählt nur, wenn eine Zeile derselben Adresse eine zweite Quelle nennt:
 * `verschmelze` legt beide zusammen, die Marke der jüngeren Zeile löschte sonst den Beleg der älteren (Touken Ranbu Hanamaru, 22.12.2026).
 */
const nurKanalAngabe = (c: DubCheck): boolean => Boolean(c.kanalOhneBeleg) && (!c.zweiteQuelle || c.kanalMessung === 'nein')

/** Die Handbelege mit Deutsch als Nachschlagetabelle, je Schlüssel der jüngste Prüftag. */
function jaBelege(checks: readonly DubCheck[], zaehlt: (c: DubCheck) => boolean): Map<string, string> {
  const ja = new Map<string, string>()
  for (const c of checks) {
    if (c.dub !== true || nurKanalAngabe(c) || !zaehlt(c)) continue
    const schluessel = c.url ? `${c.anilistId}|${adressKern(c.url)}` : `${c.anilistId}|${c.platform}`
    ja.set(schluessel, juenger(ja.get(schluessel), c.checkedAt))
  }
  return ja
}

/** Die Handbelege, zu denen jemand an der Seite nachgesehen hat. */
export const handQuelle = (checks: readonly DubCheck[]): Map<string, string> => jaBelege(checks, (c) => !c.nurArtikel)

/** Die Handbelege, die nur ein Artikel trägt. */
export const artikelQuelle = (checks: readonly DubCheck[]): Map<string, string> => jaBelege(checks, (c) => c.nurArtikel === true)

type KatalogSerie = { url: string; seriesId?: string; geprueftAm?: string; deutschImAngebot?: boolean }

/** Die Rohantwort des deutschen Crunchyroll-Katalogs zu einer Serie (`data/crunchyroll-raw/<Kennung>.de.json.gz`), soweit hier gebraucht. */
export interface CrRohserie {
  holtAm?: string
  seasons?: { items?: { audio_locale?: string; audio_locales?: string[] }[] }
}

/**
 * Der Abruftag, wenn eine Staffel der Rohantwort selbst `de-DE` als Tonspur trägt. Die Auswertung zählt Deutsch über `versions`; eine Fassung,
 * die nur auf Deutsch vorliegt, hat dort `null` und galt als „kein Deutsch“ (Saber Rider: 57 Folgen de-DE, `deutschImAngebot: false`, 22.12.2026).
 */
export function rohStaffelDeutschAm(roh: CrRohserie | undefined): string | undefined {
  const staffeln = roh?.seasons?.items
  if (!Array.isArray(staffeln)) return undefined
  const deutsch = staffeln.some((s) => s.audio_locale === 'de-DE' || s.audio_locales?.includes('de-DE'))
  return deutsch ? roh?.holtAm?.slice(0, 10) : undefined
}

/**
 * Crunchyroll-Serien mit Deutsch im Katalog, unter Adresskern und Serienkennung abrufbar. `rohDeutschAm` wird nur gefragt,
 * wo das jüngste Urteil „nein“ lautet (`rohStaffelDeutschAm`).
 */
export function katalogQuelle(serien: readonly KatalogSerie[], rohDeutschAm: (seriesId: string) => string | undefined = () => undefined): Map<string, string> {
  const katalog = new Map<string, string>()
  /* Eine Serienkennung steht oft unter zwei Adressen mit verschieden frischem Abruf: der jüngste Abruf entscheidet, nie der zuletzt gelesene Eintrag. */
  for (const [kennung, liste] of gruppiereJeKennung(serien, (s) => s.seriesId?.toLowerCase())) {
    const neuester = liste.reduce((a, b) => ((b.geprueftAm ?? '') > (a.geprueftAm ?? '') ? b : a))
    const urteilAm = neuester.deutschImAngebot ? neuester.geprueftAm : undefined
    const tag = neuester.deutschImAngebot === false ? rohDeutschAm(neuester.seriesId!) : urteilAm
    if (!tag) continue
    katalog.set(`serie:${kennung}`, tag)
    for (const s of liste) katalog.set(crunchyrollKern(s.url), tag)
  }
  for (const s of serien.filter((e) => !e.seriesId && e.deutschImAngebot && e.geprueftAm)) katalog.set(crunchyrollKern(s.url), s.geprueftAm!)
  return katalog
}

type OffenesVideo = { herkunft?: string; dub?: boolean; geprueftAm?: string }

/**
 * Crunchyroll-Videos mit Deutsch (`data/crunchyroll-offene.json`, Herkunft `video`) als `titel|adressKern` → Prüfdatum. Nur bei Titeln mit genau
 * einer Folge: Bei einer Serie zeigt die Adresse auf eine einzelne Folge, oft der ersten Staffel (Takagi-san Staffel 2, GEVUZE9V9).
 */
export function videoQuelle(titel: Iterable<Title>, offene: Readonly<Record<string, OffenesVideo>>): Map<string, string> {
  const video = new Map<string, string>()
  const jeSeite = befundJeSeite(offene)
  for (const t of titel) {
    if (t.episodes !== 1) continue
    for (const s of t.streams ?? []) {
      const b = s.platform === 'crunchyroll' ? (offene[s.url] ?? jeSeite.get(crunchyrollKern(s.url))) : undefined
      if (b?.herkunft !== 'video' || !b.dub || !b.geprueftAm) continue
      video.set(`${t.id}|${adressKern(s.url)}`, b.geprueftAm)
    }
  }
  return video
}

export interface SeitenMeldung {
  titleId: number
  plattform: string
  seite?: string | null
  asin?: string | null
  folgen: { unsere: number | null; sprachen: string[] }[]
}

/** Die Urteile der Prime-Phase über eine Meldung (`rohDeutsch`, `baueSeitenUrteil`); der Lader reicht sie herein, damit Häkchen und Belegart dasselbe sagen. */
export interface MeldungsRegeln {
  /** Belegt die Meldung Deutsch? Auf einer Kanal-Seite ohne zweite Quelle nicht: dort nennt Amazon die Sprachen des Kanals. */
  deutsch: (url: string, m: SeitenMeldung) => boolean
  /** Gilt sie der aufgerufenen Adresse? Wurde darunter eine andere Staffel gelesen, nicht. */
  gilt: (m: SeitenMeldung, url: string) => boolean
}

/**
 * Anbieterseiten, an denen eine Meldung Deutsch belegt, als `titel|anbieter|adressKern`: die tatsächlich gelesene Amazon-Seite (`seite`; eine
 * Sammelseite führt je Staffel eine eigene, My Hero Academia 2: B0HC53WXQQ → B0CH986TFL), die erste Folge ihrer Liste (`asin`) und die
 * aufgerufene Adresse, diese nur, wenn die Meldung ihr gilt: Darunter kann eine andere Staffel gelesen sein (26.12.2026).
 */
export function meldungQuelle(meldungen: Readonly<Record<string, SeitenMeldung>>, regeln: MeldungsRegeln): Set<string> {
  const da = new Set<string>()
  for (const [url, m] of Object.entries(meldungen)) {
    if (!regeln.deutsch(url, m)) continue
    const vorsatz = `${m.titleId}|${m.plattform}`
    if (regeln.gilt(m, url)) da.add(`${vorsatz}|${adressKern(url)}`)
    for (const kennung of [m.asin, m.seite]) if (kennung) da.add(`${vorsatz}|${adressKern(amazonTitelAdresse(kennung))}`)
  }
  return da
}

type YoutubeSeite = { audioDeutsch?: boolean; andereFassung?: boolean; kategorie?: string }

/** YouTube-Videos, deren Seite „Audio: Deutsch“ nennt; ein Trailer oder eine fremde Fassung belegt den Weg nicht. */
export function youtubeAudioQuelle(befunde: Readonly<Record<string, YoutubeSeite>>): Set<string> {
  const da = Object.entries(befunde).filter(([, b]) => b.audioDeutsch === true && !b.andereFassung && b.kategorie !== 'Trailers')
  return new Set(da.map(([url]) => adressKern(url)))
}

/** Die Belege eines Wegs in fester Reihenfolge (Stärke); leer, wo keine der Quellen ihn nennt. */
export function belegArtenVon(titleId: number, s: StreamLink, q: BelegQuellen): string[] {
  if (s.dub !== true || s.dubAbgeleitet) return []
  const kerne = [adressKern(s.url), adressKern(s.seite)].filter(Boolean)
  const juengster = (belege: ReadonlyMap<string, string>) => [...kerne.map((k) => belege.get(`${titleId}|${k}`)), belege.get(`${titleId}|${s.platform}`)].filter(Boolean).sort().pop()
  const geprueft = juengster(q.hand)
  /* Hat eine jüngere Messung den Weg über den Handbeleg hinaus gehoben, gilt ihr Tag, nicht der alte Prüftag (8049 E). */
  const handDatum = s.messTag && geprueft && geprueft < s.messTag ? undefined : geprueft
  const artikelDatum = juengster(q.artikel)
  const serie = /\/series\/([a-z0-9]+)/i.exec(s.url)?.[1]?.toLowerCase()
  const crKerne = [crunchyrollKern(s.url), crunchyrollKern(s.seite)].filter(Boolean)
  const katalogDatum = s.platform === 'crunchyroll' ? [s.messTag, ...crKerne.map((k) => q.katalog.get(k)), serie ? q.katalog.get(`serie:${serie}`) : undefined, ...kerne.map((k) => q.video.get(`${titleId}|${k}`))].filter(Boolean).sort().pop() : undefined
  const belege = [
    handDatum ? `hand@${handDatum}` : '',
    katalogDatum ? `katalog@${katalogDatum}` : '',
    s.platform === 'adn' && q.adn(s.url, titleId) ? 'adn' : '',
    kerne.some((k) => q.meldung.has(`${titleId}|${s.platform}|${k}`)) || (s.platform === 'netflix' && q.netflixGemessen(titleId, s.url)) || (s.platform === 'youtube' && kerne.some((k) => q.youtube.has(k))) ? 'meldung' : '',
    q.motnTon.has(motnTonSchluessel(titleId, s.url)) ? 'tonspur' : '',
    artikelDatum ? `artikel@${artikelDatum}` : '',
  ].filter(Boolean)
  return belege.length ? belege : ohneBelegKennzeichen(titleId, s, kerne, q)
}

/** Das Kennzeichen eines Ja, für das an dieser Seite nichts steht; leer, wo auch seine Herkunft nicht erkennbar ist. */
function ohneBelegKennzeichen(titleId: number, s: StreamLink, kerne: readonly string[], q: BelegQuellen): string[] {
  if (s.platform === 'netflix' && q.netflixEigen.has(titleId)) return ['netflix-eigen']
  const hier = kerne.some((k) => q.anderswo.anAdresse.has(`${titleId}|${k}`))
  return !hier && q.anderswo.beiAnbieter.has(`${titleId}|${s.platform}`) ? ['anderswo'] : []
}

/** Ist der Eintrag am Weg (`dubBeleg`) ein Beleg? Die Kennzeichen „an dieser Seite nicht geprüft“ sind keiner; ein Artikel ist einer, aber keine Messung. */
export const istBeleg = (dubBeleg: string | undefined): boolean => Boolean(dubBeleg) && dubBeleg !== 'anderswo' && dubBeleg !== 'netflix-eigen'

/** Schreibt den stärksten Beleg (sonst das Kennzeichen) als `dubBeleg` an jeden Weg, der einen hat (das Panel liest nur diesen); gibt die Zahl der Wege mit **Beleg** zurück. */
export function kennzeichneBelege(titel: Iterable<Title>, q: BelegQuellen): number {
  let n = 0
  for (const t of titel) {
    for (const s of t.streams ?? []) {
      const arten = belegArtenVon(t.id, s, q)
      if (arten.length) {
        s.dubBeleg = arten[0]
        if (istBeleg(arten[0])) n++
      } else delete s.dubBeleg
      delete s.messTag
    }
  }
  return n
}
