/**
 * **Sammelartikel lesen: die Monats-Neuzugänge der Anbieter** (Daniel, 02.10.2026: „ich will nicht
 * dass wir irgendwas verpassen").
 *
 * Die Übernahme aus Anime2You (`releasesAus`) liest nur Überschriften — „Netflix: Alle
 * Anime-Neuzugänge im Oktober 2026" nennt keinen Titel und fiel durch. Im Artikel steht aber je
 * Titel eine feste Vorlage:
 *
 *   1. Oktober: »The Ramparts of Ice« – Staffel 2 (Simulcast)
 *   Simulcast: Jeden Donnerstag
 *   Sprache: Deutsch, Japanisch (UT)
 *   Stream: Netflix
 *
 * ADN-Artikel führen dazu eine Kurzliste „Ab 08.10.: »86 EIGHTY-SIX« (Dub + Sub)". Weitergegeben
 * wird **nur, was deutschen Ton nennt oder die Sprache offen lässt** — ein OmU-Simulcast ist kein deutscher Termin, und
 * „Deutsche Synchronisation noch nicht bestätigt" heißt genau das.
 */
import type { Vorschlag } from './meldungen.ts'
import { addDays, weekdayIndex } from '../../shared/time.ts'
import { fuegeErsteFolgenAn } from './sammel-erste-folgen.ts'
import { mitTakt, wochentaktVermerke } from './sammel-takt.ts'
import { deutschTerminOffen } from './deutsch-termin-offen.ts'
import { istKalenderTag, jahrOhneAngabe } from './kalender-tag.ts'
import { folgenbereichDesEintrags } from './folgenbereich-meldung.ts'
import { anbieterDerZeile, istBeigabe, kompletteFolgen } from './sammel-zeile.ts'

export interface SammelEintrag {
  titel: string
  /** Was hinter dem Titel steht: „Staffel 2", „Part 1", „Sonderfolgen". */
  zusatz?: string
  /** ISO-Datum des Starts, wo der Artikel einen Tag nennt. */
  datum?: string
  /** Wöchentlicher Simulcast oder ausdrücklich „wöchentlich“ (`lib/sammel-takt.ts`). */
  woechentlich?: boolean
  /** „Episoden: 13 (komplett)" — alle Folgen an einem Tag. */
  folgen?: number
  /** „Die ersten N Folgen sind ab sofort auf Deutsch“ — nur Folge 1–N (`lib/sammel-erste-folgen.ts`), oder „Episoden: 3 von 12“ (`lib/sammel-takt.ts`); schließt `folgen` und den Wochentakt aus. */
  erste?: number
  /** true, wenn `datum` nur der Meldetag („Ab sofort bei Netflix:“) oder der letzte Wochentag davor ist, kein genannter Starttag. */
  datumGeschaetzt?: boolean
  deutsch: boolean
  /** „Sprache: unbekannt“: Die Quelle lässt den Ton offen, das ist kein „nur Untertitel“ (GROTESQQQUE, Netflix, 19.11.2026). Der Tag wird ein Termin mit offener Sprache. */
  spracheOffen?: true
  /** „Sprache: Japanisch (UT)“ oder Kopf „(OmU)“: ausdrücklich nur Untertitel (`lib/nur-untertitel-gemeldet.ts`). */
  nurUntertitel?: true
  /** „Deutsch (Termin offen)“: deutsche Fassung zugesagt, `datum` ist aber nur der Start mit Untertiteln (`lib/deutsch-termin-offen.ts`). */
  terminOffen?: true
  /** „Laufzeit: 107 Minuten“ statt „Episoden:“: Der Eintrag ist ein Film. */
  film?: true
  /** „Hinweis: Rückkehr ins Programm“: Der Anbieter führte den Titel schon einmal. */
  rueckkehr?: true
  /** Die Anbieter laut „Stream:" — im Klartext. */
  stream: string[]
  /** Die im Artikel verlinkte Amazon-Seite dieses Titels (`/dp/<ASIN>`), wenn es genau eine ist. */
  seite?: string
}

