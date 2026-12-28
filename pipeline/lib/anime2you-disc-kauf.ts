/**
 * **Die Produktseite einer Disc steht im Artikel** (N147, 27.12.2026). Jede Zeile der Produkttabellen von Anime2You verlinkt ihr Produkt („Infinite Stratos – Staffel 2“ →
 * akibapassshop.de), Einzelartikel nennen unten die Shops („Blu-ray (AKIBA PASS | Amazon)“). Der Artikeltext trägt keine Links, darum gingen sie verloren, und jeder
 * automatische Disc-Termin entstand ohne Kaufweg. Die Bestandswache `disc-ohne-produktseite` stellte daraufhin den ganzen Titel zurück.
 *
 * Gelesen wird beim Abruf aus dem HTML (`discLinksImArtikel`), gehängt wird beim Übernehmen (`mitDiscKauf`). Es zählen nur Produktseiten bekannter Shops, ohne
 * Partner-Kennung; Umleitungen (partner.jpc.de, awin1.com), Suchen und Übersichten sind keine.
 */
import { amazonAsin, amazonProduktUrl } from '../../shared/plattform-suche.ts'
import type { Release } from '../../shared/types.ts'
import type { GespeicherterVorschlag } from './anime2you-bestand.ts'
import { discKaufUrl, type DiscIndex } from './disc-ean.ts'
import { decodeEntities, stripHtml } from './feed.ts'

export interface DiscLinks {
  /** Je Tabellenzeile Name, erste Datumsspalte und Produktseite. */
  zeilen: DiscLinkZeile[]
  /** Die Produktseite des Artikels, wenn er unten genau ein Produkt verlinkt. */
  artikel?: string
}

export interface DiscLinkZeile {
  name: string
  tag: string
  url: string
}

const SHOP_PFAD: Record<string, RegExp> = {
  'akibapassshop.de': /^\/products\/[a-z0-9-]+$/i,
  'animoon-publishing.de': /^\/products\/[a-z0-9-]+$/i,
  'shop.polyband.de': /^\/[^/]+\/\w+POY$/,
}

/** Die Produktseite ohne Partner-Kennung; `undefined` für alles andere (Startseite, Suche, Umleitung, unbekannter Shop). */
export function discProduktseite(adresse: string): string | undefined {
  const asin = amazonAsin(adresse)
  if (asin) return amazonProduktUrl(asin)
  if (!URL.canParse(adresse)) return undefined
  const { protocol, hostname, pathname } = new URL(adresse)
  const host = hostname.replace(/^www\./, '')
  return protocol === 'https:' && SHOP_PFAD[host]?.test(pathname) ? `https://${host}${pathname}` : undefined
}

const ZEILE = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi
const ZELLE = /<td\b[^>]*>([\s\S]*?)<\/td>/gi
const PUNKT = /<li\b[^>]*>([\s\S]*?)<\/li>/gi
const LINK = /<a\b[^>]*?href="([^"]*)"/gi
const lesbar = (html: string): string => decodeEntities(stripHtml(html)).replace(/\s+/g, ' ').trim()
const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')
/** Die erste Produktseite eines bekannten Shops in einem HTML-Stück. */
export const ersteProduktseite = (html: string): string | undefined => [...html.matchAll(LINK)].map((m) => discProduktseite(decodeEntities(m[1]!))).find(Boolean)

/** Was vor der Klammer der Shops steht, wenn der Punkt das eine Produkt des Artikels meint: nur Datenträger und Ausgabe, kein „Vol. 2“, kein „Staffel 1“. */
const NUR_AUSGABE = /^(?:(?:4k|uhd|blu-ray|dvd|komplettbox|gesamtausgabe|steelbook|mediabook|(?:vor)?bestellen)\s*)*$/i
/** Ein Punkt ohne Klammer nennt nur den Shop („AKIBA PASS“, „Amazon“). */
const SHOP_NAME = /^(?:akiba pass(?: shop)?|amazon|polyband|animoon)$/i
/** Punkte, die etwas anderes verlinken als die Disc. Prime Video steht dort als amazon.de/dp/… und sähe aus wie ein Produkt. */
const KEINE_DISC = /stream|manga|novel|roman|figur|soundtrack|spiel/i

/** Die Produktseite des einzigen Produkts: der Blu-ray-Punkt vor den übrigen. Nennt ein Punkt eine Nummer oder ein anderes Werk, gibt es keine. */
function artikelProdukt(html: string): string | undefined {
  const punkte = [...html.matchAll(PUNKT)].flatMap((m) => {
    const url = ersteProduktseite(m[1]!)
    const text = lesbar(m[1]!)
    const marke = text.includes('(') ? text.slice(0, text.indexOf('(')).trim() : SHOP_NAME.test(text) ? '' : text
    return url && !KEINE_DISC.test(marke) ? [{ url, marke }] : []
  })
  if (!punkte.every((p) => NUR_AUSGABE.test(p.marke))) return undefined
  return (punkte.find((p) => /blu-ray/i.test(p.marke)) ?? punkte[0])?.url
}

