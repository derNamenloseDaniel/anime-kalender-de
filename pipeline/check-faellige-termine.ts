/**
 * Fällige Termine nachprüfen (23.12.2026, Issue 7911): welche fällig sind, dass JustWatch sie zuerst fragt (Bestätigung: `check-zweite-quelle.ts`) und dass
 * fällige Prime-Termine oben auf der Prüfliste der Erweiterung stehen. Aufruf: `npm run check:logic`.
 */
import { faelligeTermine, faelligeTitel, FAELLIG_JE_LAUF } from './lib/faellige-termine.ts'
import { warteschlange } from './lib/jw-schlange.ts'
import { addDays } from '../shared/time.ts'
import { mitFaelligen, primeKennung, UNGEMESSEN_TAGE, type PrimeMessung } from '../tools/prime-faellig.mjs'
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

console.log('\nNie gemessener Prime-Start (DRAMAtical Murder, 23.12.2026):')
{
  const seite = (n: number) => `https://watch.amazon.de/detail?gti=amzn1.dv.gti.aaaa-${n}`
  const start = (id: number, tag: string, o: Partial<Release> = {}): Release =>
    ({ slug: `auto-${id}-primevideo`, titleId: id, name: `Titel ${id}`, platform: 'primevideo', releaseType: 'batch', schedule: { firstEpisodeDate: tag, episodeCount: 12 }, platformUrl: seite(id), ...o }) as Release
  const auf = (r: Release, belege: PrimeMessung[] = [], events: ReleaseEvent[] = []) => mitFaelligen({}, events, [start(8, '2026-12-01', { platform: 'netflix' }), r, start(9, '2027-01-01')], HEUTE, belege).liste
  const drauf = (name: string, r: Release, belege: PrimeMessung[] = []) => pruefe(`auf der Liste: ${name}`, Object.keys(auf(r, belege)).join() === `amzn1.dv.gti.aaaa-${r.titleId}`, auf(r, belege))
  const nicht = (name: string, r: Release, belege: PrimeMessung[] = [], events: ReleaseEvent[] = []) => pruefe(`nicht auf der Liste: ${name}`, Object.keys(auf(r, belege, events)).length === 0, auf(r, belege, events))
  const beleg = (checkedAt: string, o: Partial<PrimeMessung> = {}): PrimeMessung => ({ anilistId: 1, platform: 'primevideo', checkedAt, dub: false, ...o })
  const dm = start(1, '2026-12-21')
  drauf('Termin ohne „≈“, nie gemessen', dm)
  drauf('vor dem Start gemessen, ohne Ja', dm, [beleg('2026-12-20')])
  drauf('nur ein anderer Titel gemessen', dm, [beleg('2026-12-22', { anilistId: 2, dub: true })])
  drauf('nur ein anderer Anbieter gemessen', dm, [beleg('2026-12-22', { platform: 'netflix', dub: true })])
  drauf('nur die Adresse festgehalten, nichts zum Ton', dm, [beleg('2026-12-22', { dub: undefined, note: 'Seite gefunden' })])
  drauf('Start heute', start(1, HEUTE))
  drauf('Start am Rand des Fensters', start(1, addDays(HEUTE, -UNGEMESSEN_TAGE)))
  nicht('Start vor dem Fenster', start(1, addDays(HEUTE, -UNGEMESSEN_TAGE - 1)))
  nicht('Start morgen', start(1, '2026-12-24'))
  nicht('vor dem Start mit Ja gemessen', dm, [beleg('2026-12-20', { dub: true })])
  nicht('vor dem Start am Kanal mit Ja gemessen', dm, [beleg('2026-12-20', { dub: undefined, kanalMessung: 'ja' })])
  nicht('am Starttag gemessen, auch mit Nein', dm, [beleg('2026-12-21')])
  nicht('mehrere Messungen, die jüngste zählt', dm, [beleg('2026-12-22'), beleg('2026-12-01')])
  nicht('widerlegt', start(1, '2026-12-21', { widerlegt: {} as never }))
  nicht('nur mit Untertiteln angekündigt', start(1, '2026-12-21', { sprache: 'omu' }))
  nicht('Disc', start(1, '2026-12-21', { releaseType: 'disc' }))
  const etwa = { firstEpisodeDate: '2026-12-01', episodeCount: 12, estimated: true }
  drauf('noch „≈“ nach drei Wochen, altes Ja', start(1, '2026-12-01', { schedule: etwa }), [beleg('2026-11-20', { dub: true })])
  nicht('noch „≈“, seit dem Start gemessen', start(1, '2026-12-01', { schedule: etwa }), [beleg('2026-12-02')])
  nicht('Wochenserie mit „≈“ und altem Ja (Folgen kommen einzeln)', start(1, '2026-12-01', { releaseType: 'weekly', schedule: etwa }), [beleg('2026-11-20', { dub: true })])
  const faellig = [ev('auto-1-primevideo', '2026-12-21')]
  nicht('fällig mit „≈“, seit dem Termin gemeldet', dm, [beleg('2026-12-22')], faellig)
  pruefe('fällig und nie gemessen: ein Eintrag mit Titel, Folgenzahl und Grund', JSON.stringify(auf(dm)['amzn1.dv.gti.aaaa-1']) === JSON.stringify({ titel: 'Titel 1', url: seite(1), erneut: 'Seit 21.12. als deutsch gemeldet, Ton nie an der Seite geprüft. Bitte melden', faellig: '2026-12-21', eintraege: [{ id: 1, name: 'Titel 1', folgen: 12, offen: true }] }), auf(dm))
  const zwei = mitFaelligen({}, [ev('auto-1-primevideo', '2026-12-10')], [start(1, '2026-12-10'), start(2, '2026-12-22')], HEUTE).liste
  pruefe('beide Arten gemischt: jüngste zuerst', Object.keys(zwei).join() === 'amzn1.dv.gti.aaaa-2,amzn1.dv.gti.aaaa-1', zwei)
}

