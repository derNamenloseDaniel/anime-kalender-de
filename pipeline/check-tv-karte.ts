/**
 * Zusicherung zur TV-Karte im Titel-Panel (Daniel, 27.12.2026, Black Fox auf ProSieben MAXX am 08.01.2027 um 20:15): Der Termin ist die
 * größte Schrift, die Quelle steht als Text da, der Livestream-Knopf ist vor dem Beginn ein grauer Umriss und erst gefüllt, wenn das
 * Programm die Sendung gerade zeigt. Vier Zustände (vorher, Sendetag, läuft, vorbei), dazu „Ende unbekannt“, mehrere Termine und Sender
 * ohne Livestream. Gerendert wird der echte Weg (`terminPillen`, `tvVorbeiPillen`, `KastenPillen`) mit gestellter Uhr. Aufruf: `npm run check:logic`.
 */
import { createElement, Fragment, type ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Release, Title } from '../shared/types.ts'
import { todayIso } from '../shared/time.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { tvVorbeiPillen } from '../web/src/components/detail/tv-vorbei.tsx'
import { terminPillen } from '../web/src/components/detail/wege-zeilen.tsx'
import { tvZuletzt } from '../web/src/lib/tv-zuletzt.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const QUELLE = 'https://www.anime2you.de/news/900001/probe/'
const LIVE = 'https://www.joyn.de/play/live-tv?channel_id=5'
const TITEL = { id: 900101, slug: 'probe', format: 'MOVIE', streams: [], watchLinks: [] } as unknown as Title

const film = (extra: object = {}): Release =>
  ({ slug: 'probe-film', titleId: 900101, name: 'Probe', platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'movie', schedule: { firstEpisodeDate: '2027-01-08', time: '20:15' }, year: 2027, sources: [QUELLE], quellen: [{ url: QUELLE, name: 'anime2you.de' }], ...extra }) as unknown as Release
const FILM_IM_PROGRAMM = film({ sendungen: [{ start: '2027-01-08T20:15', ende: '2027-01-08T22:00' }] })
/** Drei Folgen an drei Tagen, die ersten beiden stehen im Programm. */
const serie = (extra: object = {}): Release =>
  film({
    slug: 'probe-serie',
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: '2026-12-28', firstEpisodeNumber: 12, episodeCount: 3, observed: { 12: '2026-12-28', 13: '2026-12-29', 14: '2026-12-30' }, zeiten: { 12: '18:25', 13: '18:30', 14: '18:50' } },
    sendungen: [
      { start: '2026-12-28T18:25', ende: '2026-12-28T18:55', folge: 'Der Schwur des Falken', nr: 12, url: 'https://tv.de/sendung/r/s,12/' },
      { start: '2026-12-29T18:30', ende: '2026-12-29T18:55', folge: 'Aufbruch', nr: 13, url: 'https://tv.de/sendung/r/s,13/' },
    ],
    ...extra,
  })

const html = (els: ReactElement[]): string => renderToStaticMarkup(createElement(Fragment, null, ...els))
/** Die Karten zur gestellten Berliner Zeit (Winterzeit, UTC+1). */
function karten(rs: Release[], berlin: string): string {
  const zurueck = festeUhr(`${berlin}:00+01:00`)
  try {
    return html(terminPillen(rs, TITEL, rs, todayIso(), (() => '') as never))
  } finally {
    zurueck()
  }
}
const text = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const zaehle = (h: string, wort: string): number => h.split(wort).length - 1
const liveKnopf = (h: string): string => /<a [^>]*joyn\.de[^>]*>/.exec(h)?.[0] ?? ''
const name = (knopf: string): string => /aria-label="([^"]*)"/.exec(knopf)?.[1] ?? ''
const gross = (h: string): string => text(/<p data-termin-gross[^>]*>.*?<\/p>/.exec(h)?.[0] ?? '')
const kalender = (h: string): number => zaehle(h, 'aria-label="In den Kalender übernehmen"')

