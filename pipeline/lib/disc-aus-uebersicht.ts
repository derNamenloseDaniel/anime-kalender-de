/**
 * **Disc-Termine aus Monatsübersicht und Verschiebungstabelle** (N186, 28.12.2026). Beide Quellen änderten oder bestätigten nur vorhandene Termine; eine
 * Ausgabe, die nur dort steht, blieb still liegen (Takamine Vol. 3, Strike Witches Staffel 2 Vol. 3, Nukitashi Vol. 2).
 *
 * Hier wird jede Zeile entweder von einem vorhandenen Disc-Termin gedeckt, zu einem neuen Termin oder mit Grund gemeldet. Ein Termin entsteht nur, wenn Titel,
 * Staffel, Verlag und Tag feststehen und **keine** Disc desselben Titels dieselbe Ausgabe sein könnte (`disc-ausgabe-vergleich.ts`). Vorhandenes wird nie
 * geändert. Den Titel sucht derselbe Abgleich wie bei den Claude-Lesungen (`titelUndTeil`). Ohne eigene Produktseite gibt es keinen Termin: Sonst hängte Phase 08
 * ihm die Seite einer anderen Zeile desselben Artikels an (`kaufAusArtikel`), oder die Bestandswache stellte den ganzen Titel zurück.
 */
import type { Quelle, Release, Title } from '../../shared/types.ts'
import { addDays, todayIso } from '../../shared/time.ts'
import { bandZusatz, volNummer } from './anime2you-produktzusatz.ts'
import { discZeile, staffelZusatz } from './anime2you-disc-zeile.ts'
import { ZEILEN_TAGE } from './anime2you-bleibt.ts'
import { nameIndex, titelUndTeil, type NamenIndex } from './anime2you-uebernahme.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { ausgabeAus, vergleicheAusgabe, werkName, type Ausgabe } from './disc-ausgabe-vergleich.ts'
import { verlagAusMarke } from './anime2you-disc-verlag.ts'
import { DISC_UEBERSICHT, type DiscZeile } from './disc-uebersicht.ts'
import { aniSearchTermin } from './disc-anisearch-datum.ts'
import { discIndexLaden, discKaufUrl, type DiscIndex } from './disc-ean.ts'
import type { Verschiebung } from './disc-verschiebungen.ts'
import { autoKennung, quellenName } from './meldungen.ts'
import type { NichtZugeordnet } from './sammel-unzugeordnet.ts'
import { synonymeJeTitel } from './sammel-titel.ts'
import { log } from './util.ts'

/** Slug-Anfang dieser Termine. Der Tag steht nicht im Slug: verschiebt sich die Ausgabe, bleibt der Termin derselbe. */
export const UEBERSICHT_SLUG = 'auto-uebersicht-'
/** Liegt der neue Tag einer Tabelle weiter hinter dem alten, ist das ergänzte Jahr unsicher (die Tabelle nennt keins). */
export const JAHR_SICHER_TAGE = 183

export interface ZeilenArtikel {
  articleUrl: string
  publishedAt: string
  discZeilen?: DiscZeile[]
  verschiebungen?: Verschiebung[]
}

/** Eine Zeile aus Übersicht oder Tabelle in gemeinsamer Form. */
export interface AusgabenZeile {
  titel: string
  tag: string
  url: string
  am: string
  verlag?: string
  kauf?: string
  /** „serie“ oder „film“, nur in der Übersicht. */
  format?: string
  edition?: string
  medium?: string
  jahrUnsicher?: boolean
}

export type Zeilengrund = 'keineDisc' | 'ohneTitel' | 'mehrdeutig' | 'ohneTeil' | 'format' | 'originalton' | 'ohneVerlag' | 'jahrUnsicher' | 'andererTag' | 'ausgabeUnklar' | 'mehrereTage' | 'ohneKaufweg' | 'aniSearchTag'

