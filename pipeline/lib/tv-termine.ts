/**
 * **Aus gesichteten TV-Sendungen werden Termine** (16.09.2026).
 *
 * `fetch-tv-programm.ts` sammelt täglich, was bei den Sendern der RTL-Gruppe
 * läuft. Die Quelle nennt je Sendung Tag, Uhrzeit und Folgentitel — **keine
 * Folgennummer und kein Ende**. Deshalb:
 *
 * - Steht die Reihe in einer **Wikipedia-Episodenliste** und findet sich dort jeder
 *   gesichtete Folgentitel wieder, gilt deren Nummer (19.09.2026; gemessen: 32 von 32
 *   Titeln wörtlich gleich). Gezählt wird ab der ersten Folge der Seite — die
 *   Pokémon-Liste zählt über das ganze Franchise (Horizonte beginnt bei 1235).
 * - Sonst zählt jeder **neue Folgentitel** als nächste Folge; eine Wiederholung
 *   desselben Titels zählt nicht noch einmal. Eine halbe Zuordnung gibt es nicht:
 *   Fehlt ein Titel in der Liste, wird für die ganze Reihe gezählt.
 * - Kein Termin wird fortgeschrieben. Die Reihe gilt als laufend, solange die
 *   letzte Sichtung höchstens sieben Tage zurückliegt (`tvLetzteSichtung`,
 *   ausgewertet in `releaseStatus()`).
 * - Ein von Hand gepflegter TV-Termin desselben Titels beim selben Sender
 *   gewinnt; er kennt die Folgennummern.
 */
import type { Release, Title } from '../../shared/types.ts'
import { TVDE_SENDER, namensKern, type TvSendung } from '../fetch-tv-programm.ts'
import type { WikiFolge } from './wikipedia-folgen.ts'
import { folgenKern } from '../../shared/folgen-zuordnung.ts'
import { warn } from './util.ts'
import { ersatzNummerGilt } from './tv-folgen-ersatz.ts'
import { doppelfolgeNummer } from './tv-doppelfolge.ts'
import { staffelReihe } from './staffel-reihe.ts'
import { sendungenZuordnen } from './tv-staffelwechsel.ts'
import { mitGuideTerminen } from './tv-guide-termine.ts'

export { staffelReihe }

/**
 * Folgenlisten je Titel. Ohne `url` ist `seite` eine Wikipedia-Seite; mit `url` stammt die
 * Liste von anderswo (RTL+, 19.09.2026) und `seite` ist der Name, unter dem sie genannt wird.
 */
export type WikiListen = Record<string, {
  seite: string
  url?: string
  folgen: WikiFolge[]
  /** aniSearch-Liste für Folgentitel, die `folgen` nicht führt (`mitAnisearchErsatz`). */
  ersatz?: WikiFolge[]
  /** `folgen` enthält ab Nummer `ab` TMDB-Folgen (`wikiMitTmdbAnhang`); `url` ist die TMDB-Seite dazu. */
  anhang?: { ab: number; url: string }
  /** ADN-Folgentitel, die weder `folgen` noch `ersatz` führen — nur für die Nummer einer Sendung, nach beiden (`adnFolgenListe`). */
  adn?: WikiFolge[]
  /** Die Liste ist der Ausschnitt einer franchiseweit durchgezählten Liste (`staffelListenAusAnhang`); Sendungen, die dorthin umgehängt werden, brauchen belegte Folgen davor (`sendungenHalten`). */
  aufgeteilt?: true
}>

/**
 * Folgentitel → Nummer in der Serie; ein Titel, der zweimal vorkommt, ordnet nichts zu.
 * `relativ`: gezählt ab der ersten Folge der Liste (Wikipedia-Seiten zählen teils
 * franchiseweit); eine RTL+-Liste zählt schon selbst ab Staffel 1 Folge 1.
 */
export function nummernNachTitel(folgen: WikiFolge[], relativ: boolean): Map<string, number> {
  const erste = relativ ? Math.min(...folgen.map((f) => f.nr)) : 1
  const aus = new Map<string, number>()
  const doppelt = new Set<string>()
  for (const f of folgen) {
    const k = folgenKern(f.dt)
    if (aus.has(k)) doppelt.add(k)
    aus.set(k, f.nr - erste + 1)
  }
  for (const k of doppelt) aus.delete(k)
  return aus
}

/* Quelle je Sender: die RTL-Gruppe aus dem RTL+-Programm, alle übrigen aus tv.de (19.09.2026). */
const TVDE_NACH_NAME = new Map(Object.entries(TVDE_SENDER).map(([slug, name]) => [name.toLowerCase(), slug]))

const berlinTag = (iso: string) => iso.slice(0, 10)

/** Die Detailseite der Sendung bei tv.de (leitet auf die sprechende Adresse weiter), sonst die Tagesseite des Senders, gesprungen zur Stunde der Sendung (`#TT.HH:00`; Daniel, 06.10.2026: Boruto, ProSieben MAXX). */
export function tvdeSendeplatz(sender: string, startBerlin: string, kennung?: string): string {
  if (kennung) return `https://tv.de/sendung/r/s,${kennung}/`
  const [j, m, t] = startBerlin.slice(0, 10).split('-')
  return `https://tv.de/sender/${sender}/${t}.${m}.${j}/#${t}.${startBerlin.slice(11, 13)}:00`
}
const berlinZeit = (iso: string) => iso.slice(11, 16)
const slugTeil = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')

/** Herkunft eines Guide-Termins. Guide-Sendungen werden getrennt gruppiert (`mitGuideTerminen`): Trägt die erste eine `quelle`, tragen alle eine. */
function guideHerkunft(liste: TvSendung[]): { herkunft: string; sources: string[] } {
  return { herkunft: `Automatisch aus dem TV-Guide von Anime2You (${liste.length} Sendungen).`, sources: [...new Set(liste.map((s) => s.quelle!))] }
}