console.log('\nVorher, zwölf Tage vor dem Film:')
{
  const h = karten([film()], '2026-12-27T10:00')
  pruefe('der Termin steht groß da: „Fr 08.01. · 20:15 Uhr“', gross(h) === 'Fr 08.01. · 20:15 Uhr', text(h))
  pruefe('… in TV-Farbe und als einzige in dieser Größe, nichts ist größer', /data-termin-gross="true" class="text-t2 [^"]*text-ak-tv/.test(h) && zaehle(h, 'text-t2') === 1 && !h.includes('text-t1'), h.slice(0, 600))
  pruefe('darunter „in 12 Tagen · laut anime2you.de“', text(h).includes('20:15 Uhr in 12 Tagen · laut anime2you.de'), text(h))
  pruefe('die Quelle ist ein Textlink', h.includes(`href="${QUELLE}"`) && zaehle(h, QUELLE) === 1)
  pruefe('der Knopf sagt „Livestream ab 20:15“, nicht „live“', text(h).endsWith('Livestream ab 20:15') && !text(h).includes('MAXX live'), text(h))
  pruefe('… klein und nur Umriss, 44 px hoch', liveKnopf(h).includes('text-t4') && !liveKnopf(h).includes('bg-') && liveKnopf(h).includes('min-h-11'), liveKnopf(h))
  pruefe('… der Hinweis, auch vorgelesen, nennt Ziel und Beginn', name(liveKnopf(h)) === 'Livestream ab 20:15. Öffnet ProSieben MAXX auf Joyn. Der Film läuft dort erst am 08.01. um 20:15.', name(liveKnopf(h)))
  pruefe('… führt zum Sender, neuer Tab', liveKnopf(h).includes(`href="${LIVE}"`) && liveKnopf(h).includes('target="_blank"') && liveKnopf(h).includes('rel="noopener"'))
  pruefe('ein Kalenderknopf, sonst kein runder Knopf (Fernseh-Zeichen entfällt)', kalender(h) === 1 && zaehle(h, 'size-11') === 1)
  pruefe('kein „Läuft“', !text(h).includes('Läuft'))
  pruefe('ein Tag vorher: „morgen“', text(karten([film()], '2027-01-07T23:59')).includes('Uhr morgen ·'))
  pruefe('zwei Tage vorher: „in 2 Tagen“', text(karten([film()], '2027-01-06T10:00')).includes('Uhr in 2 Tagen ·'))
}

console.log('\nSendetag vor dem Beginn:')
{
  const h = karten([film()], '2027-01-08T17:05')
  pruefe('„Heute 20:15 Uhr“ und „in 3 Std. 10 Min.“', gross(h) === 'Heute 20:15 Uhr' && text(h).includes('in 3 Std. 10 Min. · laut'), text(h))
  pruefe('der Hinweis sagt „erst heute um 20:15“', name(liveKnopf(h)).endsWith('Der Film läuft dort erst heute um 20:15.'), name(liveKnopf(h)))
  pruefe('kein Kalenderknopf für heute', kalender(h) === 0)
  pruefe('eine Minute vorher noch grau', liveKnopf(karten([FILM_IM_PROGRAMM], '2027-01-08T20:14')).includes('data-live="ruhig"') && text(karten([FILM_IM_PROGRAMM], '2027-01-08T20:14')).includes('in 1 Min.'))
}

console.log('\nLäuft (Beginn und Ende stehen im Programm):')
for (const [um, laeuft] of [['20:15', true], ['21:59', true], ['22:00', false]] as const) {
  const h = karten([FILM_IM_PROGRAMM], `2027-01-08T${um}`)
  pruefe(`${um}: „Läuft gerade“ ${laeuft ? 'ja' : 'nein'}`, text(h).includes('Läuft gerade') === laeuft, text(h))
}
{
  const h = karten([FILM_IM_PROGRAMM], '2027-01-08T20:47')
  pruefe('„seit 20:15 Uhr“ groß, Knopf „Jetzt live ansehen“ farbig gefüllt', gross(h) === 'seit 20:15 Uhr' && text(h).endsWith('Jetzt live ansehen') && liveKnopf(h).includes('bg-ak-akzent') && !liveKnopf(h).includes('border'), text(h))
  pruefe('der Hinweis sagt nicht mehr „erst“', name(liveKnopf(h)) === 'Jetzt live ansehen. Öffnet ProSieben MAXX auf Joyn.', name(liveKnopf(h)))
  pruefe('kein zweiter Termin erfunden', !text(h).includes('Nächste'))
}

console.log('\nBegonnen, aber keine Quelle nennt das Ende:')
{
  const h = karten([film()], '2027-01-08T20:15')
  pruefe('die Karte bleibt: „Heute 20:15 Uhr“, „Ende nicht bekannt“', gross(h) === 'Heute 20:15 Uhr' && text(h).includes('hat begonnen, Ende nicht bekannt · laut'), text(h))
  pruefe('sie behauptet nicht, dass der Film läuft', !/Läuft|Jetzt live|seit/.test(text(h)) && liveKnopf(h).includes('data-live="ruhig"'), text(h))
  pruefe('der Knopf nennt den Beginn im Hinweis', name(liveKnopf(h)) === 'Livestream. Öffnet ProSieben MAXX auf Joyn. Beginn war um 20:15.', name(liveKnopf(h)))
}

