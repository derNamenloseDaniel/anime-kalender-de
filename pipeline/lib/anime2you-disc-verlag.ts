/**
 * **Der Verlag einer Disc steht im Artikel** (N164, 27.12.2026): Listen tragen ihn als Überschrift über der Produkttabelle („KSM Anime:“), Einzelartikel nennen
 * ihn im Vorspann („Der Publisher KSM Anime bringt …“). Kein Weg der Übernahme las ihn, 36 von 75 Disc-Terminen bis März 2027 standen ohne Verlag da.
 *
 * Gelesen wird beim Abruf aus dem HTML (`discVerlageImArtikel`), gemerkt je Artikeladresse (`VERLAGE_DATEI`), gesetzt beim Bau an automatischen Terminen ohne
 * Verlag (`discVerlageSetzen`) — für Claude-Lesungen wie für Feed-Meldungen. Nie aus Shoplinks, dem `anbieter` des Modells oder Titelähnlichkeit: nur
 * Überschrift oder ausdrückliche Nennung. Zwei Verlage für dasselbe Produkt heißen keiner.
 */
import type { Release, Title } from '../../shared/types.ts'
import { addDays } from '../../shared/time.ts'
import { decodeEntities, stripHtml } from './feed.ts'
import { readJson, writeJson } from './util.ts'
import { titelUndUntertitel, untertitelBelegt } from './anime2you-weicher-name.ts'
import { namensWoerter } from './sammel-titel.ts'
import { titelNamen } from './titel-name-trifft.ts'

export const VERLAGE_DATEI = 'data/proposals/anime2you-disc-verlage.json'
/** So lange bleibt ein Artikel gemerkt; weiter voraus wird keine Disc angekündigt. */
export const VERLAGE_TAGE = 400

export interface DiscVerlage {
  /** Der eine Verlag, den der Vorspann für den ganzen Artikel nennt; nur ohne Verlagsüberschriften. */
  verlag?: string
  /** Das Werk der Überschrift (»…«): dann gilt `verlag` nur für dieses Werk. */
  werk?: string
  /** Tabellenzeilen unter einer Verlagsüberschrift: Produktname und Verlag. */
  zeilen?: [string, string][]
}

export type VerlagsDatei = Record<string, DiscVerlage & { am: string }>

/** Bekannte Verlage in der Schreibweise des Bestands. Ein Shop steht nie darin: „polyband-Shop“, „AKIBA PASS SHOP“ und „Anime Planet“ sind keine Verlage. */
const VERLAGE: [string, string][] = [
  ['Crunchyroll', 'Crunchyroll'],
  ['KSM Anime', 'KSM Anime'],
  ['AniMoon(?: Publishing)?', 'AniMoon Publishing'],
  ['peppermint(?: anime)?', 'peppermint anime'],
  ['polyband(?: anime)?', 'polyband anime'],
  ['LEONINE(?: Anime)?', 'LEONINE Anime'],
  ['Anime House', 'Anime House'],
  ['Hardball Films', 'Hardball Films'],
  ['FilmConfect(?: Anime)?', 'FilmConfect'],
  ['Nipponart', 'nipponart'],
]
const EINER = `(?:${VERLAGE.map(([m]) => m).join('|')})(?![\\p{L}\\d-])`
const kanonisch = (name: string): string | undefined => VERLAGE.find(([m]) => new RegExp(`^(?:${m})$`, 'iu').test(name.trim()))?.[1]

/** Der Verlag zur Marke einer Übersichtszeile (`data-disc-label`: „ksm-anime“); unbekannte Marken („pidax“) ergeben keinen. */
export const verlagAusMarke = (marke: string): string | undefined => kanonisch(marke.replace(/-/g, ' '))

/** Die Formen einer ausdrücklichen Nennung; `(V)` ist der Verlag. */
const NENNUNGEN = [
  '\\b[Dd]er Publisher (V)',
  '\\b(?:dass|wann) (V) .*?(?:Blu-ray|DVD|Disc).*?(?:veröffentlichen|fortsetzen|in den Handel bringen) wird',
  '\\b(?:dass|wann) (V) .*?(?:veröffentlichen|in den Handel bringen) wird.*?(?:Blu-ray|DVD)',
  '\\bbevor (V) .*?(?:Blu-ray|DVD) in den Handel bringt',
  '\\bveröffentlicht (V) .*?(?:Blu-ray|DVD|Steelbook)',
  '\\bdurch (V)(?: (?:auf|als) (?:Blu-ray|DVD))? veröffentlicht wird',
  '\\b(?:erscheint|erscheinen)\\b.*?\\bdurch (V)',
  '\\b(?:Januar|Februar|März|April|Mai|Juni|Juli|August|September|Oktober|November|Dezember) (?:20\\d\\d )?durch (V)',
  '^(V) (?:bringt|hat) .*?(?:Blu-ray|DVD|Disc-Volume)',
  '\\b(?:Disc-Produkte|Disc-Neuheiten|Disc-Veröffentlichungen|Blu-ray-Bundles|Anime-Bundles|neue Produkte) von (V)',
  /* „von Crunchyroll und AniMoon“ sind zwei Verlage: dann zählt keine Nennung. */
].map((m) => new RegExp(m.replace('(V)', `(${EINER})(?!\\s*(?:,|und|sowie)\\s+${EINER})`), 'gu'))
/** Rückblicke („Zuvor veröffentlichte …“) nennen frühere Verlage. */
const RUECKBLICK = /\b(?:zuvor|zuletzt|früher|damals|erschien|erfolgte|veröffentlichte)\b/i
/** Nur der Vorspann zählt: weiter unten stehen Vorgeschichte und andere Werke. */
const VORSPANN_ABSAETZE = 2