/**
 * **Eine Nummer jenseits der Staffel gehört in die nächste** (19.09.2026). ProSieben MAXX
 * zeigt „Solo Leveling" mit „Das war dir wohl nicht bewusst" — bei TMDB Folge 14 einer
 * durchgezählten Liste, unser Titel „Solo Leveling" hat aber 12 Folgen: Es ist Staffel 2
 * („Arise from the Shadow"), Folge 2. Gesucht wird in den TV-Staffeln derselben Reihe
 * (`franchiseId`), nach Ausstrahlung sortiert. Passen nicht alle Nummern in eine Staffel,
 * gibt es keine Zuordnung — lieber zählen als eine Staffel raten.
 */
function spaetereStaffel(
  title: Title,
  von: number,
  bis: number,
  titles: Map<number, Title>,
): { title: Title; versatz: number } | undefined {
  const reihe = staffelReihe(title, titles)
  const start = reihe.findIndex((t) => t.id === title.id)
  if (start < 0) return undefined
  let versatz = 0
  for (const t of reihe.slice(start)) {
    if (von - versatz <= t.episodes!) return bis - versatz <= t.episodes! ? { title: t, versatz } : undefined
    versatz += t.episodes!
  }
  return undefined
}

/**
 * Ordnet jede Sendung ab gestern dem TV-Termin gleichen Titels und Senders zu. Gibt es mehrere
 * (Sichtungen vor dem Start plus Handtermin, One Piece/MAXX 10.10.2026), bekommt ihn der mit dem
 * spätesten Start bis zum Sendetag, sonst der früheste — nie beide, sonst liefe zweimal „läuft gerade".
 * Ein Handtermin für einen einzelnen Tag (`nurEinTag`) bekommt nur die Sendungen dieses Tages.
 */
function sendungenJeTermin(
  releases: Release[],
  sendungen: (TvSendung & { kennung?: string })[],
  gestern: string,
): Map<Release, (TvSendung & { kennung?: string })[]> {
  const start = (r: Release) => r.schedule?.firstEpisodeDate ?? ''
  const jeTermin = new Map<Release, (TvSendung & { kennung?: string })[]>()
  for (const s of sendungen) {
    if (!s.ende || berlinTag(s.ende) < gestern) continue // Ohne Ende (letzte Sendung eines Guide-Blocks) bleibt „Ende nicht bekannt“.
    const kandidaten = releases
      .filter((r) => r.platform === 'tv' && r.titleId === s.titleId && (r.sender ?? '').toLowerCase() === s.sender.toLowerCase())
      .filter((r) => !nurEinTag(r) || start(r) === berlinTag(s.start))
      .sort((a, b) => start(a).localeCompare(start(b)))
    const r = kandidaten.filter((k) => start(k) <= berlinTag(s.start)).at(-1) ?? kandidaten[0]
    if (r) jeTermin.set(r, [...(jeTermin.get(r) ?? []), s])
  }
  return jeTermin
}

/** Folgentitel = Sendungstitel: eine Einzelsendung (RTL-Film „Blade“ unter dem Anime Blade, 07./14.11.2026). */
export const istEinzelsendung = (s: { titel: string; folge?: string }): boolean => !!s.folge && namensKern(s.folge) === namensKern(s.titel)

/** Formate einer Serie: eine Einzelsendung ist dort kein Termin einer Folge. Filme, Specials und unbekanntes Format bleiben wie bisher zugeordnet. */
const SERIEN_FORMATE = new Set(['TV', 'TV_SHORT', 'ONA'])

/** Ein Werk mit genau einer Folge, das kein Serienformat ist (Special, Film, OVA): Es hat keine Folgennummer zu vergeben. Ein Film ohne Folgenzahl zählt mit (Eigentitel: Das letzte Einhorn). */
export const istEinzelwerk = (t: Pick<Title, 'format' | 'episodes'> | undefined): boolean => !!t && !SERIEN_FORMATE.has(t.format ?? '') && (t.episodes === 1 || (t.format === 'MOVIE' && t.episodes === undefined))

/** Die Bau-Warnung über verschobene Einzelsendungen: Zahl und Liste (Kennung, Titel, Tag). */
export const einzelsendungenMeldung = (verschoben: TvSendung[]): string =>
  `${verschoben.length} Einzelsendungen unter Serientiteln nicht als Folge übernommen (bleiben im Programmbestand): ${verschoben.map((s) => `${s.titleId} ${s.titel} ${s.start.slice(0, 10)}`).join(', ')}`

/** Die Liste des Titels führt den Folgentitel: in der führenden Liste oder im aniSearch-Ersatz (wie ihn `sendungenAnhaengen` nummeriert). */
function folgeInListen(eigene: WikiListen[string] | undefined, folge: string): boolean {
  if (nummerFuer(eigene?.folgen.length ? nummernNachTitel(eigene.folgen, !eigene.url) : undefined, folge) !== undefined) return true
  const ersatzNr = eigene?.ersatz ? nummerFuer(nummernNachTitel(eigene.ersatz, false), folge) : undefined
  if (ersatzNr !== undefined && ersatzNummerGilt(eigene!.ersatz!, ersatzNr, folge)) return true
  return adnNummer(eigene?.adn, folge) !== undefined
}

/** Die Nummer der Folge in den ADN-Folgentiteln des Titels (`WikiListen[].adn`); wie beim Ersatz gilt eine unscharf gefundene nur bei gleichem Zählwort am Ende. */
function adnNummer(adn: WikiFolge[] | undefined, folge: string): number | undefined {
  const nr = adn ? nummerFuer(nummernNachTitel(adn, false), folge) : undefined
  return nr !== undefined && ersatzNummerGilt(adn!, nr, folge) ? nr : undefined
}

