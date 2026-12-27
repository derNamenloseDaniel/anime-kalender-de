/**
 * Zusicherung (Daniel, 09.12.2026, zwei Bilder):
 * A) Wistoria Staffel 2 (12 Folgen): Crunchyroll zählt E13–E24 durch. Pille „Fg. 1–12“ und „gesehen bis … / 12“ zählen in der Staffel,
 *    wie der Folgenbereich (`shared/staffel-versatz.ts`); der Kalender behält die Nummer des Anbieters.
 * B) Das Band der Unterwelt: Netflix-Pille trägt „Fg. 24 ab 12.12.“ (ohne „≈“, Netflix nennt den Tag), der Kasten oben nennt keinen
 *    Anbieter, der Kalenderknopf sitzt als eigener, beschrifteter Knopf in der Ecke der Pille (Markenfarbe, ≥ 24 px).
 * Datenstand: Auszüge aus `public/data` vom 09.12.2026. Feste Zeit, keine Uhr. Aufruf: `npm run check:logic`.
 */
import { createElement, Fragment } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { PLATFORMS, type Release, type ReleaseEvent, type StreamLink, type Title } from '../shared/types.ts'
import { expandEvents, ergaenzteFolgen } from '../shared/logic.ts'
import { staffelVersatz } from '../shared/staffel-versatz.ts'
import { schreibeStaffelVersatz } from './bau/staffel-versatz-termine.ts'
import { gezaehlteFolgen, neuAnKarte, neuesteErschienen } from '../web/src/lib/gesehen.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { pillenAngaben } from '../web/src/components/detail/pille-unten.ts'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { naechsteFolgeAngabe, naechsteFolgeJePlattform, pillenAngabenMitFolge } from '../web/src/components/detail/pille-naechste-folge.tsx'
import { readFileSync } from 'node:fs'
import { kastenNotizText, kastenNotizVon, pillenHinweis } from '../web/src/components/detail/kasten-hinweise.ts'
import { KastenKopfblock } from '../web/src/components/detail/antwort-kasten-kopfblock.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { festeUhr } from '../tools/feste-uhr.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const t = translate as never
const HEUTE = '2026-12-09'
/* Die Systemuhr steht weit hinter HEUTE: Jede Stelle, die statt `today` die echte Uhr liest, zählt dann alle Folgen als erschienen und färbt die Prüfung rot (Leck 11.12.2026, Folge 6 der Testserie erschien am echten 11.12.). */
festeUhr('2030-01-01T12:00:00Z')
const JETZT = new Date('2026-12-09T13:00:00Z')

const wochen = (von: number, bis: number, start: string): Record<number, string> =>
  Object.fromEntries(Array.from({ length: bis - von + 1 }, (_, i) => [von + i, new Date(Date.parse(start) + i * 7 * 864e5).toISOString().slice(0, 10)]))

