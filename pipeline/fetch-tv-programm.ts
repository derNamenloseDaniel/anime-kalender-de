/**
 * **Was heute im Fernsehen läuft — aus dem Programm von RTL+.**
 *
 * Anlass (16.09.2026): Dragon Ball DAIMA lief ab dem 28.08. täglich bei TOGGO
 * plus, und der Kalender wusste davon nichts. Daniel: „tägliche tv releases
 * sind ein paradebeispiel für eine notwendige erweiterung der webseite".
 *
 * **Warum diese Quelle.** Die Recherche vom selben Abend (status.md, „Quellen
 * für deutsche TV-Sendetermine") hat fernsehserien.de, TVmaze, ARD/KiKA, Joyn
 * und iptv-org verworfen. `plus.rtl.de/tv-programm` erlaubt das Auslesen
 * (robots `Allow: /`), die AGB schließen nur **kommerzielles** Text- und
 * Data-Mining aus — und diese Seite ist laut Impressum ein nicht kommerzielles
 * Fan-Projekt ohne Werbung. Abgedeckt sind die Sender der RTL-Gruppe, darunter
 * TOGGO plus, Super RTL und RTLZWEI; **nur der laufende Tag**, deshalb läuft der
 * Abruf täglich und sammelt.
 *
 * Die Seite trägt das Programm als eingebettetes JSON: je Sendung Beginn, Ende,
 * Titel, Folgentitel und eine Kennung `rtlde_<sender>+<nr>+<tag>` (base64).
 *
 * Zugeordnet wird nur, was **wörtlich** einem Titel des Bestands entspricht
 * (deutscher, englischer oder Original-Name, aniSearch-Synonyme), mit einer
 * einzigen erlaubten Endung „: Die Serie" — „Pokémon Horizonte: Die Serie" ist
 * „Pokémon Horizonte". Ein Namensteil genügt nicht (CLAUDE.md, Reihenkopf).
 *
 * Ergebnis: `data/tv-programm.json`, je Sendung ein Eintrag, 120 Tage lang.
 *
 * Aufruf: npx tsx pipeline/fetch-tv-programm.ts [--trocken]
 */
import type { Title } from '../shared/types.ts'
import { log, readJson, warn, writeJson } from './lib/util.ts'
import { recordSource } from './lib/health.ts'
import { todayIso } from '../shared/time.ts'
import { meldeAnClaude } from './lib/meldung.ts'
import { senderGelesenNeu, senderMeldung, stilleSender, stilleSenderZeilen, type SenderTage } from './lib/tv-sender-wache.ts'
import { istKalenderTag } from './lib/kalender-tag.ts'
import { guidesLesen, type GuideStand } from './lib/tv-guide-abruf.ts'

const DATEI = 'data/tv-programm.json'
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0 Safari/537.36'
const TROCKEN = process.argv.includes('--trocken')

/** Sendernamen, wie der Kalender sie zeigt. Unbekannte Kürzel bleiben sichtbar statt geraten. */
export const SENDER: Record<string, string> = {
  rtl: 'RTL',
  vox: 'VOX',
  rtlzwei: 'RTLZWEI',
  nitro: 'NITRO',
  ntv: 'ntv',
  rtlup: 'RTLup',
  voxup: 'VOXup',
  super_rtl: 'Super RTL',
  toggo_plus: 'TOGGO plus',
  now: 'NOW',
}

export interface TvSendung {
  titleId: number
  titel: string
  folge?: string
  sender: string
  start: string
  ende: string
  gesehenAm: string
  /** Nur im Bau gesetzt (`sendungNeuZuordnen`): der Titel, dessen Liste die Folge zählt, wenn der Vorspann die Sendung einem Geschwister zugeordnet hat. */
  nummernAus?: number
  /** Nur im Bau gesetzt (`sendungenHalten`): `sendungNeuZuordnen` hängt die Sendung nicht um, sie bleibt bei ihrer Kennung (Folgen vor der Zielstaffel ohne Beleg); auch jede Sendung, die `sendungenJeStaffel` schon verteilt hat. */
  bleibt?: boolean
  /** Die Folge in Staffelzählung: aus dem TV-Guide gelesen, oder im Bau (`sendungenJeStaffel`) aus der Liste von `nummernAus`. */
  staffelFolge?: number
  /** Nur bei Sendungen aus einem TV-Guide von Anime2You: die Adresse des Guides. */
  quelle?: string
}