const lesbar = (html: string): string => decodeEntities(stripHtml(html)).replace(/\s+/g, ' ').trim()

/** Die Monatsübersichten führen je Produkt eine Zeile „Titel“ und „Verlag · Serie“. */
function kartenZeilen(html: string): [string, string][] {
  return [...html.matchAll(/disc-title-row__title">([^<]*)<[\s\S]*?disc-title-row__meta">([^<·]*)/g)].flatMap((m) => {
    const verlag = kanonisch(lesbar(m[2]!))
    return verlag ? [[lesbar(m[1]!), verlag] as [string, string]] : []
  })
}

function genannteVerlage(absaetze: string[]): Set<string> {
  const funde = new Set<string>()
  const saetze = absaetze.flatMap((a) => a.split(/(?<=[^\d\s][.!?]) (?=[A-ZÄÖÜ»])/))
  for (const satz of saetze) {
    if (RUECKBLICK.test(satz)) continue
    for (const muster of NENNUNGEN) for (const m of satz.matchAll(muster)) funde.add(kanonisch(m[1]!)!)
  }
  return funde
}

/** Überschriften und Tabellen in Dokumentfolge: die Zeilen jeder Tabelle, deren Überschrift „Verlag:“ heißt. */
function listenZeilen(html: string): { zeilen: [string, string][]; koepfe: number } {
  const zeilen: [string, string][] = []
  let verlag: string | undefined
  let koepfe = 0
  for (const m of html.matchAll(/<h([2-4])\b[^>]*>[\s\S]*?<\/h\1>|<table\b[\s\S]*?<\/table>/gi)) {
    if (m[1] !== undefined) {
      const kopf = lesbar(m[0]).replace(/\s*:$/, '')
      verlag = kanonisch(kopf)
      if (verlag) koepfe++
      continue
    }
    if (!verlag) continue
    for (const tr of m[0].matchAll(/<tr\b[^>]*>\s*<td\b[^>]*>[\s\S]*?<\/td>/gi)) {
      const name = lesbar(tr[0])
      if (name && name !== 'Titel') zeilen.push([name, verlag])
    }
  }
  return { zeilen, koepfe }
}

export function discVerlageImArtikel(seite: string): DiscVerlage {
  const html = /<article[\s\S]*?<\/article>/.exec(seite)?.[0]
  if (!html) return {}
  const { zeilen, koepfe } = listenZeilen(html)
  const karten = kartenZeilen(html)
  if (koepfe || karten.length || html.includes('disc-title-row')) return zeilen.length || karten.length ? { zeilen: [...zeilen, ...karten] } : {}
  const absaetze = [...html.matchAll(/<p\b[^>]*>[\s\S]*?<\/p>/gi)].map((m) => lesbar(m[0])).filter(Boolean)
  const funde = genannteVerlage(absaetze.slice(0, VORSPANN_ABSAETZE))
  if (funde.size !== 1) return {}
  const ueberschrift = lesbar(/<h1\b[^>]*>[\s\S]*?<\/h1>/i.exec(html)?.[0] ?? '')
  /* Listen ohne Zwischenüberschrift („Elf Disc-Neuheiten von Crunchyroll“) haben eine Tabelle: dort gilt der Verlag für jedes Produkt. */
  const werk = /<table\b/i.test(html) ? undefined : /»([^«]+)«/.exec(ueberschrift)?.[1]
  return { verlag: [...funde][0]!, ...(werk ? { werk } : {}) }
}

/** Der Name ohne Ausgabe: „Infinite Stratos – Staffel 1 (Komplettbox)“ → „infinite stratos“. */
const kern = (name: string): string =>
  namensWoerter(name.replace(/×/g, 'x').replace(/\([^)]*\)/g, ' ').replace(/\s*[:–-]?\s*\b(?:Staffel|Season|Vol|Volume|Box)\b.*$/i, '')).join(' ')

const staffel = (name: string): number | undefined => {
  const m = /\b(?:Staffel|Season)\s*(\d+)/i.exec(name)
  return m ? Number(m[1]) : undefined
}

/** Das Produkt, das ein Termin meint: seine Namen ohne Ausgabe und die Staffel (ohne Angabe die erste). */
interface Produkt {
  namen: string[]
  staffel: number
  t?: Title
}