const GRUND_TEXT: Record<Zeilengrund, string> = {
  keineDisc: 'Die Zeile ist ein leerer Schuber, keine Disc',
  ohneTitel: 'Kein Titel im Bestand mit genau diesem Namen',
  mehrdeutig: 'Der Name passt zu mehreren Titeln: keiner wird geraten',
  ohneTeil: 'Die Zeile nennt eine Staffel, die der Titel nicht trägt: keiner wird geraten',
  format: 'Die Übersicht sagt Film oder Serie, der gefundene Titel ist das andere',
  originalton: 'Die Zeile nennt nur Originalton mit Untertiteln',
  ohneVerlag: 'Kein bekannter deutscher Verlag an der Zeile: deutsche Fassung nicht belegt',
  jahrUnsicher: 'Die Tabelle nennt kein Jahr, und der neue Tag liegt mehr als ein halbes Jahr hinter dem alten',
  andererTag: 'Dieselbe Ausgabe steht mit einem anderen Tag im Kalender',
  ausgabeUnklar: 'Der Kalender führt eine Disc dieses Titels ohne klare Nummer: ob es dieselbe Ausgabe ist, bleibt offen',
  mehrereTage: 'Derselbe Artikel nennt für diese Ausgabe mehrere Tage',
  ohneKaufweg: 'Die Zeile verlinkt keine Produktseite; ein Handeintrag mit buyUrl macht daraus einen Termin',
  aniSearchTag: 'aniSearch nennt für diesen Band einen anderen Tag, und seit wann, ist nicht bekannt',
}

/** Alle Zeilen, jüngster Artikel zuerst. */
function ausgabenZeilen(artikel: ZeilenArtikel[]): AusgabenZeile[] {
  return [...artikel]
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    .flatMap((a) => {
      const kopf = { url: a.articleUrl, am: a.publishedAt }
      const uebersicht = DISC_UEBERSICHT.test(a.articleUrl) ? (a.discZeilen ?? []) : []
      return [
        ...uebersicht.map((z): AusgabenZeile => ({ ...kopf, titel: z.titel, tag: z.datum, verlag: verlagAusMarke(z.label), kauf: z.kauf, format: z.format, edition: z.edition, medium: z.medium })),
        ...(a.verschiebungen ?? []).map((v): AusgabenZeile => ({ ...kopf, titel: v.titel, tag: v.neu, verlag: v.verlag, kauf: v.kauf, jahrUnsicher: v.neu > addDays(v.alt, JAHR_SICHER_TAGE) })),
      ]
    })
}

/** Die Zeile in der Form, die `titelUndTeil` liest; „X (Staffel 2) – Vol. 3“ heißt dort „X – Staffel 2 – Vol. 3“, „(Exklusiv)“ ist nur eine Ausgabe. */
function alsLesung(z: AusgabenZeile): GespeicherterVorschlag {
  const titel = z.titel.replace(/\s*\(Exklusiv\)$/i, '').replace(/\s*\((Staffel \d{1,2})\)/i, ' – $1').replace(/\s+/g, ' ').trim()
  return { titel, zitat: titel, plattform: 'disc', datum: z.tag, folgen: null, artikel: '', quelle: z.url, veroeffentlicht: z.am } as GespeicherterVorschlag
}

const SERIE = new Set(['TV', 'TV_SHORT', 'ONA'])
const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** „Strike Witches – Staffel 2“ ist die eine Serie, die genau „Strike Witches 2“ heißt; `discTitel` lässt sie offen, weil weitere Serien so beginnen. */
function serieMitZahl(kopf: string, staffel: number | undefined, index: NamenIndex): Title | undefined {
  if (!staffel || staffel < 2) return undefined
  const treffer = index.genau.get(glatt(`${kopf} ${staffel}`)) ?? []
  return treffer.length === 1 && SERIE.has(treffer[0]!.format ?? '') ? treffer[0] : undefined
}

const FILM = new Set(['MOVIE', 'SPECIAL', 'OVA'])