/** Vergleichbare Form eines Namens. */
export const namensKern = (s: string | undefined | null): string =>
  String(s ?? '')
    .toLowerCase()
    .normalize('NFKD')
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()

/** Löst die JSON-Maskierung eines Literals auf (`/` → `/`); ein kaputtes Literal bleibt, wie es ist. */
export function literalDekodieren(roh: string): string {
  try {
    return JSON.parse(`"${roh}"`) as string
  } catch {
    return roh
  }
}

const MASKIERT = /\\u[0-9a-fA-F]{4}/

/** Heilt Einträge, die vor der Dekodierung (#5419) maskiert gespeichert wurden und nie wieder von der Seite kommen (120 Tage im Bestand); liefert die Zahl geheilter Einträge. */
export function bestandEntmaskieren(bestand: Record<string, { titel: string; folge?: string }>): number {
  let geheilt = 0
  for (const s of Object.values(bestand)) {
    const titel = MASKIERT.test(s.titel) ? literalDekodieren(s.titel) : s.titel
    const folge = s.folge && MASKIERT.test(s.folge) ? literalDekodieren(s.folge) : s.folge
    if (titel === s.titel && folge === s.folge) continue
    s.titel = titel
    if (folge !== undefined) s.folge = folge
    geheilt++
  }
  return geheilt
}

/** Liest die Sendungen aus der Seite. Reine Funktion — `check-logic.ts` prüft sie. */
export function sendungenAusSeite(html: string): { start: string; ende: string; titel: string; folge?: string; kennung: string }[] {
  const s = html.replace(/\\"/g, '"')
  const re =
    /\{"start":\{"date":"([^"]+)"[^}]*\},"end":\{"date":"([^"]+)"[^}]*\},"title":"((?:[^"\\]|\\.)*)","extraTitle":(null|"(?:[^"\\]|\\.)*")[\s\S]{0,300}?"value_modal":\{"id":"([^"]+)"/g
  const aus = []
  for (const m of s.matchAll(re)) {
    const kennung = Buffer.from(m[5]!, 'base64').toString('utf8')
    if (!/^rtlde_[a-z_]+\+\d+\+\d{4}-\d{2}-\d{2}$/.test(kennung)) continue
    aus.push({
      start: m[1]!,
      ende: m[2]!,
      titel: literalDekodieren(m[3]!),
      folge: m[4] === 'null' ? undefined : literalDekodieren(m[4]!.slice(1, -1)),
      kennung,
    })
  }
  return aus
}

/** Ordnet einen Sendungstitel einem Titel des Bestands zu — nur wörtlich. */
/*
  **Zweite Programmquelle: tv.de** (19.09.2026, `docs/recherche-tv-quellen-2026-09-19.md`).
  Das RTL+-Programm kennt nur die RTL-Gruppe; „Dragon Ball Super" läuft aber auf ProSieben MAXX.
  Dessen eigene Programmseite leitet auf
  Joyn um (robots `Disallow: /`); tv.de zeigt alle großen Sender rund 14 Tage voraus, robots
  `User-agent: * Allow: /`, die AGB verbieten automatisierten Abruf nicht. Auflagen aus der
  Recherche: nur Anime aus unserem Bestand übernehmen, Zeit und Folgentitel, keine Inhaltstexte,
  tv.de als Quelle nennen, einmal täglich.

  Ein Programmtag läuft bei tv.de von etwa 05:00 bis 05:00 — die Nacht auf den 20.09. steht auf
  der Seite vom 19.09. Sinkt die Uhrzeit gegenüber der vorigen Sendung, ist der nächste
  Kalendertag erreicht. Das Ende ist der Beginn der nächsten Sendung.

  **Nur, was tv.de selbst als Anime führt.** Der Namensabgleich allein ordnete im Probelauf
  (19.09.2026) Disneys „Alice im Wunderland" unserem Anime gleichen Namens zu und KiKAs neuere
  Fassungen von „Nils Holgersson" und „Belle und Sebastian" den alten Anime-Serien. Die Zeile
  unter dem Titel („Animeserie", „Zeichentrickserie", …) entscheidet.

  **Bekannte Lücke:** Nachtblöcke fehlen auf den Tagesseiten (Dragon Ball Super, Folge 116–121
  in der Nacht zum 20.09.); sie stehen nur auf den Detailseiten unter „weitere Sendetermine".
*/
export const TVDE_SENDER: Record<string, string> = {
  'prosieben-maxx': 'ProSieben MAXX',
  nickelodeon: 'Nickelodeon',
  kika: 'KiKA',
  'disney-channel': 'Disney Channel',
  'prosieben-fun': 'ProSieben FUN',
}