/** Alle Produktlinks des Artikels, nur aus dem `<article>`-Element. */
export function discLinksImArtikel(seite: string): DiscLinks {
  const von = seite.indexOf('<article')
  const bis = seite.indexOf('</article>', von)
  if (von < 0 || bis < 0) return { zeilen: [] }
  const html = seite.slice(von, bis)
  const zeilen = [...html.matchAll(ZEILE)].flatMap((m) => {
    const [produkt = '', tag = ''] = [...m[1]!.matchAll(ZELLE)].map((z) => z[1]!)
    const url = ersteProduktseite(produkt)
    return url ? [{ name: lesbar(produkt), tag: lesbar(tag), url }] : []
  })
  const artikel = zeilen.length ? undefined : artikelProdukt(html)
  return { zeilen, ...(artikel ? { artikel } : {}) }
}

/**
 * Hängt jedem Disc-Vorschlag eines Artikels seine Produktseite an: die Tabellenzeile, die im Zitat steht, oder das eine Produkt des Artikels, wenn alle
 * Disc-Vorschläge denselben Titel nennen. Mehrere passende Zeilen mit verschiedenen Seiten: keine, nie geraten.
 */
export function mitDiscKauf(vorschlaege: GespeicherterVorschlag[], links: DiscLinks | undefined): GespeicherterVorschlag[] {
  if (!links) return vorschlaege
  const einTitel = new Set(vorschlaege.filter((v) => v.plattform === 'disc').map((v) => glatt(v.titel))).size === 1
  return vorschlaege.map((v) => {
    if (v.plattform !== 'disc') return v
    const treffer = links.zeilen.filter((z) => glatt(z.name).startsWith(glatt(v.titel)) && glatt(v.zitat).includes(glatt(`${z.name}${z.tag}`)))
    const urls = [...new Set(treffer.map((z) => z.url))]
    const kauf = urls.length === 1 ? urls[0] : urls.length || !einTitel ? undefined : links.artikel
    return kauf ? { ...v, kauf } : v
  })
}

type AutoDisc = Pick<Release, 'slug' | 'name' | 'titleId' | 'releaseType' | 'automatisch' | 'buyUrl' | 'schedule' | 'sources'>

/** Die eine Produktseite, die alle Disc-Lesungen der Artikel dieses Termins nennen; nennen sie mehrere, keine. */
function kaufAusArtikel(r: AutoDisc, jeArtikel: Map<string, Set<string>>): string | undefined {
  const urls = new Set((r.sources ?? []).flatMap((s) => [...(jeArtikel.get(s) ?? [])]))
  return urls.size === 1 ? [...urls][0] : undefined
}

/**
 * **Ein neuer automatischer Disc-Termin braucht eine Produktseite, sonst wird er zurückgehalten und nicht der Titel.** Erst bekommt er sie aus seinem Artikel
 * (Feed-Meldungen lesen selbst keine Links), dann gilt dieselbe Frage wie bei der Bestandswache `disc-ohne-produktseite`: kein Kaufweg und nicht `bekannt`. Ohne
 * diesen Schritt nahm die Quarantäne den ganzen Titel aus dem Bestand (Virgin Road, 27.12.2026), ab vier Titeln stand der Bau.
 *
 * Handeinträge bleiben unberührt: fehlt dort der Kaufweg, meldet ihn die Wache. Ändert `releases` an Ort und Stelle, gibt die zurückgehaltenen Termine zurück.
 */
export function autoDiscsOhneKaufwegZurueckhalten<T extends AutoDisc>(releases: T[], vorschlaege: readonly GespeicherterVorschlag[], index: DiscIndex, bekannt: ReadonlySet<string>): T[] {
  const jeArtikel = new Map<string, Set<string>>()
  for (const v of vorschlaege) if (v.plattform === 'disc') jeArtikel.set(v.quelle, (jeArtikel.get(v.quelle) ?? new Set()).add(v.kauf ?? ''))
  const zurueck: T[] = []
  for (let i = releases.length - 1; i >= 0; i--) {
    const r = releases[i]!
    if (r.releaseType !== 'disc' || !r.automatisch) continue
    const kauf = r.buyUrl ?? kaufAusArtikel(r, jeArtikel)
    if (kauf) r.buyUrl = kauf
    if (discKaufUrl(r, r.titleId, r.schedule.firstEpisodeDate, index) || bekannt.has(r.slug)) continue
    zurueck.unshift(...releases.splice(i, 1))
  }
  return zurueck
}
