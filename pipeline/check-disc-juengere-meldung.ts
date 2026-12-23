/**
 * Zusicherungen zu `lib/disc-juengere-meldung.ts` (23.12.2026, „Kubo“ 19.11./10.12. und „Infinite Stratos“ 22.01./29.01.): dieselbe Komplettbox
 * bekommt den Tag der jüngeren Meldung; alles ohne diesen Beleg bleibt zweimal stehen. Fixtures mit eigenen Kennungen (9100xxx).
 */
import { readFileSync } from 'node:fs'
import { fundstellenAus, juengereMeldungAnwenden, juengereMeldungImBau } from './lib/disc-juengere-meldung.ts'
import type { Release } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — ${JSON.stringify({ ist, soll })}`)
}

const url = (n: string): string => `https://www.anime2you.de/news/9100000/${n}/`
const disc = (slug: string, name: string, tag: string, quelle: string, mehr: Partial<Release> = {}): Release =>
  ({ slug, titleId: 9100021, name, platform: 'disc', releaseType: 'disc', automatisch: true, schedule: { firstEpisodeDate: tag }, year: Number(tag.slice(0, 4)), sources: [url(quelle)], ...mehr }) as Release
const meldung = (quelle: string, veroeffentlicht: string, tag: string, context: string, titel = '»Probe Box« erscheint auf Blu-ray') => ({ articleUrl: url(quelle), articleTitle: titel, publishedAt: veroeffentlicht, dates: [{ iso: tag, context }] })
const zeile = (quelle: string, veroeffentlicht: string, tag: string, zitat: string, titel = 'Probe Box') => ({ quelle: url(quelle), datum: tag, titel, zitat, veroeffentlicht })

interface Fall {
  feed?: Partial<Release>
  lesung?: Partial<Release>
  feedText?: string
  lesungText?: string
  lesungTitel?: string
  feedAm?: string
  lesungAm?: string
}
function lauf(f: Fall = {}) {
  const rs = [disc('auto-9100021-disc', 'Probe Box', '2026-11-19', 'alt', f.feed), disc('auto-a2y-9100021-disc-2026-12-10', 'Probe Box', '2026-12-10', 'neu', f.lesung)]
  const stellen = fundstellenAus(
    [zeile('neu', f.lesungAm ?? '2026-12-09', '2026-12-10', f.lesungText ?? 'Probe Box erscheint am 10. Dezember in einer Komplettbox.', f.lesungTitel)],
    [meldung('alt', f.feedAm ?? '2026-08-31', '2026-11-19', f.feedText ?? 'Probe Box erscheint am 19. November in einer Komplettbox.')],
  )
  const geaendert = juengereMeldungAnwenden(rs, stellen, '2026-12-20')
  return { rs, geaendert, kurz: rs.map((r) => `${r.slug} ${r.schedule.firstEpisodeDate}`) }
}
const BEIDE = ['auto-9100021-disc 2026-11-19', 'auto-a2y-9100021-disc-2026-12-10 2026-12-10']

console.log('Jüngere Meldung zur selben Komplettbox')
const gut = lauf()
pruefe('ein Eintrag, Slug des Feed-Termins, Tag der jüngeren Meldung', gut.kurz, ['auto-9100021-disc 2026-12-10'])
pruefe('Änderung gemeldet', gut.geaendert, [{ name: 'Probe Box', von: '2026-11-19', nach: '2026-12-10' }])
pruefe('alte Aussage bleibt als überholt', gut.rs[0]?.quellen?.map((q) => [q.sagt, q.stand, q.grund]), [
  ['2026-11-19', 'ueberholt', 'Jüngere Meldung nennt: 2026-12-10'],
  ['2026-12-10', 'aktuell', undefined],
])
pruefe('beide Artikel in den Quellen, der geltende zuerst (News und Feed nennen die erste Quelle)', gut.rs[0]?.sources, [url('neu'), url('alt')])
const andersrum = lauf({ feedAm: '2026-12-15' })
pruefe('ist der Feed-Artikel jünger, gilt sein Tag', andersrum.kurz, ['auto-9100021-disc 2026-11-19'])
pruefe('„Staffelbox“ zählt wie Komplettbox', lauf({ lesungText: 'Die Staffelbox erscheint.' }).kurz, ['auto-9100021-disc 2026-12-10'])
pruefe('Komplettbox nur im Titel der Zeile', lauf({ lesungTitel: 'Probe Box – Staffel 1 (Komplettbox)', lesungText: 'Probe Box 10.12.' }).kurz, ['auto-9100021-disc 2026-12-10'])

