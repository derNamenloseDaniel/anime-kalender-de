/**
 * **Gemeldet, bestätigt, widerlegt** (23.12.2026, Irregular S2 stand als „Neu bei Aniverse“ im Kalender, Aniverse führt sie nicht).
 *
 * Gilt für Streaming-Termine, die ein Magazin meldet (Disc, TV und Kino haben andere Belege). Der Zustand wird aus `sources`
 * und den Belegen abgeleitet, es gibt kein Handfeld:
 * - `gemeldet`: nur Magazine sagen es.
 * - `bestaetigt`: eine andere Quelle, JustWatch, ein Handbeleg oder ein Beleg am Weg nennt denselben Titel (also dieselbe Staffel) beim selben Anbieter.
 * - `widerlegt`: Ein Handbeleg zeigt den Titel dort nicht, oder der Bau hat den Termin schon widerlegt (`Release.widerlegt`).
 * Bei Prime bestätigt nur die Messung genau der Seite seit dem Starttag, weder JustWatch noch ein Weg (wie `faellig-bestaetigung.ts`);
 * ein Zusatzkanal muss in der Messung genannt sein: „bei Prime“ sagt nichts über Aniverse.
 */
import { ohneToteArtikelseiten, primeKennung } from '../tools/prime-faellig.mjs'
import type { Release, ReleaseEvent, StreamLink, Title } from './types.ts'

export type AnbieterStand = 'gemeldet' | 'bestaetigt' | 'widerlegt'

/** Seiten, die über Anbieter berichten, ohne selbst anzubieten. */
export const MAGAZINE: Record<string, string> = { 'anime2you.de': 'Anime2You', 'anisearch.de': 'aniSearch', 'manime.de': 'Manime' }

/** Nachrichtenseiten unter diesem Pfad sind Artikel wie ein Magazin; der Rest des Hosts (Sendelisten, Episodenführer) nicht. */
const ARTIKEL_PFAD = /^https?:\/\/(?:www\.)?fernsehserien\.de\/news\//

/** Der Name des Magazins hinter einer Quellenadresse; `undefined` für alles andere. */
const magazin = (url: string): string | undefined => MAGAZINE[wirt(url)] ?? (ARTIKEL_PFAD.test(url) ? 'fernsehserien.de' : undefined)

/** Kanalname am Release → `benefitId` der Kaufbox (nur Kanäle, die ein Termin tragen kann). */
const KANAL_KENNUNG: Record<string, string> = { aniverse: 'aniversede', crunchyroll: 'crunchyrollde', adn: 'animedigitalde' }

const OHNE_ANBIETER = new Set(['disc', 'tv', 'kino'])

/** Was der Zustand von einem Handbeleg liest (`DubCheck` ist eine Obermenge davon). */
export interface StandBeleg {
  anilistId: number
  platform: string
  url?: string
  dub?: boolean
  available?: boolean
  checkedAt?: string
  note?: string
  /** Das Ja zitiert nur einen Artikel (`DubCheck.nurArtikel`): Er bestätigt keine Meldung eines Magazins, er ist selbst eine. */
  nurArtikel?: true
}

/** Ein eigenes Ja zu Deutsch: an Wegen nie das abgeleitete, an beiden nie die Aussage eines Artikels. */
const eigenesJa = (x: { dub?: boolean; dubAbgeleitet?: unknown; nurArtikel?: true; dubBeleg?: string }): boolean =>
  x.dub === true && !x.dubAbgeleitet && !x.nurArtikel && !x.dubBeleg?.startsWith('artikel@')

const wirt = (url: string): string => /^https?:\/\/(?:www\.)?([^/]+)/.exec(url)?.[1] ?? ''

/** Die Magazine hinter den Quellen eines Releases; leer, wenn keines dabei ist. */
export function magazineVon(sources: readonly string[] = []): string[] {
  return [...new Set(sources.flatMap((u) => magazin(u) ?? []))]
}

/** Zählt dieses Release für den Zustand? Nur Streaming mit mindestens einem Magazin als Quelle. */
export const mitZustand = (r: Pick<Release, 'platform' | 'sources'>): boolean => !OHNE_ANBIETER.has(r.platform) && magazineVon(r.sources).length > 0