/** Passt „film“/„serie“ der Übersicht zum gefundenen Titel? Die Tabellen nennen kein Format. */
const formatPasst = (z: AusgabenZeile, t: Title): boolean =>
  z.format === 'film' ? FILM.has(t.format ?? '') : z.format !== 'serie' || t.format !== 'MOVIE'

interface Zugeordnet {
  z: AusgabenZeile
  t: Title
  a: Ausgabe
  name: string
}

/** Titel und Ausgabe der Zeile, oder warum es keine gibt. */
function zuordnen(z: AusgabenZeile, index: NamenIndex): Zugeordnet | Zeilengrund {
  if (/[–-]\s*(?:sammel)?schuber\b/i.test(z.titel.replace(/\([^)]*\)/g, ''))) return 'keineDisc'
  const v = alsLesung(z)
  const zeile = discZeile(v)
  const treffer = titelUndTeil(v, zeile, z.tag, index)
  const mitZahl = treffer.passt || !zeile ? undefined : serieMitZahl(zeile.kopf, zeile.staffel, index)
  const t = mitZahl ?? treffer.t
  if (typeof t === 'string') return t
  if (!treffer.passt && !mitZahl) return 'ohneTeil'
  if (!formatPasst(z, t)) return 'format'
  if (/\bOmU\b|originalton/i.test(`${z.titel} ${z.edition ?? ''}`)) return 'originalton'
  const a = ausgabeAus(`${v.titel} ${z.edition ?? ''}`)
  const titelName = t.titleDe ?? t.titleEn ?? t.titleRomaji ?? z.titel
  /* „Strike Witches 2“ nennt keine Staffel, aniSearch schon: Ohne das Wort im Namen fände `aniSearchTermin` die Ausgabe nicht. */
  const werk = mitZahl ? `${zeile!.kopf} (Staffel ${zeile!.staffel})` : titelName + staffelZusatz(titelName, zeile?.staffel ?? a.staffel)
  return { z, t, a, name: werk + bandZusatz(v.titel, v.titel) }
}

/** Band und Box einer Ausgabe; Steelbook und Standardausgabe zählen als eine. */
const nummer = (a: Ausgabe): string => `${a.vol ?? ''}|${a.box ?? ''}`

/** Je Ausgabe nur die Zeile des jüngsten Artikels: Nennt ein älterer einen anderen Tag, ist er überholt. */
function jeAusgabeJuengste(zeilen: AusgabenZeile[]): { z: AusgabenZeile; mehrereTage: boolean }[] {
  const gruppen = new Map<string, AusgabenZeile[]>()
  for (const z of zeilen) {
    const a = ausgabeAus(z.titel)
    const k = `${werkName(z.titel)}|${a.staffel ?? 1}|${nummer(a)}`
    gruppen.set(k, [...(gruppen.get(k) ?? []), z])
  }
  return [...gruppen.values()].map((g) => ({ z: g[0]!, mehrereTage: g.some((x) => x.url === g[0]!.url && x.tag !== g[0]!.tag) }))
}

const WORT: Record<string, string> = { gesamtausgabe: 'Gesamtausgabe', 'limited-edition': 'Limited Edition', steelbook: 'Steelbook', sammelschuber: 'Sammelschuber', dvd: 'DVD', 'blu-ray': 'Blu-ray', '4k-blu-ray': '4K-Blu-ray' }

/** „Limited Edition, Sammelschuber, DVD, Blu-ray“: die Marken der Übersicht oder die Klammer der Tabellenzeile; Unbekanntes fällt weg. */
export function ausgabeText(z: Pick<AusgabenZeile, 'titel' | 'edition' | 'medium'>): string | undefined {
  const marken = `${z.edition ?? ''} ${z.medium ?? ''}`.split(' ').flatMap((m) => WORT[m] ?? [])
  return marken.length ? marken.join(', ') : /\(([^()]*)\)\s*$/.exec(z.titel)?.[1]
}

