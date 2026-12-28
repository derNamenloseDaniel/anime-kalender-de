/**
 * Zusicherungen: Nennt die Disc-Monatsübersicht denselben Tag, fällt „geschätzt“ weg (`lib/disc-schaetzung-bestaetigt.ts`, 28.12.2026).
 * Läuft in `check:logic`.
 */
import { readFileSync } from 'node:fs'
import type { Release } from '../shared/types.ts'
import { discSchaetzungBestaetigen } from './lib/disc-schaetzung-bestaetigt.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const URL = 'https://www.anime2you.de/news/1086157/disc-neuheiten-januar-2027/'
const zeile = (titel: string, datum = '2027-01-15') => ({ datum, titel, label: 'x', format: 'serie', medium: 'blu-ray', edition: '' })
const disc = (name: string, extra: Partial<Release> = {}): Release =>
  ({ slug: name, name, releaseType: 'disc', platform: 'disc', schedule: { firstEpisodeDate: '2027-01-15', estimated: true }, sources: ['https://x.example/a'], ...extra }) as unknown as Release
const nach = (name: string, titel: string, datum?: string, url = URL): Release => {
  const liste = [disc(name), disc('Ganz anderes Werk')]
  discSchaetzungBestaetigen(liste, [{ articleUrl: url, discZeilen: [zeile(titel, datum), zeile('Noch ein Werk')] }, { articleUrl: 'https://x.example/b' }], '2026-12-28')
  pruefe(`Nachbar bleibt geschätzt (${titel})`, liste[1]!.schedule.estimated === true)
  return liste[0]!
}

const ja = nach('The Rising of the Shield Hero – Staffel 4 – Vol. 2', 'The Rising of the Shield Hero (Staffel 4) – Vol. 2')
pruefe('gleicher Tag, gleiche Ausgabe: nicht mehr geschätzt', !ja.schedule.estimated && ja.schedule.firstEpisodeDate === '2027-01-15', ja.schedule)
pruefe('die Übersicht steht bei den Quellen, die alte bleibt', ja.sources.join() === `https://x.example/a,${URL}`, ja.sources)
const geschaetzt = (name: string, titel: string, datum?: string, url?: string): boolean => nach(name, titel, datum, url).schedule.estimated === true
pruefe('anderer Tag (auch einen daneben): bleibt', geschaetzt('Dr. STONE – Part 2', 'Dr. STONE – Part 2', '2027-01-16'))
pruefe('anderes Volume: bleibt', geschaetzt('Shield Hero – Vol. 2', 'Shield Hero – Vol. 1'))
pruefe('nur ein Teil der Wörter gleich: bleibt', geschaetzt('Sailor Moon Super S', 'Sailor Moon Crystal'))
pruefe('keine Monatsübersicht: bleibt', geschaetzt('Shield Hero – Vol. 2', 'Shield Hero – Vol. 2', undefined, 'https://www.anime2you.de/news/1/akiba-pass-shop/'))
const stream = [disc('Shield Hero', { releaseType: 'weekly' } as Partial<Release>)]
const mitQuellen = [disc('Shield Hero', { quellen: [{ url: 'https://x.example/a', name: 'x', gesehenAm: '2026-10-01', stand: 'aktuell' }] } as Partial<Release>)]
const u = [{ articleUrl: URL, discZeilen: [zeile('Shield Hero'), zeile('Noch ein Werk')] }]
pruefe('kein Disc-Termin: bleibt', discSchaetzungBestaetigen(stream, u, '2026-12-28').length === 0 && stream[0]!.schedule.estimated === true)
discSchaetzungBestaetigen(mitQuellen, u, '2026-12-28')
pruefe('vorhandene Quellenliste bekommt den Beleg mit Tag', mitQuellen[0]!.quellen?.find((q) => q.url === URL)?.sagt === '2027-01-15', mitQuellen[0]!.quellen)

pruefe('der kürzere Name darf unserer sein', !nach('Shield Hero – Vol. 2', 'The Rising of the Shield Hero (Staffel 4) – Vol. 2').schedule.estimated)
pruefe('ein einziges tragendes Wort genügt, wenn es passt', !nach('Bocchi', 'Bocchi').schedule.estimated)
pruefe('Zeile ohne tragendes Wort trifft nichts', geschaetzt('Shield Hero', 'Komplettbox'))
pruefe('Name und Slug bleiben', ja.name === 'The Rising of the Shield Hero – Staffel 4 – Vol. 2' && ja.slug === ja.name && ja.releaseType === 'disc' && !('quellen' in ja), ja)

const zeilen: string[] = []
const echtesLog = console.log
console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
const gemeldet = discSchaetzungBestaetigen([disc('Shield Hero'), disc('Bocchi')], [{ articleUrl: URL, discZeilen: [zeile('Shield Hero'), zeile('Bocchi')] }], '2026-12-28')
const nichts = discSchaetzungBestaetigen([disc('Shield Hero')], [], '2026-12-28')
console.log = echtesLog
pruefe('gibt die bestätigten Namen zurück', gemeldet.join() === 'Shield Hero,Bocchi' && nichts.length === 0, gemeldet)
pruefe('eine Logzeile mit Zahl und Namen, ohne Treffer keine', zeilen.length === 1 && zeilen[0]!.endsWith('2 geschätzte Disc-Termine laut Monatsübersicht bestätigt: Shield Hero, Bocchi'), zeilen)

const neu = mitQuellen[0]!.quellen!
pruefe('der neue Beleg ist vollständig, der alte bleibt', JSON.stringify(neu) === JSON.stringify([
  { url: 'https://x.example/a', name: 'x', gesehenAm: '2026-10-01', stand: 'aktuell' },
  { url: URL, name: 'anime2you.de', gesehenAm: '2026-12-28', sagt: '2027-01-15', stand: 'aktuell' },
]), neu)
const schon = [disc('Shield Hero', { quellen: [{ url: URL, name: 'x', gesehenAm: '2026-10-01', stand: 'aktuell' }] } as Partial<Release>)]
discSchaetzungBestaetigen(schon, u, '2026-12-28')
pruefe('steht die Übersicht schon bei den Quellen, kommt sie nicht doppelt', schon[0]!.quellen!.length === 1, schon[0]!.quellen)

const bau = readFileSync('pipeline/bau/08-news-tv.ts', 'utf8')
pruefe('Phase 08 ruft es nach den Disc-Terminen', bau.indexOf('juengereMeldungImBau(releases') < bau.indexOf('discSchaetzungBestaetigen(releases'))

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nDisc-Schätzung: alle Zusicherungen erfüllt')