const produkt = (r: Release, t: Title | undefined): Produkt => ({
  namen: [r.name, ...(t ? titelNamen(t) : [])].map(kern).filter(Boolean),
  staffel: staffel(r.name) ?? 1,
  ...(t ? { t } : {}),
})

/** Nennt der Produktname genau diesen Termin? Ein Untertitel zählt nur weg, wenn der Titel ihn belegt („Elainas Reise – The Wandering Witch“). */
function trifft(name: string, p: Produkt): boolean {
  if ((staffel(name) ?? p.staffel) !== p.staffel) return false
  const tu = titelUndUntertitel(name)
  return p.namen.includes(kern(name)) || Boolean(tu && p.t && untertitelBelegt(tu.untertitel, p.t) && p.namen.includes(kern(tu.kopf)))
}

/** Beginnt der eine Name mit allen Wörtern des anderen? */
const meintWerk = (name: string, werk: string): boolean => `${name} `.startsWith(`${werk} `) || `${werk} `.startsWith(`${name} `)

function ausArtikel(a: DiscVerlage, p: Produkt): string[] {
  if (a.zeilen) return a.zeilen.filter(([n]) => trifft(n, p)).map(([, v]) => v)
  if (!a.verlag) return []
  return !a.werk || p.namen.some((n) => meintWerk(n, kern(a.werk!))) ? [a.verlag] : []
}

/** Eine Disc-Lesung eines Artikels: ein anderer Artikel als der Beleg des Termins kann dasselbe Produkt am selben Tag unter seinem Verlag führen. */
export interface DiscLesung {
  plattform: string | null
  titel: string
  datum: string | null
  quelle: string
}

/** Die Belege des Termins und jeder Artikel, dessen Disc-Lesung genau diesen Titel am selben Tag nennt. */
function artikelZumTermin(r: Release, p: Produkt, jeTag: ReadonlyMap<string, DiscLesung[]>): Set<string> {
  const gleich = (jeTag.get(r.schedule.firstEpisodeDate) ?? []).filter((v) => trifft(v.titel, p))
  return new Set([...r.sources, ...gleich.map((v) => v.quelle)])
}

/**
 * Setzt `publisher` an automatischen Disc-Terminen ohne Verlag, wenn ihre Artikel genau einen nennen. Handeinträge bleiben, wie sie sind.
 * Ändert `releases` an Ort und Stelle und gibt die Zahl der ergänzten zurück.
 */
export function discVerlageSetzen(releases: Release[], datei: VerlagsDatei, titel: ReadonlyMap<number, Title>, lesungen: readonly DiscLesung[]): number {
  const jeTag = new Map<string, DiscLesung[]>()
  for (const v of lesungen) if (v.plattform === 'disc' && v.datum) jeTag.set(v.datum, [...(jeTag.get(v.datum) ?? []), v])
  let gesetzt = 0
  for (const r of releases) {
    if (r.platform !== 'disc' || !r.automatisch || r.publisher) continue
    const p = produkt(r, titel.get(r.titleId))
    const artikel = [...artikelZumTermin(r, p, jeTag)].flatMap((s) => datei[s] ?? [])
    const verlage = new Set(artikel.flatMap((a) => ausArtikel(a, p)))
    if (verlage.size !== 1) continue
    r.publisher = [...verlage][0]!
    gesetzt++
  }
  return gesetzt
}

/** Neue Artikel dazu, Einträge älter als `VERLAGE_TAGE` weg; Artikel ohne Verlag werden nicht gemerkt. */
export function ergaenzeVerlage(alt: VerlagsDatei, neu: { url: string; verlage?: DiscVerlage }[], heute: string): VerlagsDatei {
  const grenze = addDays(heute, -VERLAGE_TAGE)
  const dazu = neu.flatMap(({ url, verlage }) => (verlage && (verlage.verlag || verlage.zeilen) ? [[url, { am: heute, ...verlage }] as const] : []))
  return Object.fromEntries(Object.entries({ ...alt, ...Object.fromEntries(dazu) }).filter(([, a]) => a.am >= grenze))
}

/** Beim Übernehmen: die Verlage der Artikel, aus denen eine Disc-Lesung kam. */
export function merkeDiscVerlage(
  artikel: { url: string; discVerlage?: DiscVerlage }[],
  neu: readonly { plattform: string | null; quelle: string }[],
  heute: string,
  lies: typeof readJson = readJson,
  schreibe: typeof writeJson = writeJson,
): void {
  const mitDisc = new Set(neu.filter((v) => v.plattform === 'disc').map((v) => v.quelle))
  const dazu = artikel.filter((k) => mitDisc.has(k.url)).map((k) => ({ url: k.url, verlage: k.discVerlage }))
  if (dazu.length) schreibe(VERLAGE_DATEI, ergaenzeVerlage(lies<VerlagsDatei>(VERLAGE_DATEI, {}), dazu, heute), true)
}