/**
 * Eine Einzelsendung (Sendungstitel = Folgentitel, in keiner Liste als Folge geführt) gehört keinem Serientitel: „Folge 1 auf RTL“ wäre erfunden.
 * Sie wird verschoben, nicht gelöscht: der Eintrag bleibt in `data/tv-programm.json`, der Bau zählt und meldet sie.
 */
export function einzelsendungenBeiSerien(sendungen: TvSendung[], titles: Map<number, Title>, wiki: WikiListen): { behalten: TvSendung[]; verschoben: TvSendung[] } {
  const behalten: TvSendung[] = []
  const verschoben: TvSendung[] = []
  for (const s of sendungen) {
    const serie = SERIEN_FORMATE.has(titles.get(s.titleId)?.format ?? '')
    const einzel = serie && istEinzelsendung(s) && !folgeInListen(wiki[String(s.titleId)], s.folge!)
    const ziel = einzel ? verschoben : behalten
    ziel.push(s)
  }
  return { behalten, verschoben }
}

/** Meldet die verschobenen Einzelsendungen genau einmal je Bau (der Bau ruft `releasesAusTvProgramm` mehrfach, auch für die Hand-Belege). */
export function einzelsendungenMelden(sendungen: TvSendung[], titles: Map<number, Title>, wiki: WikiListen): void {
  const { verschoben } = einzelsendungenBeiSerien(sendungen, titles, wiki)
  if (verschoben.length) warn(einzelsendungenMeldung(verschoben))
}

/**
 * Hängt jedem TV-Termin seine Sendungen ab gestern an — auch den von Hand gepflegten, denn die
 * Frage „läuft das gerade, bis wann?" beantwortet nur das Programm (22.09.2026).
 */
export function sendungenAnhaengen(
  releases: Release[],
  sendungen: (TvSendung & { kennung?: string })[],
  gestern: string,
  wiki: WikiListen = {},
): void {
  for (const [r, liste] of sendungenJeTermin(releases, sendungen, gestern)) {
    /*
      Die Folgennummer je Sendung über den Folgentitel — auch dort, wo nicht jede Sendung in der
      Liste steht und der Termin deshalb nur zählt (One Piece 22.09.2026: 12 von 14 gefunden).
      Ein Titel ohne Treffer bleibt ohne Nummer; geraten wird nicht.
    */
    const eigene = wiki[String(r.titleId)]
    const nummern = eigene?.folgen.length ? nummernNachTitel(eigene.folgen, !eigene.url) : undefined
    // Der aniSearch-Ersatz nummeriert nur die Sendung; Staffelzuordnung und Termine (`nummeriereGruppe`) bleiben bei der führenden Liste, eine andere Nummer dort verschöbe Staffeln.
    const ersatzNummern = eigene?.ersatz ? nummernNachTitel(eigene.ersatz, false) : undefined
    r.sendungen = lueckeSchliessen(liste
      .sort((a, b) => a.start.localeCompare(b.start))
      .map((s) => {
        const ersatzNr = s.folge ? nummerFuer(ersatzNummern, s.folge) : undefined
        const ersatz = ersatzNr !== undefined && ersatzNummerGilt(eigene!.ersatz!, ersatzNr, s.folge!) ? ersatzNr : undefined
        const vorspannOhne = s.nummernAus !== undefined && s.folge ? s.folge.replace(VORSPANN, '') : s.folge
        const adn = s.folge ? adnNummer(eigene?.adn, s.folge) : undefined
        const nr = s.staffelFolge ?? (vorspannOhne ? (nummerFuer(nummern, vorspannOhne) ?? ersatz ?? adn ?? nummerAusMutter(wiki[String(s.nummernAus)], vorspannOhne)) : undefined)
        // Doppelfolge „A / B“: Nummer der ersten Hälfte, aber nach der Nummer der ganzen Folge (`tv-doppelfolge.ts`).
        const doppel = vorspannOhne ? doppelfolgeNummer(vorspannOhne, (h) => nummerFuer(nummern, h)) : undefined
        /*
          Die Detailseite der Sendung bei tv.de. `/sendung/r/s,<kennung>/` leitet per 301 auf die
          sprechende Adresse weiter — gemessen am 22.09.2026 an One Piece 23.09. 18:20
          („Zou muss verteidigt werden!"), Ziel mit Titel, Sendezeit und Sender.
        */
        const url = s.kennung ? `https://tv.de/sendung/r/s,${s.kennung}/` : undefined
        return {
          start: s.start.slice(0, 16),
          ende: s.ende!.slice(0, 16),
          ...(s.folge ? { folge: s.folge } : {}),
          ...(nr ?? doppel ? { nr: nr ?? doppel } : {}),
          ...(url ? { url } : {}),
        }
      }), eigene)
  }
}

/**
 * **Eine Sendung gehört dem Titel, dessen Folgenliste ihren Folgentitel führt** (23.09.2026).
 *
 * tv.de nennt die Reihe, nicht die Ausgabe: Am 28./29.09.2026 liefen vier Folgen unter
 * „One Piece", deren Folgentitel mit „Fish-Man Island Saga: …" beginnen. Das ist die Neuauflage
 * (AniList 183423, 21 Folgen, 2024), nicht die durchlaufende Serie. Gemessen: Alle vier
 * Folgentitel stehen wortgleich in der Liste von 183423 und in keiner Folge von One Piece.
 *
 * Umgehängt wird nur, wenn es eindeutig ist: Die Liste des gemeldeten Titels kennt den Titel
 * **nicht**, genau ein anderer Titel derselben Reihe kennt ihn, und beide haben eine Liste.
 * Sonst bleibt die Sendung, wo sie ist — eine geratene Zuordnung ist schlimmer als keine.
 */