console.log('Ohne Beleg für dieselbe Ausgabe bleiben beide')
pruefe('gleicher Veröffentlichungstag', lauf({ feedAm: '2026-12-09' }).kurz, BEIDE)
pruefe('Lesung ohne Komplettbox', lauf({ lesungText: 'Probe Box erscheint am 10. Dezember.' }).kurz, BEIDE)
const fremderTag = [zeile('neu', '2026-12-09', '2026-12-10', 'Probe Box erscheint.'), zeile('neu', '2026-12-09', '2027-01-07', 'Probe Box Komplettbox.')]
const rs2 = [disc('auto-9100021-disc', 'Probe Box', '2026-11-19', 'alt'), disc('auto-a2y-9100021-disc-2026-12-10', 'Probe Box', '2026-12-10', 'neu')]
juengereMeldungAnwenden(rs2, fundstellenAus(fremderTag, [meldung('alt', '2026-08-31', '2026-11-19', 'Probe Box Komplettbox.')]), '2026-12-20')
pruefe('Komplettbox nur zu einem anderen Tag', rs2.length, 2)
pruefe('Feed ohne Komplettbox', lauf({ feedText: 'Probe Box erscheint am 19. November.' }).kurz, BEIDE)
pruefe('Feed nennt ein Volume', lauf({ feedText: 'Das erste Volume der Komplettbox erscheint.' }).kurz, BEIDE)
pruefe('Zeile der Lesung ist ein Vol.', lauf({ lesungTitel: 'Probe Box – Vol. 2 (Komplettbox)' }).kurz, BEIDE)
pruefe('Zeile eines anderen Titels derselben Liste', lauf({ lesungTitel: 'Anderes Werk (Komplettbox)', lesungText: 'Anderes Werk (Komplettbox) 10.12.' }).kurz, BEIDE)
pruefe('Shop-Termin trägt den Shop im Namen', lauf({ feed: { name: 'Probe Box (polyband-Shop)' } }).kurz, BEIDE)
pruefe('anderer Titel', lauf({ feed: { titleId: 9100022 } }).kurz, BEIDE)
pruefe('Handeintrag bleibt', lauf({ feed: { automatisch: undefined } }).kurz, BEIDE)

console.log('Aufruf im Bau')
const imBau = [disc('auto-9100021-disc', 'Probe Box', '2026-11-19', 'alt'), disc('auto-a2y-9100021-disc-2026-12-10', 'Probe Box', '2026-12-10', 'neu')]
const extraktion = { gelesen: {}, vorschlaege: [zeile('neu', '2026-12-09', '2026-12-10', 'Probe Box erscheint in einer Komplettbox.')] }
juengereMeldungImBau(imBau, [meldung('alt', '2026-08-31', '2026-11-19', 'Probe Box in einer Komplettbox.')], (() => extraktion) as never)
pruefe('liest die Extraktion und wendet an', imBau.map((r) => r.schedule.firstEpisodeDate), ['2026-12-10'])

console.log('Verdrahtung')
const bau = readFileSync(new URL('./bau/08-news-tv.ts', import.meta.url), 'utf8')
pruefe('Phase 08 ruft es nach aniSearch-Datum und vor dem Entfernen der Doppelten', bau.indexOf('aniSearchDatumAnwenden(releases') < bau.indexOf('juengereMeldungImBau(releases') && bau.indexOf('juengereMeldungImBau(releases') < bau.indexOf('claudeDiscDoppelteEntfernen(releases)'), true)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nJüngere Meldung zur selben Komplettbox: alle Zusicherungen erfüllt')