console.log('\nVerdachtsfall ohne Stream:')
{
  const url = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.bbbb-1'
  const r = (id: number, o: Partial<Release> = {}): Release => ({ slug: `r${id}`, titleId: id, name: `Titel ${id}`, platform: 'primevideo', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-21', episodeCount: 12 }, platformUrl: url, widerlegt: {} as never, ...o }) as Release
  const verdacht = new Map([[1, { erneut: 'Bitte bestätigen' }]])
  const lauf = (releases: Release[], offen = {}) => mitFaelligen(offen, [], releases, HEUTE, [{ anilistId: 1, platform: 'primevideo', checkedAt: '2026-12-23', dub: false }], verdacht).liste
  const da = lauf([r(2, { platformUrl: 'https://www.amazon.de/dp/B0BBBBBBB2' }), r(1), r(3, { platformUrl: 'https://www.amazon.de/dp/B0BBBBBBB3' })])
  pruefe('steht mit Seite und Grund auf der Liste, auch gemessen und widerlegt; andere Titel nicht', JSON.stringify(da) === JSON.stringify({ 'amzn1.dv.gti.bbbb-1': { erneut: 'Bitte bestätigen', titel: 'Titel 1', url, eintraege: [{ id: 1, name: 'Titel 1', folgen: 12, offen: true }] } }), da)
  pruefe('ein vorhandener Auftrag bleibt', lauf([r(1)], { 'amzn1.dv.gti.bbbb-1': { titel: 'schon da' } })['amzn1.dv.gti.bbbb-1']?.titel === 'schon da')
  pruefe('anderer Anbieter oder ohne Seite: nichts', Object.keys(lauf([r(1, { platform: 'netflix' }), r(1, { platformUrl: undefined })])).length === 0)
}

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