function slugAus(x: Zugeordnet): string {
  const teile = [x.a.vol ? `vol${x.a.vol}` : '', x.a.box ? `box${x.a.box}` : ''].filter(Boolean)
  return [`${UEBERSICHT_SLUG}${autoKennung(x.t.id)}`, ...teile].join('-')
}

function releaseAus(x: Zugeordnet, heute: string): Release {
  const edition = ausgabeText(x.z)
  return {
    slug: slugAus(x),
    titleId: x.t.id,
    name: x.name,
    platform: 'disc',
    releaseType: 'disc',
    publisher: x.z.verlag!,
    ...(edition ? { edition } : {}),
    ...(x.z.kauf ? { buyUrl: x.z.kauf } : {}),
    schedule: { firstEpisodeDate: x.z.tag },
    year: Number(x.z.tag.slice(0, 4)),
    herkunft: 'Automatisch übernommen aus der Disc-Liste von Anime2You.',
    automatisch: true,
    sources: [x.z.url],
    quellen: [{ url: x.z.url, name: quellenName(x.z.url), gesehenAm: heute, sagt: x.z.tag, stand: 'aktuell', ...(volNummer(x.name) ? { ausgabeHinweis: `Vol ${volNummer(x.name)}` } : {}) }],
  }
}

export interface UebersichtErgebnis {
  releases: Release[]
  offen: NichtZugeordnet[]
  /** Jeder Weg mit Zahl; die Werte ohne `gelesen` summieren sich zu `gelesen`. */
  gezaehlt: Record<string, number>
}

export interface UebersichtEingabe {
  artikel: ZeilenArtikel[]
  titel: Title[]
  vorhanden: readonly Release[]
  heute: string
  synonyme?: Map<number, string[]>
  /** EAN und ASIN der Ausgaben: Kaufweg, wenn die Zeile selbst keine Produktseite verlinkt. */
  discIndex?: DiscIndex
  /** Belege früherer Bauten je Slug: Ein Termin, den es schon gab, bleibt, auch wenn aniSearch inzwischen einen anderen Tag nennt. */
  historie?: Record<string, Quelle[]>
}

/**
 * Nennt aniSearch für den Band einen anderen Tag? Bei einem vorhandenen Termin entscheidet `aniSearchDatumAnwenden` über die Erstsichtung; ein neuer hat keine
 * (28.12.2026, Takamine Vol. 3: Tabelle vom 19.12. „19.03.“, aniSearch schon vorher „14.05.“, die Regel nähme den älteren Tag).
 */
function aniSearchWiderspricht(x: Zugeordnet, e: UebersichtEingabe): string | undefined {
  if (!e.discIndex || e.historie?.[slugAus(x)]) return undefined
  const termin = aniSearchTermin({ name: x.name, titleId: x.t.id }, e.discIndex)
  return termin && termin.datum !== x.z.tag && !termin.datum.endsWith('-12-31') ? termin.datum : undefined
}