/**
 * Sendernamen, die der Namensindex wegen zwei gleichnamiger Titel streicht, von Hand zugeordnet (06.10.2026: tv.de nennt „Yashahime", beide Staffeln heißen
 * bei uns „Yashahime: Princess Half-Demon"). Die Folgen, die zur zweiten Staffel gehören, hängt `sendungNeuZuordnen` über die Folgentitel um.
 */
export const TV_NAMEN: Record<string, number> = { yashahime: 118399 }

/** Berliner Zeitversatz eines Tages als „+02:00". */
function berlinVersatz(tag: string): string {
  const teil = new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Berlin', timeZoneName: 'shortOffset' })
    .formatToParts(new Date(`${tag}T12:00:00Z`))
    .find((x) => x.type === 'timeZoneName')?.value ?? 'GMT+1'
  const m = /GMT([+-])(\d+)/.exec(teil)
  return m ? `${m[1]}${m[2]!.padStart(2, '0')}:00` : '+01:00'
}

const tagDanach = (tag: string) => new Date(Date.parse(`${tag}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)

const TVDE_ABSCHNITT = /<section class="tw[-:]flex tw[-:]flex-row/
const TVDE_ZEIT = /tw[-:]uppercase[^>]*>(\d{2}):(\d{2})<\/span>/

/** Trägt die Tagesseite überhaupt Sendungen, mit oder ohne Anime? Trennt „Sender zeigt gerade keinen Anime“ von „Programm nicht lesbar“. */
export const tvDeHatProgramm = (html: string): boolean => html.split(TVDE_ABSCHNITT).slice(1).some((block) => TVDE_ZEIT.test(block))

export function tvDeSendungen(html: string, tag: string): { start: string; ende: string; titel: string; folge?: string; kennung: string }[] {
  const roh: { platz: number; start: string; titel: string; folge?: string; kennung: string }[] = []
  /** Beginn jeder Sendung der Seite, auch ohne Anime: Er beendet die Sendung davor (18.11.2026: Yashahime „lief“ sonst von 05:05 bis zum nächsten Anime um 16:40). */
  const beginne: string[] = []
  let datum = tag
  let vorher = -1
  for (const block of html.split(TVDE_ABSCHNITT).slice(1)) {
    const zeit = TVDE_ZEIT.exec(block)
    const link = /href="\/sendung\/[^"]*,(\d+)\/"/.exec(block)
    const kopf = /<h3[^>]*>([\s\S]*?)<\/h3>/.exec(block)
    const art = /<\/header>\s*<span[^>]*>([^<]*)<\/span>/.exec(block)?.[1] ?? ''
    if (!zeit) continue
    const minuten = Number(zeit[1]) * 60 + Number(zeit[2])
    if (vorher >= 0 && minuten < vorher) datum = tagDanach(datum)
    vorher = minuten
    const start = `${datum}T${zeit[1]}:${zeit[2]}:00${berlinVersatz(datum)}`
    beginne.push(start)
    if (!link || !kopf || !/anime/i.test(art)) continue
    const innen = kopf[1]!
    const reihe = innen.replace(/<span[\s\S]*$/, '').replace(/<[^>]+>/g, '').trim()
    const zusatz = /<span[^>]*>([\s\S]*?)<\/span>/.exec(innen)?.[1]?.replace(/<[^>]+>/g, '').replace(/^\s*:\s*/, '').trim()
    roh.push({
      platz: beginne.length,
      start,
      titel: entities(reihe),
      ...(zusatz ? { folge: entities(zusatz) } : {}),
      kennung: link[1]!,
    })
  }
  /* Die letzte Sendung der Seite hat kein bekanntes Ende (Ende = Beginn); die Detailseite trägt es nach. */
  return roh.map(({ platz, ...r }) => ({ ...r, ende: beginne[platz] ?? r.start }))
}

/**
 * **„Bald im TV" auf einer tv.de-Detailseite** (19.09.2026). Die Tagesseiten zeigen die Nacht
 * nicht: ProSieben MAXX am 19.09. endete um 22:10, der 20.09. begann um 04:15 — dazwischen
 * liefen zehn Folgen Dragon Ball Super (00:30–04:15), die wir nie gesehen hatten. Die
 * Detailseite einer Sendung listet alle kommenden Termine der Reihe beim Sender, Nacht
 * inklusive: „Morgen, 00:30 - 01:00 Uhr", „21.09., 17:05 - 17:30 Uhr".
 * `titel` ist der Reihenname vom Tagesplan — der Eintrag heißt „Reihe: Folgentitel".
 */
export function baldImTv(
  html: string,
  heute: string,
  titel: string,
): { start: string; ende: string; titel: string; folge?: string; kennung: string; sender: string }[] {
  const aus: { start: string; ende: string; titel: string; folge?: string; kennung: string; sender: string }[] = []
  const abschnitt = html.split('Bald im TV')[1] ?? ''
  const re =
    /alt="([^"]+)"[\s\S]{0,400}?href="\/sendung\/[^"]*,(\d+)\/"[^>]*>([^<]*)<\/a>\s*<span class="time">([^<]+)<\/span>/g
  for (const m of abschnitt.matchAll(re)) {
    const zeit = /^\s*(?:(Heute|Morgen|Übermorgen)|(\d{2})\.(\d{2})\.)\s*,\s*(\d{2}):(\d{2})\s*-\s*(\d{2}):(\d{2})/.exec(entities(m[4]!))
    if (!zeit) continue
    let tag = heute
    if (zeit[1] === 'Morgen') tag = tagDanach(heute)
    else if (zeit[1] === 'Übermorgen') tag = tagDanach(tagDanach(heute))
    else if (zeit[2]) {
      const jahr = Number(heute.slice(0, 4)) + (Number(zeit[3]) < Number(heute.slice(5, 7)) - 6 ? 1 : 0)
      if (!istKalenderTag(jahr, Number(zeit[3]), Number(zeit[2]))) continue
      tag = `${jahr}-${zeit[3]}-${zeit[2]}`
    }
    const endTag = `${zeit[6]}${zeit[7]}` < `${zeit[4]}${zeit[5]}` ? tagDanach(tag) : tag
    const voll = entities(m[3]!).trim()
    const folge = voll.startsWith(`${titel}: `) ? voll.slice(titel.length + 2).trim() : undefined
    aus.push({
      start: `${tag}T${zeit[4]}:${zeit[5]}:00${berlinVersatz(tag)}`,
      ende: `${endTag}T${zeit[6]}:${zeit[7]}:00${berlinVersatz(endTag)}`,
      titel,
      ...(folge ? { folge } : {}),
      kennung: m[2]!,
      sender: entities(m[1]!).trim(),
    })
  }
  return aus
}

function entities(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
}

export function titelZuordnen(sendung: string, namen: Map<string, number>): number | undefined {
  const kern = namensKern(sendung)
  return namen.get(kern) ?? namen.get(kern.replace(/ die serie$/, ''))
}

/**
 * Name → Titel-ID über alle Schreibweisen des Bestands (deutsch, englisch, romaji, Synonyme).
 * Ein Name, der zwei Titeln gehört, ordnet nichts zu. Auch `fetch-toggo.ts` nutzt ihn.
 */
export function namenIndex(): Map<string, number> {
  const roh = readJson<Title[] | Record<string, Title>>('public/data/titles.json', [])
  const titles = (Array.isArray(roh) ? roh : Object.values(roh)) as (Title & { ohneSynchro?: boolean })[]
  const synonyme = readJson<Record<string, string[]>>('public/data/synonyme.json', {})
  const namen = new Map<string, number>()
  const doppelt = new Set<string>()
  for (const t of titles) {
    if (t.ohneSynchro) continue
    for (const n of [t.titleDe, t.titleEn, t.titleRomaji, ...(synonyme[String(t.id)] ?? [])]) {
      const k = namensKern(n)
      if (k.length < 4) continue
      if (namen.has(k) && namen.get(k) !== t.id) doppelt.add(k)
      namen.set(k, t.id)
    }
  }
  for (const k of doppelt) namen.delete(k)
  for (const [k, id] of Object.entries(TV_NAMEN)) namen.set(k, id)
  return namen
}

/**
 * Liest je Tag und Sender die tv.de-Seite. Die erste Antwort 403 beendet den Abruf (Sperre seit 06.11.2026):
 * weitere Seiten verlängern sie nur. Nichtauskunft, kein Befund.
 */
export async function tvDeSeitenLesen(
  abruf: typeof fetch,
  tage: string[],
  slugs: string[],
  verarbeite: (slug: string, tag: string, html: string) => void,
  pause: () => Promise<void> = () => new Promise((ok) => setTimeout(ok, 1500)),
): Promise<{ seiten: number; gesperrt: boolean }> {
  let seiten = 0
  for (const tag of tage) {
    const [j, m, t] = tag.split('-')
    for (const slug of slugs) {
      try {
        const antwort = await abruf(`https://tv.de/sender/${slug}/${t}.${m}.${j}/`, {
          headers: { 'User-Agent': 'anime-kalender-de (https://anime-kalender.de; einmal am Tag, nur Anime)' },
        })
        if (antwort.status === 403) {
          warn(`tv.de ${slug} ${tag}: HTTP 403 — Abruf beendet, nächster Versuch morgen`)
          return { seiten, gesperrt: true }
        }
        if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`)
        seiten++
        verarbeite(slug, tag, await antwort.text())
      } catch (err) {
        warn(`tv.de ${slug} ${tag}: ${err instanceof Error ? err.message : String(err)}`)
      }
      await pause()
    }
  }
  return { seiten, gesperrt: false }
}

export const RTL_VERSUCHE = 3

/**
 * Liest das RTL+-Programm bis zu `RTL_VERSUCHE`-mal: Lauf 43205272650 (12.11.2026 11:00Z) bekam einmal eine Antwort ohne
 * Sendungen, die Läufe davor und danach lasen ~300. Ein einzelner Ausfall heilt so ohne Warnung; bleibt es leer,
 * nennt `grund` Status, Größe und Typ der letzten Antwort.
 */
export async function rtlProgrammLesen(
  abruf: typeof fetch,
  pause: () => Promise<void> = () => new Promise((ok) => setTimeout(ok, 20000)),
): Promise<{ sendungen: ReturnType<typeof sendungenAusSeite>; grund?: string }> {
  let grund = ''
  for (let versuch = 1; versuch <= RTL_VERSUCHE; versuch++) {
    if (versuch > 1) await pause()
    try {
      const r = await abruf('https://plus.rtl.de/tv-programm', { headers: { 'User-Agent': UA, 'Accept-Language': 'de-DE' } })
      if (!r.ok) {
        grund = `HTTP ${r.status}`
        continue
      }
      const text = await r.text()
      const sendungen = sendungenAusSeite(text)
      if (sendungen.length) return { sendungen }
      grund = `keine Sendung gelesen (HTTP ${r.status}, ${text.length} Zeichen, ${r.headers.get('content-type') ?? 'ohne Typ'})`
    } catch (err) {
      grund = err instanceof Error ? err.message : String(err)
    }
  }
  return { sendungen: [], grund: `${grund} nach ${RTL_VERSUCHE} Versuchen` }
}

type SendungsBestand = Record<string, TvSendung>
/** `senderGelesen`: wann das Programm je Sender zuletzt gelesen wurde; `senderGemeldet`: wann sein Ausfall im Posteingang stand (`lib/tv-sender-wache.ts`). */
type TvDatei = { guides?: GuideStand; sendungen?: SendungsBestand; tvdeGeholtAm?: string; senderGelesen?: SenderTage; senderGemeldet?: SenderTage }
const TVDE_UA = 'anime-kalender-de (https://anime-kalender.de; einmal am Tag, nur Anime)'

/** Sendername aus der RTL+-Kennung `rtlde_<sender>+<nr>+<tag>`. */
function rtlSender(kennung: string): string {
  const code = kennung.split('+')[0]!.replace(/^rtlde_/, '')
  return SENDER[code] ?? code
}

/** Schreibt die zugeordneten RTL+-Sendungen in den Bestand; liefert die Zahl neuer Einträge. */
function rtlUebernehmen(sendungen: ReturnType<typeof sendungenAusSeite>, namen: Map<string, number>, bestand: SendungsBestand, heute: string): number {
  let neu = 0
  for (const s of sendungen) {
    const titleId = titelZuordnen(s.titel, namen)
    if (!titleId) continue
    const sender = rtlSender(s.kennung)
    if (!bestand[s.kennung]) neu++
    bestand[s.kennung] = {
      titleId,
      titel: s.titel,
      ...(s.folge ? { folge: s.folge } : {}),
      sender,
      start: s.start,
      ende: s.ende,
      gesehenAm: bestand[s.kennung]?.gesehenAm ?? heute,
    }
    log(`  ${sender} ${s.start.slice(0, 16)} ${s.titel}${s.folge ? ` — ${s.folge}` : ''} → ${titleId}`)
  }
  return neu
}

/** tv.de-Tagesseiten: gestern (für die Nacht auf heute) bis in sieben Tagen, je Sender und Tag ein Abruf. */
async function tvdeTagesseiten(
  abruf: typeof fetch,
  tage: string[],
  namen: Map<string, number>,
  bestand: SendungsBestand,
  heute: string,
): Promise<{ seiten: number; gesperrt: boolean; tvde: number; neu: number; gelesen: Set<string> }> {
  let tvde = 0
  let neu = 0
  const gelesen = new Set<string>()
  const lauf = await tvDeSeitenLesen(abruf, tage, Object.keys(TVDE_SENDER), (slug, tag, html) => {
    const name = TVDE_SENDER[slug]!
    if (tvDeHatProgramm(html)) gelesen.add(name)
    for (const s of tvDeSendungen(html, tag)) {
      const titleId = titelZuordnen(s.titel, namen)
      if (!titleId) continue
      const kennung = `tvde_${slug}+${s.kennung}`
      if (!bestand[kennung]) neu++
      tvde++
      bestand[kennung] = {
        titleId,
        titel: s.titel,
        ...(s.folge ? { folge: s.folge } : {}),
        sender: name,
        start: s.start,
        ende: s.ende,
        gesehenAm: bestand[kennung]?.gesehenAm ?? heute,
      }
      log(`  ${name} ${s.start.slice(0, 16)} ${s.titel}${s.folge ? ` — ${s.folge}` : ''} → ${titleId} (tv.de)`)
    }
  })
  return { seiten: lauf.seiten, gesperrt: lauf.gesperrt, tvde, neu, gelesen }
}

/** Nachtblöcke: je gesichteter Reihe und Sender einmal die Detailseite mit „Bald im TV". */
async function tvdeNachtBloecke(abruf: typeof fetch, bestand: SendungsBestand, heute: string): Promise<{ seiten: number; neu: number }> {
  const reihen = new Map<string, { slug: string; kennung: string; titel: string; titleId: number; sender: string }>()
  for (const [k, v] of Object.entries(bestand)) {
    const m = /^tvde_([^+]+)\+(\d+)$/.exec(k)
    if (!m || v.start.slice(0, 10) < heute) continue
    reihen.set(`${m[1]}|${v.titleId}`, { slug: m[1]!, kennung: m[2]!, titel: v.titel, titleId: v.titleId, sender: v.sender })
  }
  let seiten = 0
  let nacht = 0
  for (const r of reihen.values()) {
    try {
      const antwort = await abruf(`https://tv.de/sendung/r/s,${r.kennung}/`, { headers: { 'User-Agent': TVDE_UA } })
      if (!antwort.ok) throw new Error(`HTTP ${antwort.status}`)
      seiten++
      for (const s of baldImTv(await antwort.text(), heute, r.titel)) {
        if (s.sender !== r.sender) continue
        const kennung = `tvde_${r.slug}+${s.kennung}`
        if (!bestand[kennung]) nacht++
        bestand[kennung] = {
          titleId: r.titleId,
          titel: r.titel,
          ...(s.folge ? { folge: s.folge } : {}),
          sender: r.sender,
          start: s.start,
          ende: s.ende,
          gesehenAm: bestand[kennung]?.gesehenAm ?? heute,
        }
      }
    } catch (err) {
      warn(`tv.de Detailseite ${r.titel}: ${err instanceof Error ? err.message : String(err)}`)
    }
    await new Promise((ok) => setTimeout(ok, 1500))
  }
  log(`tv.de: ${reihen.size} Detailseiten für die Nacht, ${nacht} Sendungen neu.`)
  return { seiten, neu: nacht }
}