/** Levenshtein-Abstand mit Abbruch — Schreibvarianten wie „Hoplla"/„Hoppla" (aniSearch gegen Sender, 05.10.2026). */
function editAbstand(a: string, b: string, grenze = 2): number {
  if (Math.abs(a.length - b.length) > grenze) return grenze + 1
  let vor = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(vor[j]! + 1, cur[j - 1]! + 1, vor[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    if (Math.min(...cur) > grenze) return grenze + 1
    vor = cur
  }
  return vor[b.length]!
}

/** Der eine Kern der Liste, der bis auf eine Schreibvariante dem gesuchten gleicht; bei zwei oder mehr Treffern keiner (geraten wird nicht). */
export function aehnlicherKern(kerne: Iterable<string>, k: string): string | undefined {
  if (k.length < 10) return undefined
  const treffer = [...kerne].filter((x) => editAbstand(x, k) <= 2)
  return treffer.length === 1 ? treffer[0] : undefined
}

const FUEHRENDER_ARTIKEL = /^\s*(?:eine[nm]?|ein|der|die|das|den|dem)\s+/i

/**
 * Die Nummer einer Folge in der Liste — wörtlich, sonst über den einen ähnlichen Kern (Schreibvariante), zuletzt wörtlich ohne führenden
 * Artikel („Ein Lied im Nebel“ gegen „Lied im Nebel“, nur ab 10 Zeichen Kern). Ein Vorspann „Reihe: “ zählt nicht: Die Liste von One Piece führt
 * die Fish-Man-Folgen mit eigener Zählung ab 1, die Nummer träfe die falsche Folge.
 */
export function nummerFuer(nummern: Map<string, number> | undefined, folge: string): number | undefined {
  if (!nummern) return undefined
  const k = folgenKern(folge)
  const ahnlich = aehnlicherKern(nummern.keys(), k)
  const treffer = nummern.get(k) ?? (ahnlich === undefined ? undefined : nummern.get(ahnlich))
  if (treffer !== undefined) return treffer
  const ohneArtikel = folgenKern(folge.replace(FUEHRENDER_ARTIKEL, ''))
  return ohneArtikel.length >= 10 ? nummern.get(ohneArtikel) : undefined
}

/** Ein Staffelwechsel darf nie in einen Termin von Hand oder in eine Gruppe dieses Laufs führen: Zwei Gruppen beim selben Titel trügen denselben Slug (Pokémon Reisen, 05.10.2026). */
function zielFrei(ziel: string, belegt: Map<string, string>, gruppen: Map<string, unknown>): boolean {
  return !belegt.has(ziel) && !gruppen.has(ziel)
}

const VORSPANN = /^[^:]{3,60}:\s*/

/** Die Nummer aus der Liste des Titels, dem tv.de die Sendung gemeldet hat (nur nach Zuordnung über den Vorspann; die Liste führt die Neuauflage dort ab 1, wie das Geschwister). */
function nummerAusMutter(liste: WikiListen[string] | undefined, folge: string): number | undefined {
  return liste ? nummerFuer(nummernNachTitel(liste.folgen, !liste.url), folge) : undefined
}

/**
 * Nennt der Vorspann („Fish-Man Island Saga: …“) den Namen genau eines Geschwistertitels, und führt dessen Liste oder die des gemeldeten Titels den
 * Folgentitel, gehört die Sendung dem Geschwister — auch wenn die Liste des gemeldeten Titels ihn mitführt (Wikipedia-Liste von One Piece, 29.11.2026:
 * die Folgen der Neuauflage stehen dort in einer zweiten Tabelle ab 1). Der Vorspann ist nie der Name des gemeldeten Titels selbst.
 */
function vorspannGeschwister(s: TvSendung, folge: string, eigen: Title | undefined, reihe: Title[], kern: (id: number) => Set<string>): number | undefined {
  const vorspann = folgenKern(s.folge?.match(VORSPANN)?.[0])
  const namen = (t: Title | undefined) => [t?.titleDe, t?.titleRomaji, t?.titleEn].map(folgenKern).filter((n) => n)
  if (vorspann.length < 6 || namen(eigen).some((n) => n.includes(vorspann))) return undefined
  const kennt = (id: number) => kern(id).has(folge) || aehnlicherKern(kern(id), folge) !== undefined
  const treffer = reihe.filter((t) => t.id !== s.titleId && namen(t).some((n) => n.includes(vorspann)))
  return treffer.length === 1 && (kennt(treffer[0]!.id) || kennt(s.titleId)) ? treffer[0]!.id : undefined
}

/** Der Name nach dem ersten Doppelpunkt als Kern („Yuna & Stitch: Kampf der Gigantchen“ → „kampf der gigantchen“), ohne Doppelpunkt leer. */
function untertitelKern(name: string | undefined): string {
  return folgenKern(name?.split(':').slice(1).join(':'))
}

/**
 * **Einzelwerk der Reihe** (17.12.2026, N-446): tv.de meldete am 15.11.2026 „Kampf der Gigantchen“ als Folge von „Yuna & Stitch“ (5027); das ist das
 * Special 8963 „Yuna & Stitch: Kampf der Gigantchen“ (SPECIAL, eine Folge, 25 Minuten im 30-Minuten-Platz). Ist der Folgentitel der Untertitel genau
 * eines Einzelwerks derselben Reihe (`istEinzelwerk`, deutscher, englischer oder Romaji-Name), gehört die Sendung ihm. Die Tafel je Reihe
 * (Untertitel → Werke) entsteht einmal je Aufruf, nicht je Sendung.
 */
function einzelwerkeJeUntertitel(reihe: Title[]): Map<string, number[]> {
  const aus = new Map<string, number[]>()
  for (const t of reihe.filter(istEinzelwerk)) {
    for (const k of new Set([t.titleDe, t.titleEn, t.titleRomaji].map(untertitelKern))) if (k) aus.set(k, [...(aus.get(k) ?? []), t.id])
  }
  return aus
}

export function sendungNeuZuordnen(
  sendungen: TvSendung[],
  titles: Map<number, Title>,
  wiki: WikiListen = {},
): TvSendung[] {
  const kerne = new Map<number, Set<string>>()
  const kern = (id: number) => {
    if (!kerne.has(id)) kerne.set(id, new Set((wiki[String(id)]?.folgen ?? []).map((f) => folgenKern(f.dt)).filter((k) => k.length >= 6)))
    return kerne.get(id)!
  }
  /* Reihe → ihre Titel, damit nur Geschwister als Kandidaten in Frage kommen. */
  const reihe = new Map<number, number[]>()
  for (const t of titles.values()) {
    const f = t.franchiseId ?? t.id
    reihe.set(f, [...(reihe.get(f) ?? []), t.id])
  }
  const werkTafeln = new Map<number, Map<string, number[]>>()
  const werkTafel = (id: number, reiheTitel: Title[]) => werkTafeln.get(id) ?? werkTafeln.set(id, einzelwerkeJeUntertitel(reiheTitel)).get(id)!
  return sendungen.map((s) => {
    if (s.bleibt) return s
    const folge = s.folge ? folgenKern(s.folge.replace(VORSPANN, '')) : ''
    if (!folge || folge.length < 6) return s
    const t = titles.get(s.titleId)
    const reiheId = t?.franchiseId ?? s.titleId
    const reiheTitel = (reihe.get(reiheId) ?? []).map((id) => titles.get(id)!)
    const nachName = vorspannGeschwister(s, folge, t, reiheTitel, kern)
    if (nachName !== undefined) return { ...s, titleId: nachName, nummernAus: s.titleId }
    const eigene = kern(s.titleId)
    const kennt = eigene.has(folge) || aehnlicherKern(eigene, folge) !== undefined
    /* Steht die Sendung schon beim Werk, bleibt sie dort (gleiche Kennung); zwei Werke mit dem Untertitel: nicht geraten. */
    const werke = kennt ? [] : (werkTafel(reiheId, reiheTitel).get(folge) ?? [])
    if (werke.length === 1) return { ...s, titleId: werke[0]! }
    if (!eigene.size || kennt) return s
    const geschwister = (reihe.get(t?.franchiseId ?? s.titleId) ?? []).filter((id) => id !== s.titleId && kern(id).has(folge))
    return geschwister.length === 1 ? { ...s, titleId: geschwister[0]! } : s
  })
}

/** Ein Film mit höchstens einer Folge (AniList `MOVIE`): jede weitere Sendung ist eine Wiederholung. */
export const istEinzelfilm = (t: Pick<Title, 'format' | 'episodes'>): boolean => t.format === 'MOVIE' && (t.episodes ?? 1) <= 1

/** Neue Folgentitel in Sendereihenfolge; ohne Folgentitel zählt jeder Sendetag. Füllt `observed` und `zeitJeFolge`, gibt die Zahl der Folgen zurück. */
function zaehleOhneListe(liste: TvSendung[], observed: Record<number, string>, zeitJeFolge: Record<number, string>): number {
  const gesehen = new Set<string>()
  let n = 0
  for (const s of liste) {
    const schluessel = s.folge ?? `tag:${berlinTag(s.start)}`
    if (gesehen.has(schluessel)) continue
    gesehen.add(schluessel)
    observed[++n] = berlinTag(s.start)
    zeitJeFolge[n] = berlinZeit(s.start)
  }
  return n
}

/**
 * **Ein Handtermin mit genau einer Folge nennt einen Tag, keinen laufenden Sendeplatz** (N162, Pokémon Horizonte am 02.01.2027): Er ersetzt die
 * Sichtungen nur an diesem Tag, die folgenden Samstage bleiben sichtbar. Filme und gesichtete Reihen (`tvLetzteSichtung`) zählen nicht dazu.
 */
const nurEinTag = (r: Release): boolean => r.releaseType === 'weekly' && r.schedule?.episodeCount === 1 && !r.tvLetzteSichtung

/** Die Sendungen ohne die Tage, die ein Ein-Tages-Handtermin belegt. */
function ohneHandTage(sendungen: TvSendung[], vorhanden: Release[]): TvSendung[] {
  const schluessel = (titleId: number, sender: string | undefined, tag: string) => `${titleId}|${(sender ?? '').toLowerCase()}|${tag}`
  /* Ohne Sender (Stream, Disc) trifft der Schlüssel keine Sendung. */
  const tage = new Set(vorhanden.filter(nurEinTag).map((r) => schluessel(r.titleId, r.sender, r.schedule.firstEpisodeDate)))
  return tage.size ? sendungen.filter((s) => !tage.has(schluessel(s.titleId, s.sender, berlinTag(s.start)))) : sendungen
}

/** Je Titel und Sender der früheste Starttag eines Handtermins; ohne Starttag gilt er für alle Sichtungen (''). */
function handStart(vorhanden: Release[]): Map<string, string> {
  const je = new Map<string, string>()
  for (const r of vorhanden.filter((x) => x.platform === 'tv' && !nurEinTag(x))) {
    const k = `${r.titleId}|${(r.sender ?? '').toLowerCase()}`
    const ab = r.schedule?.firstEpisodeDate ?? ''
    if (!je.has(k) || ab < je.get(k)!) je.set(k, ab)
  }
  return je
}

/**
 * n ist die höchste gesichtete Folge, kein Ende (tv.de kennt keine Gesamtzahl): keine Gesamtzahl an den Terminen.
 * `episodeCount` ist hier die Spanne bis zur höchsten gesichteten Nummer (`ab + n − 1` = Endnummer), keine Zahl der Sichtungen:
 * Lücken (Folge 4–52 nie gesichtet) füllt `folgenTermine` nicht auf (`shared/logic.ts`, Überspringen ohne `observed`).
 * Auf „Zahl der Sichtungen“ gekürzt verlöre `expandEvents` die letzten Folgen (`pipeline/check-tv-luecken-spanne.ts`).
 */
function sichtungsZahl(n: number): { episodeCount: number; episodeCountAssumed: true; episodeCountNurGesichtet: true } {
  return { episodeCount: n, episodeCountAssumed: true, episodeCountNurGesichtet: true }
}

/** Gruppen je Titel und Sender; der Handtermin ersetzt die Sichtungen erst ab seinem Start, davor bleiben sie stehen (One Piece, 10.10.2026). */
function gruppiereSendungen(sendungen: TvSendung[], titles: Map<number, Title>, belegt: Map<string, string>): Map<string, TvSendung[]> {
  const gruppen = new Map<string, TvSendung[]>()
  for (const s of sendungen) {
    const k = `${s.titleId}|${s.sender.toLowerCase()}`
    if (!titles.has(s.titleId) || berlinTag(s.start) >= (belegt.get(k) ?? '9999')) continue
    gruppen.set(k, [...(gruppen.get(k) ?? []), s])
  }
  return gruppen
}

/** Erste deutsche Veröffentlichung je Folgentitel (EAD bzw. RTL+-Start) — für „Premiere/Wiederholung". */
function erstJeFolgenKern(wikiListe: WikiListen[string] | undefined): Map<string, string> {
  return new Map(
    (wikiListe?.folgen ?? []).flatMap((f) => {
      const d = f.ead ?? (f as { ab?: string }).ab
      return d ? [[folgenKern(f.dt), d.slice(0, 10)] as const] : []
    }),
  )
}

/** Ergebnis der Nummerierung einer Gruppe: Zieltitel, Folgen je Nummer und ob die Nummern aus der Liste stammen. */
interface Nummerierung {
  title: Title
  mitWiki: boolean
  /** Sendungen, die die Liste keiner Folge zuordnet (nur bei `mitWiki`): ohne Nummer, nicht in `observed`. */
  ohneNummer: number
  /** Mindestens eine Nummer liegt im TMDB-Anhang der Wikipedia-Liste (`wikiMitTmdbAnhang`). */
  ausAnhang: boolean
  /** Die Nummern stammen aus den ADN-Folgentiteln, nicht aus der führenden Liste. */
  ausAdn: boolean
  sichtungen: TvSendung[]
  observed: Record<number, string>
  zeitJeFolge: Record<number, string>
  ersteDeutsch: Record<number, string>
  ab: number
  n: number
}

/** Nummern aus der Episodenliste — für jede Sendung, die darin steht; steht keine darin, zählt jeder neue Folgentitel. Eine Sendung ohne Treffer bekommt nie eine erschlossene Nummer. */
function nummeriereGruppe(
  liste: TvSendung[],
  titles: Map<number, Title>,
  belegt: Map<string, string>,
  gruppen: Map<string, unknown>,
  wikiListe: WikiListen[string] | undefined,
  nurVollstaendig: boolean,
): Nummerierung {
  const erste = liste[0]!
  let title = titles.get(erste.titleId)!
  const nummern = wikiListe?.folgen.length ? nummernNachTitel(wikiListe.folgen, !wikiListe.url) : undefined
  const direkt = liste.map((s) => s.staffelFolge ?? (s.folge ? nummerFuer(nummern, s.folge) : undefined))
  /* Teilzuordnung (04.12.2026): Treffer behalten ihre Folge. Ein von Hand gepflegter Termin verlangt weiter jede Sendung (`nurVollstaendig`, `belegeHandTermine`). */
  /* Mindestens jede zweite Sendung muss treffen: darunter fehlt die Gegenkontrolle der Gesamtzuordnung, und es gingen viele Sichtungen verloren (Super Wings 16 von 85, Dororo 10 von 24; gemessen 04.12.2026). */
  const genuegt = (z: (number | undefined)[]): boolean => {
    const n = z.filter((x) => x !== undefined).length
    return n > 0 && (n === z.length || (!nurVollstaendig && n * 2 >= z.length))
  }
  /* Trifft die führende Liste nicht genug (Eyeshield 21: TMDB 0 von 39), zählen die ADN-Folgentitel, wenn sie genug treffen (33 von 39: Folge 85 statt Position 1). */
  const ausAdn = genuegt(direkt) ? undefined : liste.map((s) => (s.folge ? adnNummer(wikiListe?.adn, s.folge) : undefined))
  const zugeordnet = ausAdn ?? direkt
  const erstJeKern = erstJeFolgenKern(wikiListe)
  const ersteDeutsch: Record<number, string> = {}
  const vergeben = zugeordnet.filter((x): x is number => x !== undefined)
  let mitWiki = genuegt(zugeordnet)
  let versatz = 0
  if (mitWiki && title.episodes && Math.max(...vergeben) > title.episodes) {
    const platz = spaetereStaffel(title, Math.min(...vergeben), Math.max(...vergeben), titles)
    if (platz && zielFrei(`${platz.title.id}|${erste.sender.toLowerCase()}`, belegt, gruppen)) {
      title = platz.title
      versatz = platz.versatz
    } else mitWiki = false
  }
  const observed: Record<number, string> = {}
  const zeitJeFolge: Record<number, string> = {}
  /* Ein Kinofilm läuft mehrmals, bleibt aber ein Werk: spätere Sendungen sind Wiederholungen (stehen unter `sendungen`), keine Folge 2. */
  const sichtungen = !mitWiki && istEinzelfilm(title) ? [erste] : liste
  let n = 0
  let ab = 1
  if (mitWiki) {
    liste.forEach((s, i) => {
      if (zugeordnet[i] === undefined) return
      const nr = zugeordnet[i]! - versatz
      if (observed[nr]) return
      observed[nr] = berlinTag(s.start)
      zeitJeFolge[nr] = berlinZeit(s.start)
      const erst = s.folge ? erstJeKern.get(folgenKern(s.folge)) : undefined
      if (erst) ersteDeutsch[nr] = erst
    })
    const nrn = Object.keys(observed).map(Number)
    ab = Math.min(...nrn)
    n = Math.max(...nrn) - ab + 1
  } else {
    n = zaehleOhneListe(sichtungen, observed, zeitJeFolge)
  }
  const ohneNummer = mitWiki ? zugeordnet.length - vergeben.length : 0
  const ausAnhang = mitWiki && ausAdn === undefined && wikiListe?.anhang !== undefined && vergeben.some((v) => v >= wikiListe.anhang!.ab)
  return { title, mitWiki, ohneNummer, ausAnhang, ausAdn: mitWiki && ausAdn !== undefined && zugeordnet === ausAdn, sichtungen, observed, zeitJeFolge, ersteDeutsch, ab, n }
}

/** Herkunftstext und Quellen: tv.de für die Sender aus `TVDE_SENDER`, sonst das RTL+-Programm; mit Liste kommt ihre Seite hinzu. */
function herkunftUndQuellen(
  liste: TvSendung[],
  mitWiki: boolean,
  wikiListe: WikiListen[string] | undefined,
  ohneNummer = 0,
  ausAdn = false,
  ausAnhang = false,
): { herkunft: string; sources: string[] } {
  const erste = liste[0]!
  if (erste.quelle) return guideHerkunft(liste)
  const tvde = TVDE_NACH_NAME.get(erste.sender.toLowerCase())
  const teil = ohneNummer ? ` ${ohneNummer} davon ohne Treffer in der Liste, ohne Folgennummer.` : ''
  const quelleName = ausAdn ? 'den Folgentiteln von ADN' : wikiListe?.url ? wikiListe.seite : 'der Episodenliste der Wikipedia'
  const anhangName = ausAnhang && wikiListe?.anhang ? `, ab Folge ${wikiListe.anhang.ab} aus TMDB` : ''
  const nr = !mitWiki ? '' : ` Folgennummern aus ${quelleName}${anhangName}.${teil}`
  const wikiQuelle = !mitWiki ? [] : ausAdn ? ['https://animationdigitalnetwork.com/de'] : [wikiListe!.url ?? `https://de.wikipedia.org/wiki/${encodeURI(wikiListe!.seite.replace(/ /g, '_'))}`, ...(ausAnhang && wikiListe?.anhang ? [wikiListe.anhang.url] : [])]
  return tvde
    ? {
        herkunft: `Automatisch aus dem TV-Programm von tv.de (${liste.length} Sendungen gesichtet).${nr}`,
        sources: [tvdeSendeplatz(tvde, erste.start, (erste as { kennung?: string }).kennung), ...wikiQuelle],
      }
    : {
        herkunft: `Automatisch aus dem TV-Programm von RTL+ (${liste.length} Sendungen gesichtet).${nr}`,
        sources: ['https://plus.rtl.de/tv-programm', ...wikiQuelle],
      }
}

/** Der Termin einer Gruppe nach Start sortierter Sendungen. */
function tvReleaseAusGruppe(
  liste: TvSendung[],
  nm: Nummerierung,
  wikiListe: WikiListen[string] | undefined,
): Release {
  const { title, mitWiki, sichtungen, observed, zeitJeFolge, ersteDeutsch, ab, n } = nm
  const erste = liste[0]!
  /* Die Uhrzeit nur, wenn alle Sendungen um dieselbe liefen. */
  const zeiten = new Set(sichtungen.map((s) => berlinZeit(s.start)))
  const name = title.titleDe ?? title.titleEn ?? title.titleRomaji ?? erste.titel
  return {
    slug: `auto-${title.id}-tv-${slugTeil(erste.sender)}`,
    titleId: title.id,
    name,
    platform: 'tv',
    sender: erste.sender,
    releaseType: 'weekly',
    schedule: {
      firstEpisodeDate: berlinTag(erste.start),
      /* Eine Uhrzeit für alle, sonst je Folge. */
      ...(zeiten.size === 1 ? { time: [...zeiten][0] } : { zeiten: zeitJeFolge }),
      ...(ab > 1 ? { firstEpisodeNumber: ab } : {}),
      ...sichtungsZahl(n),
      observed,
    },
    tvLetzteSichtung: berlinTag(liste[liste.length - 1]!.start),
    ...(mitWiki ? { folgenBelegt: true } : {}),
    ...(mitWiki && Object.keys(ersteDeutsch).length ? { ersteDeutsch } : {}),
    year: Number(erste.start.slice(0, 4)),
    ...herkunftUndQuellen(liste, mitWiki, wikiListe, nm.ohneNummer, nm.ausAdn, nm.ausAnhang),
    automatisch: true,
  }
}

export function releasesAusTvProgramm(
  sendungen: TvSendung[],
  titles: Map<number, Title>,
  vorhanden: Release[],
  wiki: WikiListen = {},
  nurVollstaendig = false,
): Release[] {
  const teil = (guide: boolean): Release[] => releasesEinerQuelle(sendungen.filter((s) => Boolean(s.quelle) === guide), titles, vorhanden, wiki, nurVollstaendig)
  return einzigeJeSlug(mitGuideTerminen(teil(false), teil(true), (id) => istEinzelfilm(titles.get(id)!)))
}

/** Die Termine aus den Sendungen einer Quellenart (Programmseiten oder TV-Guide). */
function releasesEinerQuelle(
  sendungen: TvSendung[],
  titles: Map<number, Title>,
  vorhanden: Release[],
  wiki: WikiListen,
  nurVollstaendig: boolean,
): Release[] {
  sendungen = einzelsendungenBeiSerien(sendungenZuordnen(sendungen, titles, vorhanden, wiki), titles, wiki).behalten
  const belegt = handStart(vorhanden)
  const gruppen = gruppiereSendungen(ohneHandTage(sendungen, vorhanden), titles, belegt)
  const aus: Release[] = []
  for (const liste of gruppen.values()) {
    liste.sort((a, b) => a.start.localeCompare(b.start))
    /* Nach dem Staffelwechsel zählt die Liste des gemeldeten Titels, sie steht auch als Quelle am Termin (`tv-staffelwechsel.ts`). */
    const wikiListe = wiki[String(liste.find((s) => s.staffelFolge)?.nummernAus ?? liste[0]!.titleId)]
    aus.push(tvReleaseAusGruppe(liste, nummeriereGruppe(liste, titles, belegt, gruppen, wikiListe, nurVollstaendig), wikiListe))
  }
  return einzigeJeSlug(aus)
}

/**
 * Zwei Gruppen können bei demselben Titel landen (die eine über die Staffelverschiebung, die andere unmittelbar) und denselben Slug tragen — Pokémon Reisen bei TOGGO plus
 * am 05.10.2026: zwei Releases, zwei Nummerierungen (aniSearch und TMDB) derselben Sendungen, Folge 6 doppelt. Ein Slug ist die Adresse des Termins; es bleibt der mit mehr
 * beobachteten Folgen, der andere wird gemeldet.
 */
export function einzigeJeSlug(releases: Release[]): Release[] {
  const je = new Map<string, Release>()
  const zahl = (r: Release): number => Object.keys(r.schedule?.observed ?? {}).length
  for (const r of releases) {
    const alt = je.get(r.slug)
    if (!alt) {
      je.set(r.slug, r)
      continue
    }
    warn(`TV-Termine: Slug ${r.slug} doppelt (${zahl(alt)} und ${zahl(r)} Folgen) — es bleibt der mit mehr Folgen`)
    if (zahl(r) > zahl(alt)) je.set(r.slug, r)
  }
  return [...je.values()]
}

/** Höchstanteil des längeren Kerns, den ein Folgentitel in der Liste abweichen darf, damit die Lücke zwischen zwei Nachbarnummern ihn trägt. */
const LUECKE_ANTEIL = 0.2
const LUECKE_MIN_KERN = 10

type SendungNr = { folge?: string; nr?: number }

/** Folgentitel der Liste an der Nummer `n` (in der Zählung der Sendungsnummern: Wikipedia relativ ab der ersten Folge, die übrigen ab 1); nur wenn die Nummer einmal vorkommt. */
function titelBeiNummer(liste: WikiFolge[] | undefined, relativ: boolean, n: number): string | undefined {
  const erste = relativ && liste?.length ? Math.min(...liste.map((f) => f.nr)) : 1
  const treffer = (liste ?? []).filter((f) => f.nr - erste + 1 === n)
  return treffer.length === 1 ? treffer[0]!.dt : undefined
}

/**
 * **Lückenschluss (12.12.2026, Eyeshield 21):** Eine Sendung ohne Nummer, die in der Sendereihenfolge genau zwischen zwei nummerierten steht, deren
 * Nummern sich um 2 unterscheiden (vor ihr n−1, nach ihr n+1), ist Folge n — wenn zugleich eine der Listen des Titels an Nummer n einen Folgentitel führt,
 * der dem Sendetitel bis auf höchstens 20 % des längeren Kerns gleicht (gleiches Zählwort am Ende, `ersatzNummerGilt`). Beides muss stimmen: Lage allein
 * trägt keine Nummer (Wiederholungen und Programmwechsel verschieben sie), Titelähnlichkeit allein wäre die Heuristik, die `aehnlicherKern` bewusst eng hält (2 Zeichen)
 *. Sonst bleibt die Sendung ohne Nummer.
 */
export function lueckeSchliessen<T extends SendungNr>(sendungen: T[], eigene: WikiListen[string] | undefined): T[] {
  if (!eigene) return sendungen
  return sendungen.map((s, i) => {
    const vor = sendungen[i - 1]?.nr
    const nach = sendungen[i + 1]?.nr
    if (!s.folge || s.nr !== undefined || vor === undefined || nach !== vor + 2) return s
    const n = vor + 1
    const kern = folgenKern(s.folge)
    const dt = [titelBeiNummer(eigene.folgen, !eigene.url, n), titelBeiNummer(eigene.ersatz, false, n), titelBeiNummer(eigene.adn, false, n)].find((t) => {
      if (t === undefined) return false
      const k = folgenKern(t)
      const grenze = Math.floor(Math.max(k.length, kern.length) * LUECKE_ANTEIL)
      return Math.min(k.length, kern.length) >= LUECKE_MIN_KERN && editAbstand(k, kern, grenze) <= grenze && ersatzNummerGilt([{ nr: n, dt: t }], n, s.folge!)
    })
    return dt === undefined || sendungen.some((x) => x.nr === n) ? s : { ...s, nr: n }
  })
}
