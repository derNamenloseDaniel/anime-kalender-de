/**
 * Fällige Termine nachprüfen (23.12.2026, Issue 7911): welche fällig sind, dass JustWatch sie zuerst fragt, wann JustWatch sie bestätigt und dass
 * fällige Prime-Termine oben auf der Prüfliste der Erweiterung stehen. Aufruf: `npm run check:logic`.
 */
import { faelligeTermine, faelligeTitel, FAELLIG_JE_LAUF } from './lib/faellige-termine.ts'
import { bestaetigeFaellige, jwBelegtTitel, type JwBefundKurz } from './lib/faellig-bestaetigung.ts'
import { warteschlange } from './lib/jw-schlange.ts'
import { mitFaelligen, primeKennung } from '../tools/prime-faellig.mjs'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-23'
const ev = (slug: string, date: string, o: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: `${slug}@${date}`, releaseSlug: slug, titleId: 1, name: slug, date, platform: 'primevideo', releaseType: 'batch', estimated: true, ...o }) as ReleaseEvent

console.log('\nWas ist fällig:')
{
  const events = [
    ev('alt', '2026-12-09'), ev('zu-alt', '2026-12-08'), ev('heute', HEUTE), ev('morgen', '2026-12-24'), ev('sicher', '2026-12-20', { estimated: false }),
    ev('tv', '2026-12-20', { platform: 'tv' }), ev('offen', '2026-12-19', { estimated: undefined, sprache: 'offen' }), ev('weg', '2026-12-18', { verpasst: {} as never }),
  ]
  pruefe('die letzten 14 Tage bis heute mit „≈“ oder „offen“, ohne TV und Ausgebliebene, jüngste zuerst', faelligeTermine(events, HEUTE).map((e) => e.releaseSlug).join() === 'heute,offen,alt', faelligeTermine(events, HEUTE).map((e) => e.releaseSlug))
  const viele = Array.from({ length: FAELLIG_JE_LAUF + 5 }, (_, i) => ev(`t${i}`, '2026-12-22', { titleId: 100 + i }))
  pruefe('die Titelmenge ist begrenzt', faelligeTitel(viele, HEUTE).size === FAELLIG_JE_LAUF, faelligeTitel(viele, HEUTE).size)
  pruefe('je Titel einmal', faelligeTitel([ev('a', HEUTE), ev('b', HEUTE)], HEUTE).size === 1)
}

console.log('\nJustWatch-Schlange:')
{
  const titel = (id: number): Title => ({ id, tmdbId: id, streams: [{ dub: true }], watchLinks: [{ url: 'https://x' }] }) as unknown as Title
  const befund = (geprueftAm: string) => ({ geprueftAm, tmdbId: 1, angebote: [] })
  const bestand = { '1': befund('2026-12-01'), '2': { ...befund('2026-12-22'), tmdbId: 2 }, '3': { ...befund(HEUTE), tmdbId: 3 } }
  const lauf = (faellig: Set<number>) => warteschlange({ titles: [titel(1), titel(2), titel(3)], bestand: bestand as never, tmdb: {}, grenze: '2026-12-10', heute: HEUTE, cartoonIds: new Set(), faellig }).map((t) => t.id).join()
  pruefe('ohne fällige Titel nur der alte Befund', lauf(new Set()) === '1', lauf(new Set()))
  pruefe('ein fälliger Titel von gestern kommt nach vorn, heute Geprüftes nicht erneut', lauf(new Set([2, 3])) === '2,1', lauf(new Set([2, 3])))
}