/** ProSieben MAXX und FUN aus den TV-Guides von Anime2You (`lib/tv-guide-abruf.ts`). */
async function guideProgramm(abruf: typeof fetch, bestand: SendungsBestand, alt: GuideStand, namen: Map<string, number>, heute: string, pause?: () => Promise<void>) {
  const roh = readJson<Title[] | Record<string, Title>>('public/data/titles.json', [])
  const titles = new Map((Array.isArray(roh) ? roh : Object.values(roh)).map((t) => [t.id, t]))
  const lauf = await guidesLesen(bestand, alt, { abruf, titles, zuordnen: (t) => titelZuordnen(t, namen), versatz: berlinVersatz, heute, pause })
  recordSource('tv-guide', Object.keys(bestand).filter((k) => k.startsWith('a2y_')).length, lauf.fehler)
  return lauf
}

/** 120 Tage reichen für jede Staffel; ältere Sendungen fallen heraus. */
function aelteresEntfernen(bestand: SendungsBestand): void {
  const grenze = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10)
  for (const [k, v] of Object.entries(bestand)) if (v.start.slice(0, 10) < grenze) delete bestand[k]
}

export async function main(abruf: typeof fetch = fetch, rtlPause?: () => Promise<void>, guidePause?: () => Promise<void>): Promise<void> {
  /* Fällt eine Quelle aus, arbeitet die andere weiter — gemeldet wird trotzdem. */
  const { sendungen, grund } = await rtlProgrammLesen(abruf, rtlPause)
  if (grund) {
    warn(`RTL+-Programm: ${grund}`)
    recordSource('tv-programm', 0, grund)
    process.exitCode = 1
  } else {
    log(`${sendungen.length} Sendungen im RTL+-Programm.`)
  }

  const namen = namenIndex()
  const datei = readJson<TvDatei>(DATEI, {})
  const bestand = datei.sendungen ?? {}
  const heute = todayIso()
  let neu = rtlUebernehmen(sendungen, namen, bestand, heute)
  /* tv.de nur **einmal am Tag** (Auflage aus der Recherche), obwohl dieser Lauf stündlich startet. */
  const tvdeFaellig = datei.tvdeGeholtAm !== heute || process.argv.includes('--tvde')
  if (!tvdeFaellig) log(`tv.de heute schon geholt (${datei.tvdeGeholtAm}) — übersprungen.`)
  const tage = Array.from({ length: 9 }, (_, i) => new Date(Date.now() + (i - 1) * 864e5).toISOString().slice(0, 10))
  const lauf = await tvdeTagesseiten(abruf, tvdeFaellig ? tage : [], namen, bestand, heute)
  neu += lauf.neu
  let tvdeSeiten = lauf.seiten
  if (tvdeFaellig && !lauf.gesperrt) {
    const nacht = await tvdeNachtBloecke(abruf, bestand, heute)
    tvdeSeiten += nacht.seiten
    neu += nacht.neu
  }
  log(`tv.de: ${tvdeSeiten} Seiten, ${lauf.tvde} Anime-Sendungen aus dem Bestand.`)
  const guide = await guideProgramm(abruf, bestand, datei.guides ?? {}, namen, heute, guidePause)
  neu += guide.neu

  const geheilt = bestandEntmaskieren(bestand)
  if (geheilt) log(`${geheilt} maskiert gespeicherte Sendungen dekodiert.`)
  /* Wächter: ein Sender ohne lesbares Programm seit 3 Tagen darf nicht still bleiben. Vor dem Aufräumen, damit die letzte Sichtung noch zählt. */
  const senderGelesen = senderGelesenNeu(datei.senderGelesen ?? {}, bestand, [...sendungen.map((s) => rtlSender(s.kennung)), ...lauf.gelesen, ...guide.gelesen], heute)
  const stille = stilleSender(senderGelesen, Object.values(TVDE_SENDER), heute)
  for (const zeile of stilleSenderZeilen(stille)) log(zeile)
  aelteresEntfernen(bestand)
  log(`${neu} neue Anime-Sendungen, ${Object.keys(bestand).length} im Bestand.`)
  if (TROCKEN) return
  const meldung = senderMeldung(stille, datei.senderGemeldet ?? {}, heute)
  if (meldung.text) meldeAnClaude('tv-programm', 'warnung', meldung.text, DATEI)
  writeJson(DATEI, {
    geholtAm: new Date().toISOString(),
    tvdeGeholtAm: tvdeMarke(tvdeSeiten, lauf.gesperrt, heute, datei.tvdeGeholtAm),
    senderGelesen,
    senderGemeldet: meldung.gemeldet,
    guides: guide.stand,
    sendungen: bestand,
  })
  if (sendungen.length) recordSource('tv-programm', sendungen.length)
  if (tvdeFaellig) meldeTvDe(lauf.tvde, tvdeSeiten, lauf.gesperrt)
}