/**
 * Eine Seitenkennung hinter „Amazon-Seite“, „Seitenadresse:“ oder „gti=“: ASIN (B0 und acht Zeichen), lange Kennung (26) oder vollständige gti.
 * Bis 27.12.2026 verlangte der Ausdruck elf Zeichen; eine ASIN hat zehn, die gelesene Seite zählte nie. „Amazon-Seite selbst“ ist keine Kennung.
 */
const NOTIZ_SEITE = /(?:Amazon-Seite|Seitenadresse:|gti=) ?(B0[A-Z0-9]{8}|[A-Z0-9]{26}|amzn1[.]dv[.]gti[.][0-9a-f-]{36})(?![A-Za-z0-9])/g

/** Die Seiten, die eine Meldung der Erweiterung nennt: Adresse, gelesene Seite, geöffnete Seite und gti. */
export function seitenDesBelegs(b: Pick<StandBeleg, 'url' | 'note'>): string[] {
  const notiz = [...(b.note ?? '').matchAll(NOTIZ_SEITE)].map((m) => m[1]!)
  return [...(b.url ? [primeKennung(b.url) ?? ''] : []), ...notiz]
}

/** Die `benefitId`-Liste der Meldung; `undefined`, wenn sie keine trägt. */
function abosDesBelegs(b: StandBeleg): string[] | undefined {
  const liste = /Abos: ([^—"]+)/.exec(b.note ?? '')?.[1]
  if (!liste || /keine Angabe/.test(liste)) return undefined
  return liste.split(/[,\s]+/).filter(Boolean)
}

type Urteil = 'ja' | 'nein' | undefined

const seiteDer = (url: string | undefined): string | undefined => (url ? primeKennung(url) : undefined)

/** Ein Ja am Anbieter. Bei Prime nur seit dem Starttag an genau der Seite des Termins; ohne Seite ist keiner zuzuordnen. */
function bestaetigt(r: Release, b: StandBeleg, nachStart: boolean): boolean {
  if (b.dub === false || b.nurArtikel) return false
  if (r.platform !== 'primevideo') return true
  const seite = seiteDer(r.meldungSeite ?? r.platformUrl)
  return nachStart && Boolean(seite) && seitenDesBelegs(b).includes(seite!)
}

/**
 * Was sagt ein Handbeleg über dieses Release? „Ohne Deutsch“ bestätigt nichts. Ein Nein zählt erst ab dem Starttag (vorher
 * sagt es nichts). Widerlegen kann nur die Seite, die der Artikel verlinkt: Die Seite am Termin kann eine andere Staffel sein.
 */
function urteilDesBelegs(r: Release, b: StandBeleg): Urteil {
  if (b.anilistId !== r.titleId || b.platform !== r.platform || !b.checkedAt) return undefined
  const nachStart = b.checkedAt >= (r.schedule.firstEpisodeDate ?? '')
  const artikelSeite = seiteDer(r.meldungSeite)
  const aufDerSeite = !artikelSeite || seitenDesBelegs(b).includes(artikelSeite)
  if (b.available === false) return nachStart && (aufDerSeite || !b.url) ? 'nein' : undefined
  if (!r.kanal) return bestaetigt(r, b, nachStart) ? 'ja' : undefined
  const kennung = KANAL_KENNUNG[r.kanal.toLowerCase()]
  const abos = abosDesBelegs(b)
  if (!nachStart || !kennung || !abos) return undefined
  if (abos.includes(kennung)) return bestaetigt(r, b, nachStart) ? 'ja' : undefined
  return artikelSeite && aufDerSeite ? 'nein' : undefined
}

/** Belegt ein Weg des Titels denselben Anbieter? Nicht bei Kanälen und nicht mit Wegen, die nur aus dem Termin selbst stammen. */
function wegBestaetigt(r: Release, streams: readonly StreamLink[] = []): boolean {
  if (r.platform === 'primevideo') return false
  return streams.some((s) => {
    if (s.platform !== r.platform || s.herkunft === 'termin') return false
    if (s.herkunft === 'justwatch' || s.dubQuelle === 'justwatch') return true
    return eigenesJa(s) && Boolean(s.dubBeleg)
  })
}

/**
 * Führt der Anbieter den Titel nach einer Messung ab `ab` doch, auf welcher Seite auch immer? Dann widerlegt ein „nicht da“ nicht:
 * Es galt einer alten Seite (Yu-Gi-Oh! 5D’s, 23.12.2026: die Seite am Termin ist tot, drei andere zeigen deutschen Ton). Bei einem
 * Zusatzkanal muss die Messung ihn nennen.
 */
function anderswoDa(r: Release, belege: readonly StandBeleg[], ab: string): boolean {
  const kennung = r.kanal ? KANAL_KENNUNG[r.kanal.toLowerCase()] : undefined
  return belege.some(
    (b) => b.anilistId === r.titleId && b.platform === r.platform && eigenesJa(b) && b.available !== false && (b.checkedAt ?? '') >= ab && (!r.kanal || Boolean(kennung && abosDesBelegs(b)?.includes(kennung))),
  )
}

/**
 * Die Belege, die für diesen Termin zählen: Ist nur der Link des Artikels tot und kennt der Titel beim selben Anbieter eine andere Seite,
 * sagt das „nicht da“ nichts, bis auch diese gemessen ist (`seiteZuPruefen`). Wege aus dem Termin selbst zählen nicht als andere Seite.
 */
function zaehlendeBelege(r: Release, belege: readonly StandBeleg[], streams: readonly StreamLink[]): readonly StandBeleg[] {
  if (!r.meldungSeite) return belege
  const kanal = r.kanal?.toLowerCase()
  const andere = streams.filter((s) => s.platform === r.platform && s.herkunft !== 'termin' && (!kanal || s.kanal?.toLowerCase() === kanal))
  return ohneToteArtikelseiten(belege, andere.map((s) => ({ ...r, platformUrl: s.url })))
}

/** Der Zustand eines Releases; `undefined`, wenn er für diese Art Termin nicht gilt (`mitZustand`). */
export function anbieterStand(r: Release, belege: readonly StandBeleg[], streams?: readonly StreamLink[]): AnbieterStand | undefined {
  if (!mitZustand(r)) return undefined
  if (r.widerlegt) return 'widerlegt'
  if (r.sources.some((u) => !magazin(u))) return 'bestaetigt'
  if (Object.keys(r.schedule.observed ?? {}).length) return 'bestaetigt'
  /* Widersprechen sich Belege, gilt der jüngste; am selben Tag das Ja. */
  const urteile = zaehlendeBelege(r, belege, streams ?? []).flatMap((b) => {
    const urteil = urteilDesBelegs(r, b)
    return urteil ? [{ urteil, am: b.checkedAt! }] : []
  })
  urteile.sort((a, b) => b.am.localeCompare(a.am) || (a.urteil === 'ja' ? -1 : 1))
  const juengstes = urteile[0]
  if (juengstes?.urteil === 'ja') return 'bestaetigt'
  if (juengstes && !anderswoDa(r, belege, juengstes.am)) return 'widerlegt'
  return wegBestaetigt(r, streams) ? 'bestaetigt' : 'gemeldet'
}

/** Nimmt widerlegte Releases aus der Liste (vor dem Auffalten: kein Termin, kein Weg, keine Meldung) und liefert sie; `titles` für die Wege. */
export function entferneWiderlegte(releases: Release[], belege: readonly StandBeleg[], titles?: ReadonlyMap<number, Title>): Release[] {
  /* Was der Bau schon widerlegt hat, bleibt mit Grund im Datensatz (`Release.widerlegt`, ohne Kalendertermin). */
  const weg = new Set(releases.filter((r) => !r.widerlegt && anbieterStand(r, belege, titles?.get(r.titleId)?.streams) === 'widerlegt'))
  if (!weg.size) return []
  releases.splice(0, releases.length, ...releases.filter((r) => !weg.has(r)))
  return [...weg]
}

/** Wie verlässlich eine Quelle ist: Releases je Magazin und Zustand (`meta.anbieterStand`). */
export type StandJeQuelle = Record<string, Record<AnbieterStand, number>>

/** Anbieter samt Kanal: Schlüssel, unter dem Weg und Termin zusammengehören. */
const anbieterSchluessel = (platform: string, kanal?: string): string => `${platform}|${(kanal ?? '').toLowerCase()}`

/** „Amazon Prime (Aniverse)“: der Bezugsweg über einen Prime-Kanal. */
const KANAL_WEG = /^(?:Amazon Prime|Prime Video) \((.+)\)$/i
const wegSchluessel = (name: string): string | undefined => {
  const kanal = KANAL_WEG.exec(name)?.[1]
  return kanal ? anbieterSchluessel('primevideo', kanal) : undefined
}

/** Widerlegt heißt auch: keine Pille für den Kanal, weder als Bezugsweg noch als Kanalname am Prime-Weg. */
export function entferneKanalWege(titles: ReadonlyMap<number, Title>, widerlegt: readonly Release[], bleiben: readonly Release[]): void {
  for (const r of widerlegt) {
    const titel = titles.get(r.titleId)
    /* Trägt ein anderer Release denselben Titel im selben Kanal, bleiben die Wege. */
    if (!titel || !r.kanal || bleiben.some((b) => b.titleId === r.titleId && b.kanal?.toLowerCase() === r.kanal!.toLowerCase())) continue
    const schluessel = anbieterSchluessel(r.platform, r.kanal)
    const kanal = r.kanal.toLowerCase()
    if (titel.watchLinks) titel.watchLinks = titel.watchLinks.filter((w) => wegSchluessel(w.name) !== schluessel)
    titel.streams = (titel.streams ?? []).filter((s) => anbieterSchluessel(s.platform, s.kanal) !== schluessel)
    for (const s of titel.streams) if (s.kanaele) s.kanaele = s.kanaele.filter((k) => k.toLowerCase() !== kanal)
  }
}

/**
 * Trägt `gemeldet` an Releases, Terminen und den Wegen, für die es nichts Bestätigtes gibt; `widerlegt` zählt in der Kennzahl mit.
 * Erst aufrufen, wenn Terminadressen und `dubBeleg` stehen: Beide entscheiden über „bestätigt“ (24.12.2026, 29 von 73 Marken waren falsch).
 */
export function kennzeichneGemeldet(
  { releases, events, titles, widerlegt = [] }: { releases: Release[]; events: ReleaseEvent[]; titles: ReadonlyMap<number, Title>; widerlegt?: readonly Release[] },
  belege: readonly StandBeleg[],
): StandJeQuelle {
  const kennzahl: StandJeQuelle = {}
  const zaehle = (r: Release, stand: AnbieterStand | undefined): void => {
    if (!stand) return
    for (const quelle of magazineVon(r.sources)) (kennzahl[quelle] ??= { gemeldet: 0, bestaetigt: 0, widerlegt: 0 })[stand]++
  }
  for (const r of widerlegt) zaehle(r, 'widerlegt')
  const quelleJeSlug = new Map<string, string>()
  const offenJeTitel = new Map<number, Map<string, string>>()
  const bestaetigtJeTitel = new Map<number, Set<string>>()
  for (const r of releases) {
    const schluessel = anbieterSchluessel(r.platform, r.kanal)
    delete r.gemeldet
    const stand = anbieterStand(r, belege, titles.get(r.titleId)?.streams)
    zaehle(r, stand)
    if (stand === 'gemeldet') {
      r.gemeldet = magazineVon(r.sources)[0]!
      quelleJeSlug.set(r.slug, r.gemeldet)
      offenJeTitel.set(r.titleId, (offenJeTitel.get(r.titleId) ?? new Map()).set(schluessel, r.gemeldet))
    } else if (!r.widerlegt && r.platform !== 'disc') {
      bestaetigtJeTitel.set(r.titleId, (bestaetigtJeTitel.get(r.titleId) ?? new Set()).add(schluessel))
    }
  }
  for (const e of events) {
    const quelle = quelleJeSlug.get(e.releaseSlug)
    if (quelle) e.gemeldet = quelle
  }
  for (const [id, offen] of offenJeTitel) {
    for (const s of titles.get(id)?.streams ?? []) {
      const schluessel = anbieterSchluessel(s.platform, s.kanal)
      const quelle = offen.get(schluessel)
      const belegt = bestaetigtJeTitel.get(id)?.has(schluessel) || (eigenesJa(s) && s.herkunft !== 'termin' && !s.kanal) || s.herkunft === 'justwatch'
      if (quelle && !belegt) s.gemeldet = quelle
    }
    for (const w of titles.get(id)?.watchLinks ?? []) {
      const schluessel = wegSchluessel(w.name)
      const quelle = schluessel ? offen.get(schluessel) : undefined
      if (quelle && !bestaetigtJeTitel.get(id)?.has(schluessel!)) w.gemeldet = quelle
    }
  }
  return kennzahl
}