console.log('\nBestätigung durch JustWatch:')
{
  const rel = (o: Partial<Release> = {}): Release =>
    ({ slug: 's', titleId: 7, platform: 'primevideo', kanal: 'Aniverse', releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2026-12-21', estimated: true }, sources: ['https://a'], ...o }) as Release
  const jw = (o: Partial<JwBefundKurz> = {}): JwBefundKurz =>
    ({ geprueftAm: '2026-12-22', jwPfad: '/de/Serie/x', staffeln: [{}], angebote: [{ anbieter: 'Aniverse Amazon Channel', art: 'FLATRATE', audio: ['de', 'ja'] }], ...o })
  const r = rel()
  const k = bestaetigeFaellige([r], { '7': jw() }, HEUTE)
  pruefe('Anbieter mit deutschem Ton: „≈“ fällt weg, Quelle hängt an', k.join() === 's' && !r.schedule.estimated && r.sources?.length === 2 && r.quellen?.[0]?.url === 'https://www.justwatch.com/de/Serie/x', r)
  const offen = rel({ platform: 'crunchyroll', kanal: undefined, releaseType: 'movie', sprache: 'offen', schedule: { firstEpisodeDate: '2026-12-15' }, dateMeaning: undefined })
  pruefe('„offen“: bestätigter deutscher Ton klärt die Sprache', bestaetigeFaellige([offen], { '7': jw({ staffeln: undefined, angebote: [{ anbieter: 'Crunchyroll', art: 'FLATRATE', audio: ['de'] }] }) }, HEUTE).length === 1 && offen.sprache === undefined, offen)
  const nein = (name: string, release: Release, befund: JwBefundKurz | undefined) => pruefe(`Gegenfall: ${name}`, bestaetigeFaellige([release], befund ? { '7': befund } : {}, HEUTE).length === 0 && Boolean(release.schedule.estimated || release.sprache), release)
  nein('kein Befund', rel(), undefined)
  nein('ohne Treffer', rel(), jw({ ohneTreffer: true }))
  nein('ohne deutschen Ton', rel(), jw({ angebote: [{ anbieter: 'Aniverse Amazon Channel', art: 'FLATRATE', audio: ['ja'] }] }))
  nein('nur zum Kauf', rel(), jw({ angebote: [{ anbieter: 'Aniverse Amazon Channel', art: 'BUY', audio: ['de'] }] }))
  nein('anderer Kanal', rel(), jw({ angebote: [{ anbieter: 'Crunchyroll Amazon Channel', art: 'FLATRATE', audio: ['de'] }] }))
  nein('direkt statt Kanal', rel(), jw({ angebote: [{ anbieter: 'Amazon Prime Video', art: 'FLATRATE', audio: ['de'] }] }))
  nein('mehrere Staffeln', rel(), jw({ staffeln: [{}, {}] }))
  nein('Befund ohne Seite', rel(), jw({ jwPfad: undefined }))
  pruefe('am Starttag geprüft zählt', jwBelegtTitel(rel(), jw({ geprueftAm: '2026-12-21' })))
  nein('ADN auch mit Kanalangabe', rel({ platform: 'adn', kanal: 'Aniverse' }), jw())
  nein('vor dem Start geprüft', rel(), jw({ geprueftAm: '2026-12-20' }))
  nein('Wochenfolge', rel({ releaseType: 'weekly' }), jw())
  nein('Start in der Zukunft', rel({ schedule: { firstEpisodeDate: '2026-12-30', estimated: true } }), jw({ geprueftAm: '2026-12-30' }))
  nein('widerlegt', rel({ widerlegt: {} as never }), jw())
  nein('ADN bleibt aussen vor', rel({ platform: 'adn', kanal: undefined, sprache: 'offen' }), jw({ angebote: [{ anbieter: 'Animation Digital Network', art: 'FLATRATE', audio: ['de'] }] }))
  nein('Erscheinungstermin ohne „im Angebot“', rel({ dateMeaning: undefined }), jw())
  pruefe('Film ohne Staffeln zählt', jwBelegtTitel(rel({ releaseType: 'movie' }), jw({ staffeln: undefined })))
}

console.log('\nPrüfliste der Erweiterung:')
{
  const url = 'https://www.amazon.de/gp/video/detail/B0AAAAAAAA'
  const gti = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.abc-123'
  pruefe('Kennung aus ASIN und GTI', primeKennung(url) === 'B0AAAAAAAA' && primeKennung(gti) === 'amzn1.dv.gti.abc-123', [primeKennung(url), primeKennung(gti)])
  const releases = [{ slug: 'neu', platformUrl: gti }, { slug: 'alt', platformUrl: url }, { slug: 'ohne' }] as Release[]
  const events = [ev('alt', '2026-12-20', { releaseType: 'weekly', episode: 3 }), ev('neu', '2026-12-21'), ev('ohne', '2026-12-22'), ev('netflix', '2026-12-22', { platform: 'netflix' })]
  const { liste, ohneSeite } = mitFaelligen({ B0CCCCCCCC: { titel: 'x' }, B0AAAAAAAA: { titel: 'schon da', url } }, events, releases, HEUTE)
  const k = Object.keys(liste)
  pruefe('fällige Prime-Titel stehen oben, jüngste zuerst, ohne Doppel', k.join() === 'amzn1.dv.gti.abc-123,B0AAAAAAAA,B0CCCCCCCC', k)
  pruefe('vorhandener Eintrag behält seine Daten und bekommt den Grund', liste.B0AAAAAAAA?.titel === 'schon da' && liste.B0AAAAAAAA?.faellig === '2026-12-20' && /^Fällig seit 20\.12\.: Folge 3 /.test(liste.B0AAAAAAAA?.erneut ?? ''), liste.B0AAAAAAAA)
  pruefe('neuer Eintrag trägt die direkte Titelseite', liste['amzn1.dv.gti.abc-123']?.url === gti)
  pruefe('ohne Titelseite kein Eintrag, aber gezählt; andere Anbieter nicht', ohneSeite === 1, ohneSeite)
  const doppelt = mitFaelligen({}, [ev('ohne', '2026-12-22'), ev('ohne', '2026-12-21'), ev('neu', '2026-12-20'), ev('neu2', '2026-12-19')], [...releases, { slug: 'neu2', platformUrl: gti } as Release], HEUTE)
  pruefe('je Release einmal gezählt', doppelt.ohneSeite === 1, doppelt.ohneSeite)
  pruefe('gleiche Titelseite: der jüngste Termin gewinnt', doppelt.liste['amzn1.dv.gti.abc-123']?.faellig === '2026-12-20', doppelt.liste)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