console.log('\nVorbei (nur wenn es keinen anderen Weg gibt):')
{
  const zwei = [film(), film({ slug: 'probe-alt', sender: 'TOGGO', schedule: { firstEpisodeDate: '2026-11-01', time: '11:00' } })]
  const h = html(tvVorbeiPillen(tvZuletzt(zwei, '2027-01-09', '10:00'), 'Probe', '2027-01-09', 'Kein Termin.'))
  pruefe('je Sender eine Karte mit dem letzten Termin samt Jahr', zaehle(h, 'data-tv-karte="vorbei"') === 2 && gross(h) === '08.01.2027 · 20:15 Uhr' && text(h).includes('01.11.2026 · 11:00 Uhr'), text(h))
  pruefe('kein Livestream, kein Kalender, kein „läuft“', !h.includes('joyn.de') && kalender(h) === 0 && !/Läuft|in \d/.test(text(h)), text(h))
  pruefe('„zuletzt“, in Grau statt TV-Farbe', text(h).includes('zuletzt · laut') && !h.includes('text-ak-tv'), text(h))
}

console.log('\nSerie mit mehreren Terminen:')
{
  const h = karten([serie()], '2026-12-28T18:40')
  pruefe('laufende Folge groß „seit 18:25 Uhr“, darunter Folge und nächster Termin', gross(h) === 'seit 18:25 Uhr' && text(h).includes('Fg. 12 · Der Schwur des Falken · laut tv.de') && text(h).includes('Nächste: Fg. 13 · Di 29.12. 18:30'), text(h))
  pruefe('die Quelle führt zur laufenden Sendung', h.includes('s,12/') && !h.includes('s,13/'))
  pruefe('der Kalenderknopf bleibt neben „Läuft gerade“', kalender(h) === 1)
  const danach = karten([serie()], '2026-12-28T18:55')
  pruefe('nach dem Ende gilt die nächste Folge: „Di 29.12. · 18:30 Uhr“, grau', gross(danach) === 'Di 29.12. · 18:30 Uhr' && text(danach).includes('morgen · Fg. 13 · Aufbruch') && liveKnopf(danach).includes('data-live="ruhig"'), text(danach))
  pruefe('… der Hinweis spricht von der Folge', name(liveKnopf(danach)).endsWith('Die Folge läuft dort erst am 29.12. um 18:30.'), name(liveKnopf(danach)))
}

console.log('\nZwei Sender, einer ohne Livestream:')
{
  const h = karten([serie(), serie({ slug: 'probe-toggo', sender: 'TOGGO plus' })], '2026-12-28T17:40')
  const [maxx = '', toggo = ''] = h.split('data-tv-karte=').slice(1)
  pruefe('zwei Karten, jede mit eigenem Termin', gross(maxx) === 'Heute 18:25 Uhr' && gross(toggo) === 'Heute 18:25 Uhr' && zaehle(h, 'data-tv-karte=') === 2, text(h))
  pruefe('nur ProSieben MAXX hat den Livestream-Knopf', maxx.includes(LIVE) && !toggo.includes('data-live') && !toggo.includes('joyn'))
  const laeuft = karten([serie({ sender: 'TOGGO plus' })], '2026-12-28T18:40')
  pruefe('ohne Livestream steht „Läuft gerade“, aber kein Knopf', text(laeuft).includes('Läuft gerade') && !text(laeuft).includes('Jetzt live'), text(laeuft))
}

console.log('\nIm Kasten: die ganze Breite')
{
  const stream = { ...film(), slug: 'probe-stream', platform: 'netflix', sender: undefined } as unknown as Release
  const pillen = terminPillen([film(), stream], TITEL, [], '2026-12-27', (() => '') as never)
  const h = renderToStaticMarkup(createElement(KastenPillen, { pillen, mitBereichen: true, gruppeVon: (p) => ((p as ReactElement).key === 'probe-film' ? 'tv' : 'abo'), kostenlosKopf: undefined, T: (k: string) => k }))
  const zelle = (marke: string): string => /class="([^"]*)"[^>]*>$/.exec(h.slice(0, h.indexOf(marke)).replace(/<div[^>]*$/, ''))?.[1] ?? ''
  pruefe('die TV-Karte nimmt die ganze Zeile', zelle('data-tv-karte').split(' ').includes('col-span-full'), zelle('data-tv-karte'))
  pruefe('… ohne die Streckregeln der Pillen (sie zogen die Links breit)', !zelle('data-tv-karte').includes('self-stretch'), zelle('data-tv-karte'))
  const netflix = h.slice(h.indexOf('data-bereich="abo"'), h.indexOf('data-bereich="tv"'))
  pruefe('eine Stream-Pille bleibt in ihrer Zelle', netflix.includes('self-stretch') && !netflix.includes('col-span-full'), netflix.slice(0, 500))
}

console.log(`\nTV-Karte: ${verletzt ? `${verletzt} verletzt` : 'alle Prüfungen bestanden'}`)
if (verletzt) process.exit(1)