/** Tagesmarke: nach Erfolg und nach einer Sperre (403) ruht tv.de bis morgen; sonst bleibt die alte stehen. */
export function tvdeMarke(seiten: number, gesperrt: boolean, heute: string, alt: string | undefined): string | undefined {
  return seiten > 0 || gesperrt ? heute : alt
}

/** Meldet den tv.de-Abruf. Seiten gelesen, aber keine Sendung erkannt = Markup geändert (05.10.2026: `tw-flex` wurde `tw:flex`, vier Tage lang null Sendungen bei grünem Lauf). */
export function meldeTvDe(sendungen: number, seiten: number, gesperrt = false): void {
  /* Auch eine Teilsperre (erst Seiten gelesen, dann 403) bleibt in der Health sichtbar: kein lastOk, Fehlertext bleibt. */
  if (gesperrt) return recordSource('tv-de', 0, 'gesperrt (HTTP 403)', 0, false)
  const keineErkannt = seiten > 0 && sendungen === 0
  const fehler = seiten ? (keineErkannt ? 'Seiten gelesen, aber keine Sendung erkannt (Markup geändert?)' : undefined) : 'keine Seite gelesen'
  recordSource('tv-de', sendungen, fehler, keineErkannt ? 0 : seiten, seiten > 0 && !keineErkannt)
}

if (process.argv[1]?.replace(/\\/g, '/').endsWith('pipeline/fetch-tv-programm.ts')) await main()
