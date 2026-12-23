/**
 * **Dieselbe Komplettbox, zwei Tage: Es gilt die jüngere Meldung.** Feed-Termin und Claude-Lesung führen sonst beide Tage nebeneinander („Kubo“
 * 19.11. vom 31.08. und 10.12. vom 09.12.2026). Dieselbe Ausgabe ist nur belegt, wenn beide Einträge automatisch sind, gleich heißen und ihre
 * Artikel zum eigenen Tag „Komplettbox“ nennen, keiner einen Band. Ohne diesen Beleg bleiben beide stehen: „Demon Slave: Staffel 2“ am 19.03.
 * und 21.05. sind zwei Volumes. Ein Shop-Termin trägt den Shop im Namen (`disc-shop-termin.ts`) und ist damit nie derselbe Eintrag.
 */
import type { Quelle, Release } from '../../shared/types.ts'
import { istClaudeLesung } from './claude-lesung.ts'
import { discSchluessel } from './disc-verschiebungen.ts'
import { quellenName } from './meldungen.ts'
import { todayIso } from '../../shared/time.ts'
import { log, readJson } from './util.ts'
import type { Bestand } from './anime2you-bestand.ts'

/** Eine Stelle eines Artikels zu einem Tag: Zitat der Lesung oder Satz der Feed-Meldung. */
export interface Fundstelle {
  url: string
  tag: string
  /** Titel der Zeile oder Überschrift des Artikels. */
  titel: string
  text: string
  veroeffentlicht: string
}

export function fundstellenAus(
  vorschlaege: { quelle: string; datum?: string | null; titel: string; zitat: string; veroeffentlicht: string }[],
  meldungen: { articleUrl: string; articleTitle: string; publishedAt: string; dates?: { iso?: string; context: string }[] }[],
): Fundstelle[] {
  return [
    ...vorschlaege.flatMap((v) => (v.datum ? [{ url: v.quelle, tag: v.datum, titel: v.titel, text: v.zitat, veroeffentlicht: v.veroeffentlicht }] : [])),
    ...meldungen.flatMap((m) => (m.dates ?? []).flatMap((d) => (d.iso ? [{ url: m.articleUrl, tag: d.iso, titel: m.articleTitle, text: d.context, veroeffentlicht: m.publishedAt }] : []))),
  ]
}

const KOMPLETTBOX = /komplettbox|staffelbox/i
const BAND = /\bvol(?:\.|ume)/i

/** Wann die jüngste Stelle erschien, die für diesen Eintrag eine Komplettbox an seinem Tag nennt; `undefined` ohne Beleg oder mit Band. */
function stand(r: Release, jeAdresse: Map<string, Fundstelle[]>): string | undefined {
  const name = discSchluessel(r.name)
  const stellen = r.sources
    .flatMap((u) => jeAdresse.get(u) ?? [])
    .filter((f) => f.tag === r.schedule.firstEpisodeDate && `${discSchluessel(f.titel)} ${f.titel.toLowerCase()}`.includes(name))
  /* Die Zeile einer Liste spricht nur für sich: Band und Komplettbox zählen in Titel und Satz genau dieser Stelle. */
  if (stellen.some((f) => BAND.test(`${f.titel} ${f.text}`))) return undefined
  return stellen.filter((f) => KOMPLETTBOX.test(`${f.titel} ${f.text}`)).map((f) => f.veroeffentlicht).sort().at(-1)
}

const belege = (r: Release, heute: string): Quelle[] =>
  r.quellen ?? r.sources.map((url) => ({ url, name: quellenName(url), gesehenAm: heute, sagt: r.schedule.firstEpisodeDate, stand: 'aktuell' }))

/** Der Feed-Eintrag (sein Slug bleibt) mit dem Tag der jüngeren Seite; die ältere Aussage bleibt als überholt stehen. */
function zusammen(feed: Release, gilt: Release, alt: Release, heute: string): Release {
  const tag = gilt.schedule.firstEpisodeDate!
  const grund = `Jüngere Meldung nennt: ${tag}`
  const neu = belege(gilt, heute)
  const urls = new Set(neu.map((q) => q.url))
  const bisher = belege(alt, heute)
    .filter((q) => !urls.has(q.url))
    .map((q): Quelle => (q.sagt === tag ? q : { ...q, stand: 'ueberholt', grund }))
  return { ...feed, schedule: gilt.schedule, year: Number(tag.slice(0, 4)), sources: [...new Set([...feed.sources, ...gilt.sources, ...alt.sources])], quellen: [...bisher, ...neu] }
}

/** Ersetzt in `releases` je Paar den Feed-Eintrag und entfernt die Claude-Lesung; gibt die Änderungen zurück. */
export function juengereMeldungAnwenden(releases: Release[], stellen: Fundstelle[], heute = todayIso()): { name: string; von: string; nach: string }[] {
  const jeAdresse = new Map<string, Fundstelle[]>()
  for (const f of stellen) jeAdresse.set(f.url, [...(jeAdresse.get(f.url) ?? []), f])
  const geaendert: { name: string; von: string; nach: string }[] = []
  const lesungen = releases.filter((r) => r.releaseType === 'disc' && istClaudeLesung(r))
  for (const lesung of lesungen) {
    const i = releases.findIndex((f) => f.releaseType === 'disc' && f.automatisch && !istClaudeLesung(f) && f.titleId === lesung.titleId && f.name === lesung.name && f.schedule.firstEpisodeDate !== lesung.schedule.firstEpisodeDate)
    const feed = releases[i]
    if (!feed) continue
    const a = stand(feed, jeAdresse)
    const b = stand(lesung, jeAdresse)
    if (!a || !b || a === b) continue
    const [gilt, alt] = b > a ? [lesung, feed] : [feed, lesung]
    releases[i] = zusammen(feed, gilt, alt, heute)
    releases.splice(releases.indexOf(lesung), 1)
    geaendert.push({ name: feed.name, von: alt.schedule.firstEpisodeDate!, nach: gilt.schedule.firstEpisodeDate! })
  }
  return geaendert
}

/** Der Aufruf im Bau (Phase 08): die Zitate der Claude-Lesungen dazuladen, anwenden, protokollieren. */
export function juengereMeldungImBau(releases: Release[], meldungen: Parameters<typeof fundstellenAus>[1], lies: typeof readJson = readJson): void {
  const lesungen = lies<Bestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
  const geaendert = juengereMeldungAnwenden(releases, fundstellenAus(lesungen.vorschlaege, meldungen))
  if (geaendert.length) log(`${geaendert.length} Disc-Termine auf die jüngere Meldung zur selben Komplettbox gestellt: ${geaendert.map((v) => `${v.name} (${v.von} → ${v.nach})`).join(', ')}`)
}
