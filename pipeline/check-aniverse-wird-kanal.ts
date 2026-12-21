/**
 * Zusicherungen zu `bau/aniverse-wird-kanal.ts`: Ein Anbieter ohne eigene Webseite (Aniverse) hat keine eigene Pille, sein Weg ohne Adresse
 * wird Kanal der Prime-Seite (Daniel, 20.12.2026, Gunslinger Girl Il Teatrino 3231). Anbieter mit eigener Seite (Crunchyroll, ADN) bleiben.
 * Fälle nach dem echten Titel 3231, kein Netz, kein Bestand. Läuft in `check:logic`.
 */
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { hatKeineEigeneSeite } from '../shared/kanal-anbieter.ts'
import { kanalUmhaengungZeile, ohneEigeneSeiteWirdKanal } from './bau/aniverse-wird-kanal.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const prime = (extra: Partial<StreamLink> = {}): StreamLink => ({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0C8WS43WW', dub: true, zugang: 'abo', ...extra }) as StreamLink
const adn = (): StreamLink => ({ platform: 'adn', url: 'https://animationdigitalnetwork.com/de/video/190-gunslinger-girl?s=2', dub: true, zugang: 'abo' }) as StreamLink
const cr = (): StreamLink => ({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/series/G6DKW52DR/x', dub: true }) as StreamLink
const aniverse = (extra: Partial<StreamLink> = {}): StreamLink => ({ platform: 'aniverse', url: '', herkunft: 'termin', zugang: 'abo', ...extra }) as StreamLink
const titelMit = (id: number, streams: StreamLink[]): Title => ({ id, streams }) as unknown as Title

console.log('\nFeste Liste:')
pruefe('Aniverse hat keine eigene Seite', hatKeineEigeneSeite('aniverse'))
pruefe('RTL+ hat eine eigene Seite', !hatKeineEigeneSeite('rtlplus'))
pruefe('Crunchyroll und ADN haben eigene Seiten', !hatKeineEigeneSeite('crunchyroll') && !hatKeineEigeneSeite('adn'))

console.log('\nGunslinger Girl Il Teatrino (3231): Prime + ADN + Aniverse ohne Adresse:')
const g = titelMit(3231, [prime(), adn(), aniverse()])
const z = ohneEigeneSeiteWirdKanal([g])
pruefe('Aniverse-Weg ist weg, ein Weg umgehängt', z.umgehaengt === 1 && g.streams.length === 2 && !g.streams.some((s) => s.platform === 'aniverse'), g.streams)
pruefe('Prime trägt „Aniverse“ als weiteren Kanal', JSON.stringify(g.streams[0]!.kanaele) === '["Aniverse"]', g.streams[0])
pruefe('Prime behält Deutsch-Schild und Adresse', g.streams[0]!.dub === true && g.streams[0]!.url.endsWith('B0C8WS43WW'), g.streams[0])
pruefe('ADN behält seine eigene Pille (eigene Seite, anderes Abo)', g.streams[1]!.platform === 'adn' && g.streams[1]!.kanaele === undefined, g.streams[1])

console.log('\nCrunchyroll bleibt eigener Weg, kommt nie an `kanaele`:')
const c = titelMit(1, [prime({ kanal: 'Crunchyroll' }), cr(), aniverse()])
ohneEigeneSeiteWirdKanal([c])
pruefe('Crunchyroll-Weg bleibt', c.streams.some((s) => s.platform === 'crunchyroll'), c.streams)
pruefe('`kanal` der Prime-Seite bleibt, Aniverse kommt zusätzlich in `kanaele`', c.streams[0]!.kanal === 'Crunchyroll' && c.streams[0]!.kanaele?.join() === 'Aniverse', c.streams[0])

console.log('\nWeg bleibt, wenn er sich nicht sicher anhängen lässt (und wird gezählt):')
const ohnePrime = titelMit(2, [aniverse(), adn()])
const zOhne = ohneEigeneSeiteWirdKanal([ohnePrime])
pruefe('Ohne Prime-Seite bleibt der Aniverse-Weg', zOhne.ohneZiel === 1 && zOhne.umgehaengt === 0 && ohnePrime.streams.length === 2, zOhne)
const zwei = titelMit(3, [prime(), prime({ url: 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA' }), aniverse()])
const zZwei = ohneEigeneSeiteWirdKanal([zwei])
pruefe('Bei zwei Prime-Seiten bleibt er (mehrdeutig)', zZwei.mehrdeutig === 1 && zwei.streams.length === 3 && zwei.streams.every((s) => !s.kanaele), zZwei)
const nein = titelMit(4, [prime(), aniverse({ dub: false })])
const zNein = ohneEigeneSeiteWirdKanal([nein])
pruefe('Eigenes Nein: Weg bleibt (Quelle weicht ab), Prime ohne Kanal', zNein.abweichend === 1 && nein.streams.length === 2 && !nein.streams[0]!.kanaele, zNein)
const eigene = titelMit(5, [prime(), aniverse({ url: 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.d4b9cb21-50af-a221-458b-22ba83c8996c', dub: true })])
const zEigene = ohneEigeneSeiteWirdKanal([eigene])
pruefe('Mit eigener Amazon-Adresse (andere Seite) bleibt der Weg', zEigene.mitAdresse === 1 && eigene.streams.length === 2, zEigene)
const suche = titelMit(6, [prime({ url: 'https://www.amazon.de/s?k=gunslinger' }), aniverse()])
pruefe('Eine Suchadresse ist keine Prime-Seite', ohneEigeneSeiteWirdKanal([suche]).ohneZiel === 1 && suche.streams.length === 2)
const entfernt = titelMit(7, [prime({ entferntAm: '2026-12-01' }), aniverse()])
pruefe('Ein Prime-Vermerk „nicht mehr im Katalog“ ist keine Seite', ohneEigeneSeiteWirdKanal([entfernt]).ohneZiel === 1)

console.log('\nTermine ohne Adresse werden Prime-Termine mit Kanal:')
const rel = (extra: Partial<Release> = {}): Release => ({ slug: 'g-aniverse', titleId: 3231, name: 'Gunslinger Girl', platform: 'aniverse', releaseType: 'batch', ...extra }) as Release
const t9 = titelMit(3231, [prime(), aniverse()])
const r1 = rel()
const rAdr = rel({ slug: 'mit-adresse', platformUrl: 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.x' })
const rAndererTitel = rel({ slug: 'anderer', titleId: 99 })
const zT = ohneEigeneSeiteWirdKanal([t9], [r1, rAdr, rAndererTitel])
pruefe('Termin wird Prime-Termin mit Kanal Aniverse und Adresse der Prime-Seite', r1.platform === 'primevideo' && r1.kanal === 'Aniverse' && r1.platformUrl?.endsWith('B0C8WS43WW') === true && zT.termine === 1, r1)
pruefe('Termin mit eigener Adresse bleibt Aniverse', rAdr.platform === 'aniverse' && rAdr.kanal === undefined, rAdr)
pruefe('Termin eines anderen Titels bleibt', rAndererTitel.platform === 'aniverse', rAndererTitel)
const t10 = titelMit(3231, [aniverse()])
const r2 = rel()
ohneEigeneSeiteWirdKanal([t10], [r2])
pruefe('Bleibt der Weg (keine Prime-Seite), bleibt auch der Termin Aniverse', r2.platform === 'aniverse' && r2.kanal === undefined, r2)

console.log('\nNoch einmal laufen lassen ändert nichts; kein doppelter Name:')
const doppelt = titelMit(8, [prime({ kanaele: ['Aniverse'] }), aniverse()])
ohneEigeneSeiteWirdKanal([doppelt])
pruefe('Name steht genau einmal', doppelt.streams[0]!.kanaele?.join() === 'Aniverse' && doppelt.streams.length === 1, doppelt.streams)
const nochmal = ohneEigeneSeiteWirdKanal([g])
pruefe('Zweiter Lauf: nichts mehr zu tun', nochmal.umgehaengt === 0 && g.streams.length === 2, nochmal)

console.log('\nProtokollzeile zählt jeden Weg:')
pruefe('Zeile nennt umgehängt und bleibt', kanalUmhaengungZeile({ umgehaengt: 2, termine: 1, ohneZiel: 1, mehrdeutig: 1, abweichend: 0, mitAdresse: 3 }) === '2 Wege ohne eigene Webseite (Aniverse) als Kanal an die Prime-Seite gehängt (1 Termine dazu); 5 bleiben (1 ohne Prime-Seite, 1 bei mehreren Prime-Seiten, 0 mit eigenem Nein, 3 mit eigener Adresse)')
pruefe('Ohne Fall bleibt die Zeile leer', kanalUmhaengungZeile({ umgehaengt: 0, termine: 0, ohneZiel: 0, mehrdeutig: 0, abweichend: 0, mitAdresse: 0 }) === '')

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nalle Zusicherungen halten')