/* Wistoria Staffel 2, wörtlich aus releases.json/titles.json (09.12.2026). */
const wistoria: Release = {
  slug: 'cr-GW4HM7WK9',
  titleId: 182300,
  name: 'Wistoria: Wand and Sword Staffel 2',
  platform: 'crunchyroll',
  releaseType: 'weekly',
  schedule: {
    firstEpisodeDate: '2026-05-03',
    firstEpisodeNumber: 13,
    time: '15:00',
    episodeCount: 12,
    observed: wochen(13, 24, '2026-05-03'),
  },
  year: 2026,
  sources: ['https://www.crunchyroll.com/de/simulcastcalendar'],
} as Release
const wistoriaWeg = { platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/GW4HM7WK9/wistoria-wand-and-sword', dub: true, zugang: 'abo', dubRanges: [{ from: 1, to: 12, dub: true }] } as StreamLink
const wistoriaTitel = { id: 182300, slug: 'w', format: 'TV', episodes: 12, streams: [wistoriaWeg], watchLinks: [] } as unknown as Title

console.log('\nstaffelVersatz: nur wo der Anbieter über die Staffel hinaus zählt')
pruefe('Wistoria S2: Crunchyroll 13–24 bei 12 Folgen → 12', staffelVersatz(wistoria.schedule, 12) === 12)
pruefe('Daemons Netflix 12–24 bei 24 Folgen → 0', staffelVersatz({ firstEpisodeNumber: 12, episodeCount: 13 }, 24) === 0)
pruefe('Grenze: endet genau auf der Titelzahl (12–23 von 23) → 0', staffelVersatz({ firstEpisodeNumber: 12, episodeCount: 12 }, 23) === 0)
pruefe('Grenze: eine Folge darüber (12–24 von 23) → 11', staffelVersatz({ firstEpisodeNumber: 12, episodeCount: 13 }, 23) === 11)
pruefe('Horizonte S4 ab 137 im Gesamttitel (162) → 0', staffelVersatz({ firstEpisodeNumber: 137, episodeCount: 1 }, 162) === 0)
pruefe('Plan länger als der Titel → 0 (nichts belegt)', staffelVersatz({ firstEpisodeNumber: 13, episodeCount: 13 }, 12) === 0)
pruefe('ohne Titelzahl → 0', staffelVersatz(wistoria.schedule, undefined) === 0)
pruefe('Start bei Folge 1 → 0', staffelVersatz({ firstEpisodeNumber: 1, episodeCount: 24 }, 12) === 0)

console.log('\nWistoria: Pille „Fg. 1–12“ statt „1–24“')
pruefe('ergänzte Wochenfolgen in Staffelzählung: nichts über 12', ergaenzteFolgen(wistoriaWeg.dubRanges, [wistoria], 'crunchyroll', JETZT, 12).length === 0, ergaenzteFolgen(wistoriaWeg.dubRanges, [wistoria], 'crunchyroll', JETZT, 12))
const auskunft = folgenAuskunft({ releases: [wistoria], title: wistoriaTitel, t, releaseJePlattform: new Map([['crunchyroll', wistoria]]), today: HEUTE })
pruefe('Folgenangabe der Pille „Fg. 1–12“', auskunft(wistoriaWeg) === 'Fg. 1–12', auskunft(wistoriaWeg))

console.log('\nWistoria: „gesehen bis … / 12“')
const events = expandEvents(wistoria) as ReleaseEvent[]
const gesetzt = schreibeStaffelVersatz(events, new Map([[wistoria.slug, wistoria]]), new Map([[182300, wistoriaTitel]]))
pruefe('der Bau setzt den Versatz an alle 12 Termine', gesetzt === 12 && events.every((e) => e.staffelVersatz === 12), gesetzt)
pruefe('der Kalender behält Folge 13–24', events[0]?.episode === 13 && events.at(-1)?.episode === 24)
pruefe('neueste erschienene Folge: 12', neuesteErschienen(events, 182300, HEUTE, '14:00') === 12, neuesteErschienen(events, 182300, HEUTE, '14:00'))
pruefe('Crunchyroll-Folge 17 zählt als Folge 5', JSON.stringify(gezaehlteFolgen(events.find((e) => e.episode === 17)!)) === '[5,5]')
const letzte = events.at(-1)!
pruefe('„N neu“ an der Karte von Folge 24 (= 12) nach „gesehen bis 5“: 7', neuAnKarte(events, 182300, 5, [letzte], HEUTE, '14:00') === 7, neuAnKarte(events, 182300, 5, [letzte], HEUTE, '14:00'))
pruefe('„N neu“: gebündelte Karte zählt ihre letzte Folge', neuAnKarte(events, 182300, 5, [events.at(-2)!, letzte], HEUTE, '14:00') === 7)
pruefe('„N neu“: letzter Termin der Karte ohne Folgennummer → der erste zählt', neuAnKarte(events, 182300, 5, [letzte, { ...letzte, episode: undefined }], HEUTE, '14:00') === 7)
pruefe('„N neu“: Karte einer älteren Folge trägt keine Marke', neuAnKarte(events, 182300, 5, [events[3]!], HEUTE, '14:00') === 0)
pruefe('„N neu“: ohne Eintrag keine Marke', neuAnKarte(events, 182300, undefined, [letzte], HEUTE, '14:00') === 0)
pruefe('… und die Wochenansicht ruft es mit der ganzen Karte auf', readFileSync('web/src/components/WeekView.tsx', 'utf8').includes('neu={neuAnKarte(p.data.events, ev.titleId, bis, [ev, ...weitere], todayIso(), nowHhMm())}'))
const tvTermin = { ...events[0]!, platform: 'tv', releaseSlug: 'tv' } as ReleaseEvent
delete tvTermin.staffelVersatz
pruefe('TV-Termin bekommt keinen Versatz', schreibeStaffelVersatz([tvTermin], new Map([['tv', { ...wistoria, slug: 'tv', platform: 'tv' } as Release]]), new Map([[182300, wistoriaTitel]])) === 0)

console.log('\nWeitere Fälle derselben Klasse (Bestand 09.12.2026)')
/* 86 Teil 2: ADN führt die zwölf Folgen als Katalog 12–23. */
const adn86 = {
  releaseSlug: 'adn-86',
  titleId: 131586,
  platform: 'adn',
  releaseType: 'batch',
  katalog: 'ganz',
  date: '2026-10-08',
  episode: 12,
  episodeCount: 12,
  staffelVersatz: 11,
} as unknown as ReleaseEvent
pruefe('Katalog-Batch 12–23 zählt als Folge 1–12', JSON.stringify(gezaehlteFolgen(adn86)) === '[1,12]', gezaehlteFolgen(adn86))
/* JoJo Steel Ball Run 2nd & 3rd STAGE: Netflix-Wochenserie Folge 2–12, der Titel hat 11 Folgen; im Testplan sind am 09.12. Folge 2–5 erschienen. */
const jojo = {
  slug: 'steel-ball-run-2nd-3rd-stage',
  titleId: 210482,
  name: 'Steel Ball Run',
  platform: 'netflix',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2026-11-13', firstEpisodeNumber: 2, episodeCount: 11, observed: wochen(2, 12, '2026-11-13') },
  year: 2026,
  sources: ['https://www.netflix.com/title/x'],
} as unknown as Release
const jojoWeg = { platform: 'netflix', url: 'https://www.netflix.com/title/x', dub: true, zugang: 'abo' } as StreamLink
const jojoTitel = { id: 210482, slug: 'j', format: 'TV', episodes: 11, streams: [jojoWeg], watchLinks: [] } as unknown as Title
const jojoAngabe = folgenAuskunft({ releases: [jojo], title: jojoTitel, t, releaseJePlattform: new Map([['netflix', jojo]]), today: HEUTE })(jojoWeg)
pruefe('laufende Wochenserie 2–5 von 11 zählt als „Fg. 1–4“ (Staffelzählung)', jojoAngabe === 'Fg. 1–4', jojoAngabe)
/* Uhr-Leck 11.12.2026: Jeder Zweig der Wochenserien- und Bereichs-Angabe zählt „erschienen“ nach `today`, nie nach der Systemuhr (hier 2030). */
const uhrTitel = { id: 9, slug: 'u', format: 'TV', episodes: 24, streams: [], watchLinks: [] } as unknown as Title
const uhrBasis = { titleId: 9, name: 'Uhr', platform: 'netflix', year: 2026, sources: ['x'] }
const uhrAngabe = (releases: Release[], weg: Record<string, unknown>): string =>
  folgenAuskunft({ releases, title: uhrTitel, t, releaseJePlattform: new Map([['netflix', releases[0]!]]), today: HEUTE })({ platform: 'netflix', url: 'https://www.netflix.com/title/u', dub: true, ...weg } as StreamLink)
const abwurf = { ...uhrBasis, slug: 'u1', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-09-01', firstEpisodeNumber: 1, episodeCount: 1 } } as unknown as Release
const lueckenWoche = { ...uhrBasis, slug: 'u2', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-11-13', firstEpisodeNumber: 6, episodeCount: 10, observed: wochen(6, 15, '2026-11-13') } } as unknown as Release
const geschaetztWoche = { ...uhrBasis, slug: 'u3', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-11-13', firstEpisodeNumber: 1, episodeCount: 10, estimated: true, observed: wochen(1, 4, '2026-11-13') } } as unknown as Release
const geschaetztBatch = { ...uhrBasis, slug: 'u4', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-20', firstEpisodeNumber: 7, episodeCount: 1, estimated: true } } as unknown as Release
pruefe('Uhr: Abwurf Folge 1 plus Wochenserie ab 6 (Lücke) zählt „5 Fg.“', uhrAngabe([abwurf, lueckenWoche], {}) === '5 Fg.', uhrAngabe([abwurf, lueckenWoche], {}))
pruefe('Uhr: beobachtete Folge 1–4 einer geschätzten Wochenserie trägt kein „≈“', uhrAngabe([geschaetztWoche], {}) === 'Fg. 1–4', uhrAngabe([geschaetztWoche], {}))
const ergaenztWeg = { dubRanges: [{ from: 2, to: 8, dub: true }], ergaenzteFolgen: [7] }
pruefe('Uhr: ergänzte Folge 7 am noch nicht erschienenen Termin (20.12.) trägt kein „≈“', uhrAngabe([geschaetztBatch], ergaenztWeg) === 'Fg. 2–8', uhrAngabe([geschaetztBatch], ergaenztWeg))
const unten = (abzeichen: string) =>
  pillenAngaben({ title: jojoTitel, s: jojoWeg, releases: [{ ...jojo, schedule: { ...jojo.schedule, firstEpisodeDate: '2026-12-20', observed: {} } } as Release], folgenAngabe: '', today: HEUTE, t, abzeichen }).unten ?? ''
pruefe('Abzeichen nennt den Tag: „ab 20.12.2026“ entfällt in der Zeile', !unten('Fg. 2 ab 20.12.').includes('20.12.2026'), unten('Fg. 2 ab 20.12.'))
pruefe('… auch mit „≈“ im Abzeichen', !unten('Fg. 2 ab ≈ 20.12.').includes('20.12.2026'), unten('Fg. 2 ab ≈ 20.12.'))
pruefe('anderer Tag im Abzeichen: „ab 20.12.2026“ bleibt', unten('Fg. 3 ab 27.12.').includes('20.12.2026'), unten('Fg. 3 ab 27.12.'))
pruefe('der Bau ruft den Versatz auf', readFileSync('pipeline/bau/10-termine.ts', 'utf8').includes('schreibeStaffelVersatz(events, new Map(releases.map((r) => [r.slug, r])), titles)'))

/* Das Band der Unterwelt, Auszug 09.12.2026 mit Daniels Bild: Netflix zeigt Folge 23, „Folge 24 – Verfügbar ab 12. Dezember“. */
const NETFLIX_HINWEIS = 'Gesamtzahl 24 durch Crunchyroll belegt (Finale am 10.10.), von Netflix nicht genannt.'
const crDaemons = { slug: 'cr-daemons', titleId: 195600, name: 'Das Band der Unterwelt', platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-04-04', lastEpisodeDate: '2026-10-10', time: '18:00', episodeCount: 24, observed: wochen(1, 24, '2026-04-25') }, year: 2026, sources: ['https://crunchyroll.com/de/series/GT00371630'] } as unknown as Release
const nfDaemons = (observed24: boolean): Release => ({
  slug: 'das-band-der-unterwelt-netflix',
  titleId: 195600,
  name: 'Das Band der Unterwelt',
  platform: 'netflix',
  platformUrl: 'https://www.netflix.com/title/82719204',
  releaseType: 'weekly',
  hinweis: NETFLIX_HINWEIS,
  schedule: {
    firstEpisodeDate: '2026-09-19',
    firstEpisodeNumber: 12,
    episodeCount: 13,
    wochentage: [6],
    observed: observed24 ? { 12: '2026-09-19', 15: '2026-10-10', 24: '2026-12-12' } : { 12: '2026-09-19', 15: '2026-10-10' },
    belegtBis: { folge: 23, am: HEUTE },
  },
  year: 2026,
  sources: ['https://www.netflix.com/title/82719204'],
}) as unknown as Release
const daemonsWege = [
  { platform: 'crunchyroll', url: 'https://crunchyroll.com/de/series/GT00371630', dub: true, zugang: 'abo', dubRanges: [{ from: 1, to: 24, dub: true }] },
  { platform: 'netflix', url: 'https://www.netflix.com/title/82719204', dub: true, zugang: 'abo', dubRanges: [{ from: 1, to: 23, dub: true }] },
  { platform: 'disneyplus', url: 'https://www.disneyplus.com/de-de/browse/entity-8cc06990', dub: true, zugang: 'abo', dubRanges: [{ from: 1, to: 23, dub: true }] },
] as StreamLink[]
const daemonsTitel = { id: 195600, slug: 'd', format: 'TV', episodes: 24, streams: daemonsWege, watchLinks: [] } as unknown as Title

console.log('\nDaemons: „Fg. 24 ab 12.12.“ an der Netflix-Pille')
const belegt = naechsteFolgeAngabe(naechsteFolgeJePlattform([crDaemons, nfDaemons(true)], HEUTE).get('netflix'), t)
pruefe('Netflix nennt den Tag: „Fg. 24 ab 12.12.“', belegt?.text === 'Fg. 24 ab 12.12.', belegt)
pruefe('vorgelesen „Folge 24 ab 12.12.2026“', belegt?.vorlesen === 'Folge 24 ab 12.12.2026', belegt)
const geschaetzt = naechsteFolgeAngabe(naechsteFolgeJePlattform([crDaemons, nfDaemons(false)], HEUTE).get('netflix'), t)
pruefe('fortgeschriebener Tag: „Fg. 24 ab ≈ 12.12.“', geschaetzt?.text === 'Fg. 24 ab ≈ 12.12.', geschaetzt)
pruefe('Crunchyroll legt nichts nach: kein Abzeichen', !naechsteFolgeJePlattform([crDaemons, nfDaemons(true)], HEUTE).has('crunchyroll'))
pruefe('belegte Uhrzeit hängt an: „Fg. 4 ab 28.11. 17:00“', naechsteFolgeAngabe({ platform: 'crunchyroll', von: 4, bis: 4, date: '2026-11-28', time: '17:00', geschaetzt: false }, t)?.text === 'Fg. 4 ab 28.11. 17:00')
pruefe('festgelegte Uhrzeit (≈) bleibt weg', naechsteFolgeAngabe({ platform: 'netflix', von: 4, bis: 4, date: '2026-11-28', time: '09:00', timeEstimated: true, geschaetzt: true }, t)?.text === 'Fg. 4 ab 28.11.')

const nfBatch = {
  slug: 'das-band-der-unterwelt-netflix-folge-1-11',
  titleId: 195600,
  name: 'Das Band der Unterwelt',
  platform: 'netflix',
  releaseType: 'batch',
  dateMeaning: 'available-from',
  schedule: { firstEpisodeDate: '2026-09-12', firstEpisodeNumber: 1, episodeCount: 11 },
  year: 2026,
  sources: ['https://www.netflix.com/title/82719204'],
} as unknown as Release
const releases = [crDaemons, nfBatch, nfDaemons(true)]
const jePlattform = new Map(releases.map((r) => [r.platform, r]))
const zeilen = streamZeilen({
  sortiertNachZugang: sortiereNachZugang({ title: daemonsTitel }),
  title: daemonsTitel,
  t,
  today: HEUTE,
  folgenAngabeFuer: folgenAuskunft({ releases, title: daemonsTitel, t, releaseJePlattform: jePlattform, today: HEUTE }),
  dubZeilen: () => [],
  releaseJePlattform: jePlattform,
  streamReleases: [],
  releases,
  tvVorbei: [],
})
const html = renderToStaticMarkup(createElement(Fragment, null, ...zeilen))
const pilleVon = (name: string) => html.split('<div data-pille="true" class="relative flex min-w-0 max-w-full').find((s) => s.includes(`>${name}<`)) ?? ''
const netflix = pilleVon('Netflix')
pruefe('Netflix-Pille trägt das Abzeichen „Fg. 24 ab 12.12.“', /data-folge-ab[^>]*aria-label="Folge 24 ab 12\.12\.2026"/.test(netflix) && netflix.includes('>Fg. 24 ab 12.12.<'), netflix.slice(0, 600))
pruefe('Netflix-Pille: Spanne 1–23 bleibt lesbar', netflix.includes('Fg. 1–23'), netflix.slice(0, 600))
pruefe('Disney+-Pille: 1–23, kein Abzeichen', pilleVon('Disney+').includes('Fg. 1–23') && !pilleVon('Disney+').includes('data-folge-ab'))
const kanalWeg = { ...daemonsWege[1]!, kanal: 'Probekanal' } as StreamLink
const kanal = pillenAngabenMitFolge({ title: daemonsTitel, s: kanalWeg, releases, folgenAngabe: '', today: HEUTE, t })
pruefe('Kanal-Weg desselben Anbieters trägt kein Abzeichen', !renderToStaticMarkup(createElement(Fragment, null, kanal.unten)).includes('data-folge-ab'))
/* Der Tooltip rendert erst beim Öffnen; geprüft werden die Auswahl und ihr Aufruf an der Pille. */
pruefe('Netflix-Hinweis für den Tooltip der Netflix-Pille', pillenHinweis(releases, 'netflix') === NETFLIX_HINWEIS && pillenHinweis(releases, 'crunchyroll') === '')
/* Die Pille bekommt den Hinweis als `titel` (Tooltip): an den Props der gerenderten Elemente nachgesehen, nicht am Quelltext. */
const titelVon = (name: string) => (zeilen as { props: { name?: unknown; titel?: string } }[]).find((z) => renderToStaticMarkup(z.props.name as never) === name)?.props.titel ?? ''
pruefe('… die Netflix-Pille trägt ihn im Tooltip', titelVon('Netflix').includes(NETFLIX_HINWEIS), titelVon('Netflix'))
pruefe('… die Crunchyroll-Pille nicht', !titelVon('Crunchyroll').includes('Gesamtzahl'), titelVon('Crunchyroll'))

console.log('\nKalenderknopf in der Ecke der Pille')
pruefe('Knopf steht in der Hülle der Netflix-Pille', /<button[^>]*aria-label="In den Kalender: Netflix"/.test(netflix), netflix.slice(-900))
pruefe('Eckplatz unten rechts', netflix.includes('absolute -bottom-1.5 -right-1.5'), netflix.slice(-900))
pruefe('Knopf: Rand und Tönung in Netflix-Rot', netflix.includes(`box-shadow:0 0 0 1.5px ${PLATFORMS.netflix.color};background-color:${PLATFORMS.netflix.color}26`), netflix.slice(-900))
pruefe('sichtbar 24 px (size-6), Trefferfläche über TIPPFLAECHE', /<button[^>]*class="grid size-6 /.test(netflix), netflix.slice(-900))
pruefe("kein Kalenderknopf neben der Pille (`size-11`)", !netflix.includes("grid size-11"))
pruefe('die Pille lässt dem Eckknopf Platz (pr-6)', netflix.includes('pr-6'))

console.log('\nKasten oben: keine Zeile nennt einen Anbieter')
const notiz = kastenNotizText(kastenNotizVon(releases, HEUTE), new Set(daemonsWege.map((s) => s.platform)))
pruefe('Netflix-Hinweis wandert an die Pille, nicht in den Kasten', notiz === undefined, notiz)
pruefe('ohne Netflix-Pille bleibt er im Kasten', kastenNotizText(nfDaemons(true), new Set(['crunchyroll'])) === NETFLIX_HINWEIS)
const kopfEingabe = {
  antwort: { art: 'fertig' },
  title: daemonsTitel,
  today: HEUTE,
  T: t,
  haupt: 'Alle 24 Folgen auf Deutsch',
  gedaempft: false,
  neben: '',
  zaehl: '',
  umschalter: { aktivDisc: false, streamLeer: false, discLeer: true, onWahl: () => undefined },
  notiz,
  nachleger: ['Netflix: Folge 24 am Sa 12.12.'],
}
const kopf = renderToStaticMarkup(createElement(KastenKopfblock, kopfEingabe as never))
const anbieterImKopf = Object.values(PLATFORMS).map((p) => p.name).filter((n) => kopf.replace(/<[^>]+>/g, ' ').includes(n))
pruefe('Kopf des Kastens nennt keinen Anbieternamen', anbieterImKopf.length === 0, anbieterImKopf)

console.log('\nTokyo Revengers (Disney+): Deutsch endet am 25.12., Japan laut AniList am 26.12.')
const revengers = { slug: 'tr', titleId: 178083, name: 'Tokyo Revengers', platform: 'disneyplus', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-10-02', time: '19:00', episodeCount: 13 }, sources: [] } as unknown as Release
const revengersWeg = { platform: 'disneyplus', url: 'https://www.disneyplus.com/browse/entity-d45b72d4', dub: true } as StreamLink
const revengersTitel = { id: 178083, slug: 'tr', format: 'TV', episodes: 13, jpYear: 2026, jpEnd: '2026-12-26', streams: [revengersWeg], watchLinks: [] } as unknown as Title
const revengersPille = (today: string, release = revengers, weg = revengersWeg): string =>
  folgenAuskunft({ releases: [release], title: revengersTitel, t, releaseJePlattform: new Map([['disneyplus', release]]), today })(weg)
pruefe('am letzten deutschen Tag zählt der Wochenplan', revengersPille('2026-12-25') === 'Fg. 1–12', revengersPille('2026-12-25'))
pruefe('Tag danach, Japan noch offen: alle 13 Folgen', revengersPille('2026-12-26') === 'Fg. 1–13', revengersPille('2026-12-26'))
pruefe('Japan zu Ende: Folgenzahl des Titels', revengersPille('2026-12-28') === '13 Fg.', revengersPille('2026-12-28'))
pruefe('Termin „Synchro offen“ belegt kein Deutsch: keine Zahl', revengersPille('2026-12-26', { ...revengers, sprache: 'offen' } as unknown as Release) === '')
pruefe('Weg ohne Sprachurteil: keine Zahl', revengersPille('2026-12-26', revengers, { ...revengersWeg, dub: undefined } as StreamLink) === '')
pruefe('Plan noch vor dem Start: keine Zahl', revengersPille('2026-10-01') === '', revengersPille('2026-10-01'))
pruefe('kein Wochenplan (alles auf einmal), Japan offen: keine Zahl', revengersPille('2026-12-26', { ...revengers, releaseType: 'batch' } as unknown as Release) === '')

if (verletzt) {
  console.error(`\n✖ ${verletzt} Verletzung(en)`)
  process.exit(1)
}
console.log('\n✓ Pille, Zähler, Kasten und Kalenderknopf in Ordnung')