/**
 * Überschriften der Anbieter-Sammelartikel: „Netflix: Alle Anime-Neuzugänge im Oktober 2026" u. ä., auch ohne das Wort „Neuzugänge“: „Zwei Anime-Klassiker ab sofort
 * bei aniverse verfügbar“, „13 Anime-Filme ab sofort kostenlos auf Joyn verfügbar“ (sechs solche Artikel vom 01.12.2026 bis 01.01.2027 las niemand ganz).
 */
export const ANBIETER_SAMMELARTIKEL = /Anime-(?:Filme|Klassiker|Titel|Serien|Fortsetzungen)\b.{0,20}\bab sofort\b|Disney\+.{0,60}(?:ergänzt|und mehr|weitere)|Neuzugänge|Neuzugang|Katalogtitel|Simulcasts (?:und|für)|neue (?:Herbst|Winter|Frühlings|Sommer)-Simulcasts|Simulcast-Lizenzen/i

/** Artikel-HTML → Text mit einer Zeile je Absatz, Listenpunkt und Umbruch — die Vorlage ist zeilenweise. */
export function artikelZeilen(html: string): string {
  const start = html.indexOf('<article')
  const ende = html.indexOf('</article>')
  return (start >= 0 && ende > start ? html.slice(start, ende) : html)
    .replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ')
    .replace(/<(?:br|\/p|\/li|\/h\d|\/tr|\/td)[^>]*>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .replace(/&#8211;/g, '–')
    .replace(/&#187;/g, '»')
    .replace(/&#171;/g, '«')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/[ \t]+/g, ' ')
}

/**
 * Hängt je Eintrag die verlinkte Amazon-Seite an: der Abschnitt unter der Zwischenüberschrift mit »Titel« (und Zusatz) nennt
 * genau eine Kennung. Zwei Kennungen oder keine: kein Feld, die Prüfung sucht dann selbst.
 */
export function mitPrimeSeiten(eintraege: SammelEintrag[], html: string): SammelEintrag[] {
  const bloecke = html.split(/(?=<h[234][\s>])/).slice(1).map((b) => ({
    kopf: artikelZeilen(b.slice(0, b.indexOf('</h') + 5)).trim(),
    seiten: new Set([...b.matchAll(/href="https:\/\/www\.amazon\.de\/(?:[^"]*\/)?(?:dp|detail)\/([A-Z0-9]{10,26})/g)].map((m) => m[1]!)),
  }))
  return eintraege.map((e) => {
    const passend = bloecke.filter((b) => {
      const k = /»(.+?)«\s*(?:(?:[–-]\s*|(?=\+))([^()]+?))?\s*(?:\(|$)/.exec(b.kopf)
      return k?.[1]?.trim() === e.titel && (k[2]?.trim() ?? '') === (e.zusatz ?? '')
    })
    const seiten = new Set(passend.flatMap((b) => [...b.seiten]))
    return seiten.size === 1 ? { ...e, seite: `https://www.amazon.de/dp/${[...seiten][0]}` } : e
  })
}

const MONATE: Record<string, number> = {
  januar: 1,
  februar: 2,
  märz: 3,
  april: 4,
  mai: 5,
  juni: 6,
  juli: 7,
  august: 8,
  september: 9,
  oktober: 10,
  november: 11,
  dezember: 12,
}
const KOPF =
  /^\s*(?:Ab\s+)?(?:(\d{1,2})\.\s*(?:([A-Za-zÄÖÜäöü]+)|(\d{1,2})\.)|(?:Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)|sofort):\s*»(.+?)«\s*(?:(?:[–-]\s*|(?=\+))([^()]+?))?\s*(?:\(([^()]+)\))?\s*$/

function iso(tag: number, monat: number, veroeffentlicht: string): string | undefined {
  const jahr = jahrOhneAngabe(monat, veroeffentlicht)
  if (!istKalenderTag(jahr, monat, tag)) return undefined
  return `${jahr}-${String(monat).padStart(2, '0')}-${String(tag).padStart(2, '0')}`
}

interface Kopf {
  tag?: number
  monat?: number
  abSofort: boolean
  titel: string
  zusatz?: string
  klammer?: string
}

/**
 * „Rückkehr ins Programm“ (aniverse), „… aus dem Crunchyroll-Katalog entfernt und sind nun wieder verfügbar“, „Die Serie war zuvor schon einmal verfügbar“ (Prime Video) und
 * „Die Staffel war in der Vergangenheit bereits verfügbar …“ (Netflix): alle Formen in 108 Sammelartikeln, gelesen am 02.01.2027. „Der Originalton war zuvor bereits verfügbar“ ist keine.
 */
const RUECKKEHR = /^Rückkehr ins Programm|\bentfernt\b.*\bwieder verfügbar\b|^Die (?:Serie|Staffel) war (?:zuvor schon einmal|in der Vergangenheit bereits) verfügbar/i
/** Überschrift der Titelliste eines Artikels, der nur schon Verfügbares nennt. „Neu bei Prime Video:“ fehlte, 17 Zeilen aus sechs Artikeln blieben ohne Tag (10.10.2026 bis 01.01.2027). */
const AB_SOFORT_LISTE = /^(?:Ab sofort(?:\s[^»]{0,40})?|Neu bei [^»:]{2,30}):$/i
/** Eintragsfelder unter der Kopfzeile. */
const FELD = /^(Simulcast|Episoden|Sprache|Stream|Hinweis|Start|Laufzeit|Synchro-Termin):\s*(.+)$/
/** Kopfzeile ohne Tag: nur „»Titel« – Zusatz“ — sie zählt erst, wenn gleich darunter ein Feld folgt (die Titelliste oben im Artikel hat keins). */
const KOPF_OHNE_TAG = /^»(.+?)«\s*(?:(?:[–-]\s*|(?=\+))([^()]+?))?\s*(?:\(([^()]+)\))?\s*$/

/** Erkennt die Kopfzeile eines Eintrags („1. Oktober: »Titel« – Staffel 2 (Simulcast)“ oder ohne Tag, dann mit Feld darunter). */
function liesKopf(zeilen: string[], i: number): Kopf | undefined {
  const zeile = zeilen[i]!
  const k = KOPF.exec(zeile)
  if (!k) {
    const o = KOPF_OHNE_TAG.exec(zeile)
    if (!o || !FELD.test(zeilen[i + 1] ?? '')) return undefined
    return { abSofort: false, titel: o[1]!.trim(), ...(o[2]?.trim() ? { zusatz: o[2].trim() } : {}), ...(o[3] ? { klammer: o[3] } : {}) }
  }
  const monat = k[2] ? MONATE[k[2].toLowerCase()] : k[3] ? Number(k[3]) : undefined
  return {
    ...(k[1] ? { tag: Number(k[1]) } : {}),
    ...(monat ? { monat } : {}),
    abSofort: !k[1] && /^\s*Ab\s+sofort:/i.test(zeile),
    titel: k[4]!.trim(),
    ...(k[5]?.trim() ? { zusatz: k[5].trim() } : {}),
    ...(k[6] ? { klammer: k[6] } : {}),
  }
}

const WOCHENTAG: Record<string, number> = { montag: 0, dienstag: 1, mittwoch: 2, donnerstag: 3, freitag: 4, samstag: 5, sonntag: 6 }
/** „unbekannt“, „Noch nicht bekannt“ (Anime2You, 20 Zeilen vom 27.10. bis 25.12.2026). */
const SPRACHE_UNBEKANNT = /^(?:noch )?(?:unbekannt|nicht bekannt|offen)(?!\p{L})/iu
const NUR_UT = /\(UT\)|\bOmU\b/i

const pad = (n: number | string): string => String(n).padStart(2, '0')

/**
 * Starttag eines Eintrags, dessen Kopfzeile keinen nennt (Artikel „… ab sofort auf Netflix verfügbar“, 10.10.2026: „Start: 4. Oktober 2026“
 * oder gar kein Tag). Ohne Starttag gilt unter einer „Ab sofort …:“-Liste der Meldetag; bei „Jeden Sonntag“ und genau einer verfügbaren Folge
 * der letzte Sonntag bis zum Meldetag. Mehrere Folgen auf einmal lassen den ersten Tag offen — dann kein Datum, nie ein geratenes.
 */
function startOhneKopfTag(feld: { start?: string; simulcast?: string; episoden?: string; bleibt?: boolean }, abSofortListe: boolean, veroeffentlicht: string): Pick<SammelEintrag, 'datum' | 'datumGeschaetzt'> {
  const d = feld.start ? /^(\d{1,2})\.\s*([A-Za-zÄÖÜäöü]+)(?:\s+(\d{4}))?/.exec(feld.start) : null
  const monat = d ? MONATE[d[2]!.toLowerCase()] : undefined
  /* „Start: 3. Oktober“ ohne Jahr: das Jahr der Meldung (`iso`), als geschätzt. */
  if (d && monat) {
    /* Ein Starttag, den es im Kalender nicht gibt („Start: 31. April“), ist kein Starttag: nichts geraten, auch nicht der Meldetag. */
    if (d[3]) return istKalenderTag(Number(d[3]), monat, Number(d[1])) ? { datum: `${d[3]}-${pad(monat)}-${pad(d[1]!)}` } : {}
    const datum = iso(Number(d[1]), monat, veroeffentlicht)
    return datum ? { datum, datumGeschaetzt: true } : {}
  }
  /* „Serie sollte am 30. September entfernt werden“: sie war schon da, der Meldetag wäre kein Start. */
  if (!abSofortListe || feld.bleibt) return {}
  const tag = veroeffentlicht.slice(0, 10)
  const wochentag = /Jeden\s+(\p{L}+(?:tag|woch))/iu.exec(feld.simulcast ?? '')?.[1]?.toLowerCase()
  if (wochentag === undefined || WOCHENTAG[wochentag] === undefined) return { datum: tag, datumGeschaetzt: true }
  if (!/^1(?:\s+von\s+\d+)?(?:\s+verfügbar)?$/.test(feld.episoden ?? '')) return {}
  return { datum: addDays(tag, -((weekdayIndex(tag) - WOCHENTAG[wochentag] + 7) % 7)), datumGeschaetzt: true }
}

/** Liest die Einträge eines Sammelartikels; die ausführliche Fassung eines Titels schlägt die Kurzliste. */
export function leseSammelartikel(text: string, veroeffentlicht: string): SammelEintrag[] {
  const zeilen = text.split('\n').map((z) => z.trim()).filter(Boolean)
  const nachTitel = new Map<string, SammelEintrag & { felder: number }>()
  const vermerke = wochentaktVermerke(zeilen)
  const abSofortListe = zeilen.some((z) => AB_SOFORT_LISTE.test(z))
  for (let i = 0; i < zeilen.length; i++) {
    const k = liesKopf(zeilen, i)
    if (!k) continue
    const kopfDatum = k.tag && k.monat ? iso(k.tag, k.monat, veroeffentlicht) : undefined
    const e: SammelEintrag & { felder: number } = {
      titel: k.titel,
      ...(k.zusatz ? { zusatz: k.zusatz } : {}),
      ...(kopfDatum ? { datum: kopfDatum } : {}),
      /* „Ab sofort: »Tokyo Revengers …«" (Disney+, 02.10.2026): der Tag der Meldung. */
      ...(k.abSofort ? { datum: veroeffentlicht.slice(0, 10) } : {}),
      deutsch: /\b(Dub|Synchro)\b/i.test(k.klammer ?? ''),
      woechentlich: /simulcast/i.test(k.klammer ?? ''),
      stream: [],
      felder: 0,
    }
    const feld: { start?: string; simulcast?: string; episoden?: string; bleibt?: boolean; hinweise: string[]; sprache?: string } = { hinweise: [] }
    for (let j = i + 1; j < zeilen.length && !liesKopf(zeilen, j); j++) {
      const z = zeilen[j]!
      const f = FELD.exec(z)
      if (!f) continue
      e.felder++
      if (f[1] === 'Start') feld.start = f[2]
      if (f[1] === 'Laufzeit') e.film = true
      if (f[1] === 'Simulcast') {
        e.woechentlich = true
        feld.simulcast = f[2]
      }
      if (f[1] === 'Episoden') {
        feld.episoden = f[2]
        const n = kompletteFolgen(f[2]!)
        if (n) e.folgen = n
      }
      if (f[1] === 'Sprache') {
        feld.sprache = f[2]
        e.deutsch = /\bDeutsch\b/.test(f[2]!)
      }
      if (f[1] === 'Hinweis') feld.hinweise.push(f[2]!)
      if (f[1] === 'Synchro-Termin') feld.hinweise.push(f[0])
      if (f[1] === 'Hinweis' && /entfernt werden/i.test(f[2]!)) feld.bleibt = true
      if (f[1] === 'Hinweis' && RUECKKEHR.test(f[2]!)) e.rueckkehr = true
      if (f[1] === 'Hinweis' && /Synchronisation noch nicht bestätigt/i.test(f[2]!)) e.deutsch = false
      if (f[1] === 'Stream') e.stream = anbieterDerZeile(f[2]!)
    }
    /* Kopfzeile „… (OmU)“: neu ist nur die Untertitelfassung; „Sprache: Deutsch, …“ meint den schon vorhandenen Ton (Conan 1–150 und 151–235). */
    const nurOmu = /^\s*OmU\s*$/i.test(k.klammer ?? '')
    if (nurOmu) e.deutsch = false
    if (!nurOmu && SPRACHE_UNBEKANNT.test(feld.sprache ?? '')) e.spracheOffen = true
    if (nurOmu || (!e.deutsch && NUR_UT.test(feld.sprache ?? ''))) e.nurUntertitel = true
    if (e.deutsch && deutschTerminOffen([k.klammer ?? '', feld.sprache ?? '', ...feld.hinweise].join('\n'))) e.terminOffen = true
    if (!e.datum) Object.assign(e, startOhneKopfTag(feld, abSofortListe, veroeffentlicht))
    const schluessel = `${e.titel}|${e.zusatz ?? ''}`
    const alt = nachTitel.get(schluessel)
    if (!alt || e.felder > alt.felder) nachTitel.set(schluessel, { ...mitTakt(e, feld, vermerke), ...(alt && !e.datum && alt.datum ? { datum: alt.datum } : {}) })
  }
  const liste = [...nachTitel.values()].map(({ felder: _f, ...e }) => e)
  return fuegeErsteFolgenAn(liste, zeilen, zeilen.map((_, i) => liesKopf(zeilen, i)), veroeffentlicht, Object.keys(ANBIETER))
}

const ANBIETER: Record<string, string> = {
  netflix: 'netflix',
  adn: 'adn',
  crunchyroll: 'crunchyroll',
  'prime video': 'primevideo',
  aniverse: 'primevideo',
  'disney+': 'disneyplus',
  joyn: 'joyn',
  'rtl+': 'rtlplus',
}

/**
 * Zusätze, die keine einzelne Staffel benennen — dort wäre jede Zuordnung geraten: „Sonderfolgen"
 * (My Happy Marriage landete so an Staffel 1), „Staffel 1 und 2" (MHA Vigilantes landete am
 * Haupt-MHA), „Part 1 und 2". Ein einzelnes „Part N“ gehört nicht hierher (`EINZELNER_PART`).
 */
const UNKLARER_TEIL = /sonderfolge|special|ova|oad|film|movie|part|teil|\bund\b|\+|episode\s*\d+\s*bis/i
/** Genau „Part N“/„Teil N“: den Teil entscheidet `releasesAus` am Namen (`teil-hinweis.ts`); findet er keinen, steht die Zeile in `nicht-zugeordnet.json`, statt hier still zu fallen (Berserk Part 2, 26.11.2026). */
const EINZELNER_PART = /^\s*(?:part|teil)\s*0*\d{1,2}\s*$/i

/** Alle gelesenen Sammelartikel als einzelne Vorschläge; der Anbieter der Überschrift gilt, wo der Eintrag keinen nennt. */
export function vorschlaegeAusAllenSammelartikeln(vorschlaege: Vorschlag[]): Vorschlag[] {
  return vorschlaege.flatMap((p) => {
    if (!p.sammel?.length) return []
    return vorschlaegeAusSammelartikel({ url: p.articleUrl, publishedAt: p.publishedAt }, p.sammel, anbieterDesSammelartikels(p), p.platforms?.includes('aniverse') ? 'Aniverse' : undefined)
  })
}

/** Der eine Anbieter der Überschrift eines Sammelartikels (Aniverse zählt als Prime Video); nennt sie mehrere oder keinen: `undefined`. */
export function anbieterDesSammelartikels(p: Pick<Vorschlag, 'platforms'>): string | undefined {
  const anbieter = [...new Set((p.platforms ?? []).map((x) => (x === 'aniverse' ? 'primevideo' : x)))]
  return anbieter.length === 1 ? anbieter[0] : undefined
}

export type SammelVerwurf = 'kein deutscher Ton' | 'deutscher Termin offen' | 'kein Starttag' | 'Staffel unklar' | 'kein Anbieter'

/** Warum ein Eintrag kein Vorschlag wird — oder `undefined`, wenn er einer wird. Eine Quelle für Übernahme und Protokoll. */
export function sammelVerwurf(e: SammelEintrag, anbieterDesArtikels?: string): SammelVerwurf | undefined {
  if (!e.deutsch && !e.spracheOffen) return 'kein deutscher Ton'
  if (e.terminOffen) return 'deutscher Termin offen'
  if (!e.datum) return 'kein Starttag'
  if (e.zusatz && UNKLARER_TEIL.test(e.zusatz) && !EINZELNER_PART.test(e.zusatz) && !istBeigabe(e.zusatz) && !folgenbereichDesEintrags(e)) return 'Staffel unklar'
  return sammelAnbieter(e, anbieterDesArtikels).length ? undefined : 'kein Anbieter'
}

/**
 * **Nennt ein Eintrag Prime Video und Crunchyroll nebeneinander, ist Prime der Crunchyroll-Kanal** (Daniel, 11.10.2026,
 * „Reborn as a Space Mercenary": Amazon führt ihn als Kanal-Titel). Crunchyrolls Mitteilung „Stream: Prime Video,
 * Crunchyroll" meint den Kanal; ohne die Kennung hieß und zählte die Pille wie ein Prime-eigener Titel.
 * **„Stream: aniverse“ ist der Kanal Aniverse** (28.12.2026, Trinity Blood stand als „Neu bei Prime Video“): `ANBIETER` macht daraus Prime Video,
 * und der Streaming-Guide nennt Aniverse nur am Eintrag, nicht in der Überschrift. Steht Prime Video selbst daneben, bleibt der Kanal offen.
 */
export function kanalDesEintrags(e: Pick<SammelEintrag, 'stream'>): string | undefined {
  const anbieter = e.stream.map(anbieterKern)
  if (anbieter.includes('prime video')) return anbieter.includes('crunchyroll') ? 'Crunchyroll' : undefined
  return anbieter.includes('aniverse') ? 'Aniverse' : undefined
}

/**
 * Nennt der Eintrag selbst Anbieter (`stream` nicht leer), gilt nur, was davon in `ANBIETER` bekannt ist: die Überschrift ist
 * dann kein Ersatz („Streaming-Guide … Netflix und Co.“, Tokyo Godfathers nur „ZDF-Mediathek“ → fälschlich Netflix, 14.12.2026).
 * Bleibt nichts, greift „kein Anbieter“. Die Überschrift gilt nur für Einträge ganz ohne Anbieterangabe.
 */
export const sammelAnbieter = (e: SammelEintrag, anbieterDesArtikels?: string): string[] =>
  [...new Set((e.stream.length ? e.stream.map((s) => ANBIETER[anbieterKern(s)]) : [anbieterDesArtikels]).filter((p): p is string => Boolean(p)))]

/**
 * Der Anbietername ohne einen Klammerzusatz am Ende („Joyn (ab circa 22:30 Uhr)“ → „joyn“), kleingeschrieben. Nur ein Zusatz
 * in Klammern ganz am Ende fällt weg; der Rest muss danach exakt ein Schlüssel von `ANBIETER` sein — kein `includes`/`startsWith`,
 * sonst griffe „Prime Video Channel XY“ auf Prime Video.
 */
function anbieterKern(s: string): string {
  return s.replace(/\s*\([^()]*\)\s*$/, '').trim().toLowerCase()
}

/** Zählt je Grund, wie viele Einträge eines Sammelartikels nicht übernommen werden (fürs Laufprotokoll). */
export function zaehleSammelVerwurf(eintraege: SammelEintrag[], anbieterDesArtikels?: string): Partial<Record<SammelVerwurf, number>> {
  const zaehler: Partial<Record<SammelVerwurf, number>> = {}
  for (const e of eintraege) {
    const grund = sammelVerwurf(e, anbieterDesArtikels)
    if (grund) zaehler[grund] = (zaehler[grund] ?? 0) + 1
  }
  return zaehler
}

/**
 * Macht aus den Einträgen eines Sammelartikels mit deutschem Ton oder offener Sprache Vorschläge für `releasesAus` — dieselbe
 * Titel- und Staffelzuordnung wie bei einer Einzelmeldung („»Blue Box« – Staffel 2").
 */
export function vorschlaegeAusSammelartikel(
  artikel: { url: string; publishedAt: string },
  eintraege: SammelEintrag[],
  anbieterDesArtikels?: string,
  kanal?: string,
): Vorschlag[] {
  const raus: Vorschlag[] = []
  for (const e of eintraege) {
    if (sammelVerwurf(e, anbieterDesArtikels)) continue
    const kanalDesVorschlags = kanal ?? kanalDesEintrags(e)
    raus.push({
      /* „X + OVA“: der Termin gilt dem Werk X; das Beiwerk steht auf `nicht-zugeordnet.json` (`beigabenOffen`). */
      articleTitle: `»${e.titel}«${e.zusatz && !istBeigabe(e.zusatz) ? ` – ${e.zusatz}` : ''}`,
      articleUrl: artikel.url,
      publishedAt: artikel.publishedAt,
      category: 'streaming',
      platforms: sammelAnbieter(e, anbieterDesArtikels),
      dates: [{ iso: e.datum, context: 'Sammelartikel', ...(e.datumGeschaetzt ? { geschaetzt: true } : {}) }],
      dub: e.deutsch ? 'zugesagt' : 'offen',
      ...(e.folgen ? { folgen: e.folgen } : {}),
      ...(e.erste ? { ersteFolgen: e.erste } : {}),
      ...(folgenbereichDesEintrags(e) ? { folgenBereich: folgenbereichDesEintrags(e) } : {}),
      /* Ausdrücklich auch `false`: Ein Eintrag ohne „Simulcast“-Zeile ist kein Wochenstart (`zeitplanAusVorschlag`). */
      woechentlich: Boolean(e.woechentlich),
      ...(kanalDesVorschlags ? { kanal: kanalDesVorschlags } : {}),
      ...(e.rueckkehr ? { rueckkehr: true as const } : {}),
      ...(e.film ? { film: true as const } : {}),
      ...(e.seite ? { seite: e.seite } : {}),
    })
  }
  return raus
}

/**
 * Muss ein gespeicherter Sammelartikel erneut gelesen werden? Nie gelesen: ja. Ein junger (45 Tage) mit Einträgen alle drei Tage
 * („Wir aktualisieren diese Liste“), leer gelesen höchstens einmal am Tag — Ankündigungen ohne Liste bleiben legitim leer.
 */
export function sammelFaellig(p: { publishedAt: string; sammelGelesen?: string; sammel?: unknown[] }, heute: string): boolean {
  if (!p.sammelGelesen) return true
  return p.publishedAt >= addDays(heute, -45) && p.sammelGelesen <= addDays(heute, p.sammel?.length ? -3 : -1)
}