export function discsAusUebersicht(e: UebersichtEingabe): UebersichtErgebnis {
  const zeilen = ausgabenZeilen(e.artikel)
  const juengste = jeAusgabeJuengste(zeilen)
  const gezaehlt: Record<string, number> = { gelesen: zeilen.length, aeltererArtikel: zeilen.length - juengste.length }
  const offen: NichtZugeordnet[] = []
  const zaehle = (k: string): void => void (gezaehlt[k] = (gezaehlt[k] ?? 0) + 1)
  const melde = (z: AusgabenZeile, g: Zeilengrund, dazu = ''): void => {
    zaehle(g)
    offen.push({ titel: z.titel, artikel: z.url, tag: z.tag, anbieter: ['disc'], quelle: 'Disc-Liste', grund: `${g}: ${GRUND_TEXT[g]}${dazu}` })
  }
  const discs = e.vorhanden.filter((r) => r.releaseType === 'disc')
  const index = nameIndex(e.titel, e.synonyme ?? new Map())
  const grenze = addDays(e.heute, -ZEILEN_TAGE)
  const reihen = new Map<number, Set<number>>()
  for (const t of e.titel) reihen.set(t.franchiseId ?? t.id, (reihen.get(t.franchiseId ?? t.id) ?? new Set()).add(t.id))
  const neu = new Map<string, Zugeordnet>()
  for (const { z, mehrereTage } of juengste) {
    if (z.tag < grenze) {
      zaehle('abgelaufen')
      continue
    }
    /* Zuerst der Bestand: eine gedeckte Zeile braucht keinen Titel („Pokémon – Staffel 14 bis 16“ steht als Handeintrag da). */
    const nachName = vergleicheAusgabe({ name: z.titel, tag: z.tag, a: ausgabeAus(`${z.titel} ${z.edition ?? ''}`) }, discs)
    if (nachName.art === 'gedeckt') {
      zaehle('gedeckt')
      continue
    }
    const x = zuordnen(z, index)
    if (typeof x === 'string') {
      melde(z, x)
      continue
    }
    const stand = vergleicheAusgabe({ name: x.name, tag: z.tag, a: x.a, titleId: x.t.id, reihe: reihen.get(x.t.franchiseId ?? x.t.id) }, discs)
    /* Der Titel ist schon die Staffel: „Strike Witches 2“ und „Strike Witches (Staffel 2)“ sind dieselbe Ausgabe. */
    const k = `${x.t.id}|${nummer(x.a)}`
    const vorher = neu.get(k)
    const aniTag = aniSearchWiderspricht(x, e)
    const kauf = z.kauf ?? (e.discIndex && discKaufUrl({ releaseType: 'disc' }, x.t.id, z.tag, e.discIndex))
    if (stand.art === 'gedeckt') zaehle('gedeckt')
    else if (stand.art !== 'frei') melde(z, stand.art, ` (${stand.mit.name}, ${stand.mit.schedule.firstEpisodeDate})`)
    else if (mehrereTage) melde(z, 'mehrereTage')
    else if (z.jahrUnsicher) melde(z, 'jahrUnsicher')
    else if (!z.verlag) melde(z, 'ohneVerlag')
    else if (vorher && vorher.z.url === z.url && vorher.z.tag !== z.tag) {
      neu.delete(k)
      melde(vorher.z, 'mehrereTage')
      melde(z, 'mehrereTage')
    } else if (vorher) zaehle('aeltererArtikel')
    else if (!kauf) melde(z, 'ohneKaufweg')
    else if (aniTag) melde(z, 'aniSearchTag', ` (${aniTag})`)
    else neu.set(k, { ...x, z: { ...z, kauf } })
  }
  const releases = [...neu.values()].map((x) => releaseAus(x, e.heute))
  gezaehlt.neu = releases.length
  return { releases, offen, gezaehlt }
}

/** Die Zeile für das Bauprotokoll, auch bei 0: ein stiller Verwurf fiele sonst nicht auf. */
export const uebersichtZeile = (e: UebersichtErgebnis): string =>
  `${e.releases.length} Disc-Termine aus Übersichten und Verschiebungstabellen${e.releases.length ? `: ${e.releases.map((r) => `${r.name} (${r.schedule.firstEpisodeDate})`).join(', ')}` : ''} — ${Object.entries(e.gezaehlt).map(([k, n]) => `${k} ${n}`).join(', ')}`

/** Der Aufruf im Bau (Phase 08): hängt die neuen Termine an `releases`, protokolliert die Zahlen und gibt die offenen Zeilen für `nicht-zugeordnet.json` zurück. */
export function discsAusListenImBau(releases: Release[], titles: ReadonlyMap<number, Title>, artikel: ZeilenArtikel[], historie: Record<string, Quelle[]>): NichtZugeordnet[] {
  const e = discsAusUebersicht({
    artikel,
    titel: [...titles.values()],
    vorhanden: releases,
    heute: todayIso(),
    synonyme: synonymeJeTitel([...titles.keys()]),
    discIndex: discIndexLaden(),
    historie,
  })
  log(uebersichtZeile(e))
  releases.push(...e.releases)
  return e.offen
}
