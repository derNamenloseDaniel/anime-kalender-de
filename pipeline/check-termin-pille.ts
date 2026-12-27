/**
 * Zusicherung (Daniel, 21.10.2026, Yaiba): Die Termin-Pille im Anbieter-Kasten.
 *  - Ein TV-Termin ohne Programm-Adresse (Ankündigung) nennt die Quelle als Textlink; mit Programm-Adresse die Programmseite (Aussehen: `check-tv-karte.ts`).
 *  - Die Disc-Pille nennt die Ausgabe einmal, ohne Medium, und trägt das Datum in der Farbe der TV-Termine (`text-ak-tv`).
 *  - Alle Pillen sind eckig (`rounded-xl`), nicht rund.
 * Feste Zeit, keine Uhr. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release } from '../shared/types.ts'
import { TerminZeile } from '../web/src/components/detail/termin-zeile.tsx'
import { kurzeAusgabe } from '../web/src/components/detail/disc-ausgabe.ts'
import { tvQuelle } from '../web/src/components/detail/tv-quelle.ts'
import type { TvAngabe } from '../web/src/lib/tv-angabe.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-10-21'
const QUELLE = 'https://www.anime2you.de/news/900001/probe/'
const PROGRAMM = 'https://www.tvspielfilm.de/probe-programm'
const tvTermin = (extra: object = {}): Release =>
  ({
    slug: 'probe-tv',
    titleId: 900101,
    name: 'Probe',
    platform: 'tv',
    sender: 'ProSieben MAXX',
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: '2026-11-05', time: '18:25', episodeCount: 24 },
    year: 2026,
    sources: [QUELLE],
    quellen: [{ url: QUELLE, name: 'Anime2You News' }],
    ...extra,
  }) as unknown as Release
const discTermin = (extra: object = {}): Release =>
  ({
    slug: 'probe-disc',
    titleId: 900101,
    name: 'Probe – Vol. 1',
    platform: 'disc',
    releaseType: 'disc',
    publisher: 'peppermint anime GmbH',
    edition: 'Staffel 1 - Vol. 1/2: Limited Edition Blu-ray + Sammelschuber · Staffel 1 - Vol. 1/2 Blu-ray',
    buyUrl: 'https://www.amazon.de/s?k=Probe',
    schedule: { firstEpisodeDate: '2026-12-04' },
    year: 2026,
    sources: ['https://www.amazon.de/s?k=Probe'],
    ...extra,
  }) as unknown as Release
const zeile = (release: Release, tvText?: TvAngabe): string =>
  renderToStaticMarkup(createElement(TerminZeile, { release, titel: 'Probe', today: HEUTE, tvText }))
const text = (html: string): string => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const links = (html: string): string[] => [...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]!.replace(/&amp;/g, '&'))
const LIVE = 'https://www.joyn.de/play/live-tv?channel_id=5'
const tvAngabe: TvAngabe = { text: 'Fg. 1 · Do 05.11. 18:25', premiere: true, termin: { date: '2026-11-05', zeit: '18:25', was: 'Fg. 1', rest: 'in 15 Tagen' } }

console.log('\nTV-Pille:')
const ankuendigung = zeile(tvTermin(), tvAngabe)
pruefe('Ankündigung ohne Programm: der Textlink führt zur Quelle', links(ankuendigung).includes(QUELLE), links(ankuendigung))
pruefe('… und trägt ihren Namen', text(ankuendigung).includes('laut Anime2You News'), text(ankuendigung))
const mitProgramm = zeile(tvTermin(), { ...tvAngabe, programm: PROGRAMM })
pruefe('mit Programm-Adresse: der Textlink führt ins Programm und nennt dessen Seite', links(mitProgramm).includes(PROGRAMM) && !links(mitProgramm).includes(QUELLE) && text(mitProgramm).includes('laut tvspielfilm.de'), links(mitProgramm))
const nurSources = tvTermin({ quellen: undefined })
pruefe('ohne `quellen` gilt die erste Adresse aus `sources`', tvQuelle(nurSources)?.url === QUELLE && tvQuelle(nurSources)?.name === 'anime2you.de', tvQuelle(nurSources))
const ohneQuelle = zeile(tvTermin({ quellen: undefined, sources: [] }), tvAngabe)
const ANDERE = 'https://www.example.org/anderswo'
const beide = tvQuelle(tvTermin({ quellen: [{ url: QUELLE, name: 'anime2you.de' }], sources: [ANDERE] }))
pruefe('`quellen` geht vor `sources`', beide?.url === QUELLE, beide)
const ohneName = tvQuelle(tvTermin({ quellen: [{ url: QUELLE }] }))
pruefe('eine Quelle ohne Namen heißt wie ihr Host', ohneName?.name === 'anime2you.de', ohneName)
pruefe('keine Quelle, kein „laut“', !text(ohneQuelle).includes('laut') && links(ohneQuelle).join() === LIVE, links(ohneQuelle))
const kaputt = tvQuelle(tvTermin({ quellen: [{ url: 'https://' }], sources: ['http://', QUELLE] }))
pruefe('unparsbare http-Adresse wirft nicht, die nächste gültige gilt', kaputt?.url === QUELLE, kaputt)
pruefe('nur unparsbare http-Adressen ergeben keine Quelle', tvQuelle(tvTermin({ quellen: [{ url: 'https://' }], sources: ['https://'] })) === undefined)
pruefe('eine Adresse ohne http(s) wird nicht verlinkt', tvQuelle(tvTermin({ quellen: [{ url: 'javascript:alert(1)', name: 'x' }], sources: ['ftp://x'] })) === undefined)
pruefe('Tag und Uhrzeit tragen `text-ak-tv`', /text-ak-tv[^>]*>Do 05\.11\. · 18:25 Uhr</.test(ankuendigung), text(ankuendigung))

console.log('\nDisc-Pille:')
const disc = zeile(discTermin())
const discText = text(disc)
pruefe('Namenssuche ist kein Shop: „Kaufausgabe“ mit „Link folgt“, nie „suchen“ oder „Bei Amazon“; Format, Ausgabe in einer Zeile', discText.includes('Blu-ray Kaufausgabe peppermint anime GmbH · Staffel 1') && discText.includes('Link folgt') && !/suchen|Bei Amazon/.test(discText), discText)
const eanText = text(zeile(discTermin({ buyUrl: 'https://www.amazon.de/s?k=7630017545978' })))
pruefe('EAN-Suche ist auch kein Shop: „Kaufausgabe“ mit „Link folgt“, nie „Bei Amazon“', eanText.includes('Blu-ray Kaufausgabe peppermint') && eanText.includes('Link folgt') && !/suchen|Bei Amazon|Kaufen/.test(eanText), eanText)
const dpText = text(zeile(discTermin({ buyUrl: 'https://www.amazon.de/dp/B0HGB36K4K' })))
pruefe('Produktseite (/dp/) bleibt „Kaufen bei Amazon“', dpText.includes('Kaufen bei Amazon') && !dpText.includes('suchen'), dpText)
const andereText = text(zeile(discTermin({ buyUrl: 'https://www.akibapassshop.de/produkt/1' })))
pruefe('anderer Shop bleibt „Kaufen bei“', andereText.includes('Kaufen bei') && !andereText.includes('suchen'), andereText)
const aniText = text(zeile(discTermin({ buyUrl: undefined, platformUrl: 'https://www.anisearch.de/article/201864' })))
pruefe('aniSearch ist kein Shop (Dragon Ball Z Box 4): „Kaufausgabe“, nie „Kaufen bei“', aniText.includes('Blu-ray Kaufausgabe') && !/Kaufen bei|Bei /.test(aniText), aniText)
pruefe('Ausgabe steht einmal', discText.split('Vol. 1/2').length === 2, discText)
pruefe('Ausgabe ohne Medium-Wort und ohne Sammelschuber-Rest', discText.includes('Staffel 1 - Vol. 1/2: Limited Edition + Sammelschuber'), discText)
pruefe('Datum in `text-ak-tv`', disc.includes('text-ak-tv">04.12.2026'), disc)
pruefe('Datum steht einmal', discText.split('04.12.2026').length === 2, discText)
pruefe('ein Stream-Termin färbt kein Datum', !zeile(tvTermin({ platform: 'primevideo', sender: undefined, releaseType: 'weekly' })).includes('text-ak-tv'))
const ohneDatum = zeile(discTermin({ schedule: {} }))
pruefe('Disc ohne Datum: nichts gefärbt', !ohneDatum.includes('text-ak-tv'))
const gleich = (e: string): string | undefined => kurzeAusgabe(e)
pruefe('„Komplettset Blu-ray · Komplettset“ → „Komplettset“', gleich('Komplettset Blu-ray · Komplettset') === 'Komplettset', gleich('Komplettset Blu-ray · Komplettset'))
pruefe('„Standard & Limited Edition, Blu-ray“ → ohne Medium', gleich('Standard & Limited Edition, Blu-ray') === 'Standard & Limited Edition', gleich('Standard & Limited Edition, Blu-ray'))
pruefe('zwei verschiedene Ausgaben bleiben beide', gleich('Vol. 1 · Vol. 2') === 'Vol. 1 · Vol. 2', gleich('Vol. 1 · Vol. 2'))
pruefe('steht die kürzere Fassung vorn, bleibt die längere', gleich('Komplettset · Komplettset Limited Edition Blu-ray') === 'Komplettset Limited Edition', gleich('Komplettset · Komplettset Limited Edition Blu-ray'))
pruefe('ein Medium am Ende nimmt sein „+“ mit', gleich('Limited Edition Blu-ray + DVD') === 'Limited Edition', gleich('Limited Edition Blu-ray + DVD'))
pruefe('nur das Medium → nichts', gleich('Blu-ray') === undefined, gleich('Blu-ray'))
pruefe('ohne Angabe → nichts', gleich('') === undefined)

console.log('\nLivestream:')
const maxx = zeile(tvTermin(), { ...tvAngabe, programm: PROGRAMM })
pruefe('ProSieben MAXX: Link zum Livestream, daneben das Programm', links(maxx).includes(LIVE) && links(maxx).includes(PROGRAMM), links(maxx))
pruefe('… genau einmal, in neuem Tab, mit noopener; der vorgelesene Name beginnt mit dem sichtbaren Text (WCAG 2.5.3)', links(maxx).filter((l) => l === LIVE).length === 1 && maxx.includes('aria-label="Livestream ab 18:25. Öffnet ProSieben MAXX auf Joyn.') && maxx.includes('rel="noopener"'), maxx)
pruefe('Live-Knopf mit Sender: mindestens 44 px hoch (min-h-11)', /<a [^>]*joyn\.de[^>]*\bmin-h-11\b/.test(maxx))
pruefe('ohne Live- und Programm-Link: keine Fußzeile, Knöpfe wie vorher daneben', !zeile(tvTermin({ sender: 'TOGGO', sources: [], quellen: [] }), { text: 'Fg. 1', premiere: false }).includes('border-ak-linie'))
pruefe('Stream-Zeile (Prime) hat keine Fußzeile', !zeile(tvTermin({ platform: 'primevideo', sender: undefined, releaseType: 'weekly' })).includes('border-ak-linie'))
pruefe('Schreibweise egal: „PROSIEBEN MAXX“', links(zeile(tvTermin({ sender: 'PROSIEBEN MAXX' }), tvAngabe)).includes(LIVE))
pruefe('der Hinweis nennt den Sender der Zeile: „PROSIEBEN MAXX“', zeile(tvTermin({ sender: 'PROSIEBEN MAXX' }), tvAngabe).includes('Öffnet PROSIEBEN MAXX auf Joyn.'))
pruefe('Knöpfe sitzen in der Fläche der Karte, ohne Fußzeile', !maxx.includes('border-ak-linie') && maxx.endsWith('</div>') && maxx.split('data-pille').length === 2)
pruefe('anderer Sender: kein Livestream-Text', !text(zeile(tvTermin({ sender: 'TOGGO' }), tvAngabe)).includes('Livestream'))
pruefe('anderer Sender: kein Livestream-Link', !links(zeile(tvTermin({ sender: 'TOGGO' }), tvAngabe)).includes(LIVE))
pruefe('MAXX-Name als Präfix („ProSieben MAXX HD“) trifft nicht', !links(zeile(tvTermin({ sender: 'ProSieben MAXX HD' }), tvAngabe)).includes(LIVE))
pruefe('Stream-Termin ohne Sender: kein Livestream-Link', !links(zeile(tvTermin({ platform: 'primevideo', sender: undefined, releaseType: 'weekly' }))).includes(LIVE))
pruefe('Stream-Termin mit Sendernamen MAXX: kein Livestream-Link', !links(zeile(tvTermin({ platform: 'primevideo' }))).includes(LIVE))

console.log('\nForm:')
pruefe('TV-Pille ist eckig, nicht rund', !ankuendigung.includes('rounded-full"') && ankuendigung.includes('rounded-xl'))
pruefe('Disc-Pille ist eckig, nicht rund', !disc.includes('rounded-full py') && disc.includes('rounded-xl'))

console.log(`\nTermin-Pille: ${verletzt ? `${verletzt} verletzt` : 'alle Prüfungen bestanden'}`)
if (verletzt) process.exit(1)
