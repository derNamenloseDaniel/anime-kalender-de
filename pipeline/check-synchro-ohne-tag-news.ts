/**
 * Zusicherung (Daniel, 02.12.2026, Petals of Reincarnation): „Deutsche Synchro angekündigt“ ohne Tag wird eine Meldung am Tag der Quelle und
 * die Zeile im Antwortkasten, solange der Zeitraum gilt (Ende des spätesten Jahres plus 60 Tage, ohne Jahr ein Jahr). Sie fällt weder aus dem
 * Fenster der News noch an deren Obergrenze, verdrängt dort aber keine andere Meldung. Feste Uhr, Wegwerf-Ordner mit eigener Datei (der Bau
 * liest sie aus dem Arbeitsordner). Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { NewsEintrag, NewsMeldung, Release, Title } from '../shared/types.ts'
import { ankuendigungOhneTermin, synchroOhneTagGilt, synchroOhneTagGiltBis, synchroOhneTagWas, synchroOhneTagZeile, titelSynchroAngekuendigt } from '../shared/ankuendigung.ts'
import { GESAMT_HOECHSTENS, kappeNews } from './lib/news-obergrenze.ts'
import { synchroOhneTagMeldungen } from './lib/news-synchro-ohne-tag.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { AntwortKasten } from '../web/src/components/detail/antwort-kasten.tsx'
import { antwortKopf } from '../web/src/components/detail/antwort-kopf.tsx'
import { translate } from '../web/src/lib/i18n.tsx'
import { newsKurz, newsSatz } from '../web/src/lib/news-text.ts'
import { newsSatz as mailSatz } from '../worker/src/mail-abschnitte.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-02'
const echteUhr = festeUhr(`${HEUTE}T12:00:00Z`)
const QUELLE = 'https://www.anime2you.de/news/900200/ksm/'
const OHNE: NewsMeldung = { art: 'angekuendigt', omu: 'synchro-angekuendigt', anbieter: 'KSM', zeitraum: '2027', quelle: QUELLE }

console.log('\nLaufzeit der Ankündigung:')
pruefe('„2027“ gilt bis 29.02.2028 (Jahresende plus 60 Tage)', synchroOhneTagGiltBis('2027', '2026-08-02') === '2028-02-29', synchroOhneTagGiltBis('2027', '2026-08-02'))
pruefe('„1. Halbjahr 2027“ ebenso', synchroOhneTagGiltBis('1. Halbjahr 2027', '2026-08-02') === '2028-02-29')
pruefe('zwei Jahre: das spätere zählt', synchroOhneTagGiltBis('Ende 2027 oder 2028', '2026-08-02') === '2029-03-01', synchroOhneTagGiltBis('Ende 2027 oder 2028', '2026-08-02'))
pruefe('ohne Jahreszahl: ein Jahr ab Quelle', synchroOhneTagGiltBis(undefined, '2026-08-02') === '2027-08-02' && synchroOhneTagGiltBis('Termin folgt', '2026-08-02') === '2027-08-02')
pruefe('gilt: ohne Tag, im Zeitraum', synchroOhneTagGilt(OHNE, '2026-08-02', '2028-02-29'))
pruefe('gilt nicht: Tag danach', !synchroOhneTagGilt(OHNE, '2026-08-02', '2028-03-01'))
const OHNE_JAHR: NewsMeldung = { art: 'angekuendigt', omu: 'synchro-angekuendigt', anbieter: 'KSM', quelle: QUELLE }
pruefe('ohne Zeitraum: gilt ein Jahr ab dem Tag der Meldung (02.08.2027 ja, 03.08.2027 nein)', synchroOhneTagGilt(OHNE_JAHR, '2026-08-02', '2027-08-02') && !synchroOhneTagGilt(OHNE_JAHR, '2026-08-02', '2027-08-03'))
pruefe('gilt nicht: mit Termin (Simulcast-Ankündigung)', !synchroOhneTagGilt({ ...OHNE, datum: '2027-01-01' }, '2026-08-02', HEUTE))
pruefe('gilt nicht: Synchro offen', !synchroOhneTagGilt({ ...OHNE, omu: 'synchro-offen' }, '2026-08-02', HEUTE))
pruefe('gilt nicht: keine Ankündigung', !synchroOhneTagGilt({ ...OHNE, omu: undefined }, '2026-08-02', HEUTE))

console.log('\nSätze:')
pruefe('Zeile im Kasten „KSM · 2027“, ohne Zeitraum nur „KSM“', synchroOhneTagZeile({ anbieter: 'KSM', zeitraum: '2027', quelle: QUELLE, stand: '2026-08-02' }) === 'KSM · 2027' && synchroOhneTagZeile({ anbieter: 'KSM', quelle: QUELLE, stand: '2026-08-02' }) === 'KSM')
pruefe('„bei KSM, 2027“, ohne Zeitraum „bei KSM“', synchroOhneTagWas(OHNE) === 'bei KSM, 2027' && synchroOhneTagWas({ anbieter: 'KSM' }) === 'bei KSM')
pruefe('Seite: „Deutsche Synchro angekündigt: bei KSM, 2027“', newsSatz(OHNE) === 'Deutsche Synchro angekündigt: bei KSM, 2027', newsSatz(OHNE))
pruefe('Seite kurz: „Synchro angekündigt · bei KSM, 2027“', newsKurz(OHNE) === 'Synchro angekündigt · bei KSM, 2027', newsKurz(OHNE))
pruefe('Mail: derselbe Satz', mailSatz(OHNE) === 'Deutsche Synchro angekündigt: bei KSM, 2027', mailSatz(OHNE))
const simulcast: NewsMeldung = { art: 'angekuendigt', omu: 'synchro-angekuendigt', platform: 'crunchyroll', datum: '2027-01-10', quelle: QUELLE }
pruefe('Simulcast mit Termin behält seinen Satz (Seite und Mail)', newsSatz(simulcast).startsWith('Deutsche Synchro bei Crunchyroll angekündigt') && mailSatz(simulcast) === 'Deutsche Synchro angekündigt bei Crunchyroll', [newsSatz(simulcast), mailSatz(simulcast)])
pruefe('Simulcast mit Termin, kurz: „ab <Tag> · Crunchyroll“, nicht die Form ohne Tag', newsKurz(simulcast).startsWith('ab ') && newsKurz(simulcast).endsWith(' · Crunchyroll'), newsKurz(simulcast))

console.log('\nObergrenze der News:')
const eintrag = (i: number, am: string, m: NewsMeldung): NewsEintrag => ({ am, titelId: 900300 + i, titel: `T${i}`, slug: `t-${i}`, meldungen: [m] })
const laufend = (n: number): NewsEintrag[] => Array.from({ length: n }, (_, i) => eintrag(i, '2026-11-30', { art: 'folgen', von: 1 }))
const alt = (n: number): NewsEintrag[] => Array.from({ length: n }, (_, i) => eintrag(i, '2026-05-01', { art: 'folgen', von: 1 }))
const ohneTag = (n: number, zeitraum = '2027'): NewsEintrag[] => Array.from({ length: n }, (_, i) => eintrag(5000 + i, '2026-08-02', { ...OHNE, zeitraum }))
const behalten = (liste: NewsEintrag[]): number => kappeNews(liste, HEUTE, 400).filter((e) => e.titelId >= 905300).length
pruefe('Die Grenze ist 440', GESAMT_HOECHSTENS === 440)
pruefe('450 alte Einträge: 400 bleiben, die Ankündigung ohne Tag an Platz 451 kommt dazu', behalten([...alt(450), ...ohneTag(1)]) === 1 && kappeNews([...alt(450), ...ohneTag(1)], HEUTE, 400).length === 401)
pruefe('440 laufende Einträge: voll, die Ankündigung fällt und verdrängt keinen', behalten([...laufend(440), ...ohneTag(1)]) === 0 && kappeNews([...laufend(440), ...ohneTag(1)], HEUTE, 400).length === 440)
pruefe('438 laufende Einträge, drei Ankündigungen: genau zwei kommen dazu', behalten([...laufend(438), ...ohneTag(3)]) === 2, behalten([...laufend(438), ...ohneTag(3)]))
pruefe('Abgelaufene Ankündigung („2024“) kommt nicht dazu', behalten([...alt(450), ...ohneTag(1, '2024')]) === 0)
/* Ohne Jahreszahl zählt das Jahr ab dem Tag der Meldung (`e.am`), nicht ab heute: vom 01.12.2025 gilt sie bis 01.12.2026, vom 02.12.2025 bis heute. */
const ohneJahr = (am: string): NewsEintrag => eintrag(5000, am, OHNE_JAHR)
pruefe('Ohne Jahreszahl, Meldung vom 01.12.2025 (gilt bis gestern): kommt an der Grenze nicht dazu', behalten([...alt(450), ohneJahr('2025-12-01')]) === 0)
pruefe('Ohne Jahreszahl, Meldung vom 02.12.2025 (gilt bis heute): kommt dazu', behalten([...alt(450), ohneJahr('2025-12-02')]) === 1)
pruefe('Ankündigung vorn (Platz 1) bleibt ohne Sonderweg', kappeNews([...ohneTag(1, '2024'), ...alt(10)], HEUTE, 400).length === 11)

console.log('\nAntwortkasten:')
const titel = (extra: object = {}): Title =>
  ({ id: 900201, slug: 'x', format: 'TV', episodes: 12, jpYear: 2026, hasVoices: false, streams: [], watchLinks: [], titleDe: 'Probe', ...extra }) as unknown as Title
const ANK = { anbieter: 'KSM', zeitraum: '2027', quelle: QUELLE, stand: '2026-08-02' }
function kasten(t: Title, releases: Release[] = []): { text: string; html: string } {
  const antwort = berechneAntwort({ title: t, releases, today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00Z`) })!
  const html = renderToStaticMarkup(createElement(AntwortKasten, { antwort, title: t, t: translate as never, today: HEUTE, releases }))
  return { html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }
}
const kopfVon = (t: Title) =>
  antwortKopf({ antwort: berechneAntwort({ title: t, releases: [], today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00Z`) })!, T: translate as never, relativImSatz: (d: string) => d, betont: (x: string) => x, ohneSprachbeleg: undefined, releases: [], folgenZahl: undefined, deSeitNeben: '', title: t })
const SIMULCAST_OFFEN = 'Crunchyroll ab 10.01.2027 · deutsche Fassung noch offen' // seit 06.12.2026 mit Start (Daniel, JoJo Steel Ball Run); die Quelle steht als Link darunter (`check-ankuendigung-katalogtitel.ts`)
const ERSTAUSGABE_FREMD = 'aniSearch nennt 01.05.2010 · Kazé'
const mit = kasten(titel({ synchroAnkuendigung: ANK }))
pruefe('Kasten: „Deutsche Synchro angekündigt“ und „KSM · 2027“', mit.text.includes('Deutsche Synchro angekündigt') && mit.text.includes('KSM · 2027'), mit.text)
const mitTitel = titel({ synchroAnkuendigung: ANK })
const kopf = antwortKopf({
  antwort: berechneAntwort({ title: mitTitel, releases: [], today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00Z`) })!,
  T: translate as never,
  relativImSatz: (d: string) => d,
  betont: (x: string) => x,
  ohneSprachbeleg: undefined,
  releases: [],
  folgenZahl: undefined,
  deSeitNeben: '',
  title: mitTitel,
})
pruefe('Kasten: die Zeile „KSM · 2027“ trägt einen Hinweis (Tooltip-Auslöser)', /<span tabindex="0"[^>]*>KSM · 2027<\/span>/.test(mit.html), mit.html)
pruefe('Kasten: Quelle und Stand am Zusatz („anime2you.de“, „02.08.2026“), nicht gedämpft', String(kopf.nebenTitel).includes('anime2you.de') && String(kopf.nebenTitel).includes('02.08.2026') && !kopf.gedaempft, [kopf.nebenTitel, kopf.gedaempft])
const ohne = kasten(titel())
pruefe('Kasten ohne Ankündigung: weder Satz noch Zeile', !ohne.text.includes('angekündigt') && !ohne.text.includes('KSM'), ohne.text)
const westlich = titel({ synchroAnkuendigung: ANK, westlich: true })
pruefe('Westliche Animation: keine Ankündigung (Titelregel) und keine Zeile', !titelSynchroAngekuendigt(westlich as never) && !kasten(westlich).text.includes('KSM · 2027'))
pruefe('Titelregel: Ankündigung ohne Tag zählt als angekündigt', titelSynchroAngekuendigt({ synchroAnkuendigung: ANK }))
/* Ein deutscher Termin löst die Zeile im Kasten ab, ein OmU-Termin nicht (das Feld bleibt am Titel, A6). */
const termin = (extra: object = {}): Release =>
  ({ slug: 'p-termin', titleId: 900201, name: 'Probe', platform: 'primevideo', platformUrl: 'https://www.example.org/', releaseType: 'weekly', schedule: { firstEpisodeDate: '2027-01-07', episodeCount: 12 }, sources: [], ...extra }) as unknown as Release
const mitTermin = kasten(titel({ synchroAnkuendigung: ANK }), [termin()])
pruefe('Kasten: deutscher Termin statt „KSM · 2027“', mitTermin.text.includes('07.01.2027') && !mitTermin.text.includes('KSM · 2027'), mitTermin.text)
pruefe('Kasten: OmU-Termin lässt „KSM · 2027“ stehen', kasten(titel({ synchroAnkuendigung: ANK }), [termin({ sprache: 'omu' })]).text.includes('KSM · 2027'))
/* Die älteren Zweige derselben Zeile: Simulcast mit offener Synchro und deutsche Erstausgabe bleiben, wie sie waren. */
const neben = (t: Title): string => String(kopfVon(t).neben)
const SIMULCAST = { platform: 'crunchyroll', omuAb: '2027-01-10', synchro: 'offen', stand: '2026-11-01', quellen: [QUELLE] }
const nurOffen = titel({ ankuendigung: SIMULCAST })
pruefe('Simulcast mit offener Synchro allein: seine Zeile', neben(nurOffen) === SIMULCAST_OFFEN, neben(nurOffen))
pruefe('Simulcast mit offener Synchro allein: kein Hinweis-Text, die Quelle steht als Link unter der Zeile', kopfVon(nurOffen).nebenTitel === undefined, kopfVon(nurOffen).nebenTitel)
const offen = titel({ synchroAnkuendigung: ANK, ankuendigung: SIMULCAST })
pruefe('Simulcast offen plus Ankündigung ohne Tag: die Zeile ohne Tag samt Quelle', neben(offen) === 'KSM · 2027' && String(kopfVon(offen).nebenTitel).includes('anime2you.de'), [neben(offen), kopfVon(offen).nebenTitel])
pruefe('Karte „Termin offen“ nur bei angekündigtem Simulcast, nicht bei offenem neben einer Ankündigung ohne Tag', ankuendigungOhneTermin(offen as never, 'ohne') === undefined && ankuendigungOhneTermin(titel({ ankuendigung: { ...SIMULCAST, synchro: 'angekuendigt' } }) as never, 'ohne')?.platform === 'crunchyroll')
const simulcastAngekuendigt = titel({ synchroAnkuendigung: ANK, ankuendigung: { ...SIMULCAST, synchro: 'angekuendigt' } })
pruefe('Angekündigter Simulcast plus Ankündigung ohne Tag: keine Zeile ohne Tag (die Karte trägt ihn)', !neben(simulcastAngekuendigt).includes('KSM'), neben(simulcastAngekuendigt))
const erstausgabe = titel({ deErstausgabe: { von: '2010-05-01', publisher: 'Kazé' } })
pruefe('Deutsche Erstausgabe ohne Ankündigung: Zeile mit Absender', neben(erstausgabe) === ERSTAUSGABE_FREMD, neben(erstausgabe))

/* Film ohne Synchro (Girls & Panzer das Finale 5, 202390): vorher „Noch keine deutsche Fassung“ neben der News-Meldung. */
const film = (extra: object = {}): Title => titel({ format: 'MOVIE', episodes: 1, ...extra })
const artVon = (t: Title): string => berechneAntwort({ title: t, releases: [], today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00Z`) })!.art
const filmKopf = kopfVon
const filmMit = film({ synchroAnkuendigung: ANK })
const filmMitKasten = kasten(filmMit)
pruefe('Film: Antwortart „film“', artVon(filmMit) === 'film', artVon(filmMit))
pruefe('Film: „Deutsche Synchro angekündigt“ und „KSM · 2027“ statt „Noch keine deutsche Fassung“', filmMitKasten.text.includes('Deutsche Synchro angekündigt') && filmMitKasten.text.includes('KSM · 2027') && !filmMitKasten.text.includes('Noch keine deutsche Fassung'), filmMitKasten.text)
pruefe('Film: Quelle und Stand am Zusatz, nicht gedämpft', String(filmKopf(filmMit).nebenTitel).includes('anime2you.de') && !filmKopf(filmMit).gedaempft, [filmKopf(filmMit).nebenTitel, filmKopf(filmMit).gedaempft])
const filmOhne = kasten(film())
pruefe('Film ohne Ankündigung: „Noch keine deutsche Fassung“, keine Zeile', filmOhne.text.includes('Noch keine deutsche Fassung') && !filmOhne.text.includes('KSM'), filmOhne.text)
pruefe('Film, westlich: keine Zeile', !kasten(film({ synchroAnkuendigung: ANK, westlich: true })).text.includes('KSM · 2027'))
const filmDeutsch = film({ synchroAnkuendigung: ANK, streams: [{ platform: 'netflix', url: 'https://www.netflix.com/de/title/900202', dub: true }] })
pruefe('Film mit deutscher Fassung: die Ankündigung ersetzt nichts', artVon(filmDeutsch) === 'film' && !kasten(filmDeutsch).text.includes('KSM · 2027') && !kasten(filmDeutsch).text.includes('angekündigt'), kasten(filmDeutsch).text)
const filmSimulcast = film({ synchroAnkuendigung: ANK, ankuendigung: { platform: 'crunchyroll', omuAb: '2026-12-20', synchro: 'angekuendigt', stand: '2026-11-01', quelle: QUELLE } })
pruefe('Film mit Plattform-Ankündigung: keine Zeile ohne Tag', artVon(filmSimulcast) === 'film' && !kasten(filmSimulcast).text.includes('KSM · 2027'), kasten(filmSimulcast).text)

/* Durch den echten Aufrufer: Bau (`mitAnkuendigung`) und News (`baueNews`) lesen die Datei aus dem Arbeitsordner. */
console.log('\nBau und News aus der Datei:')
const ordner = mkdtempSync(join(tmpdir(), 'synchro-ohne-tag-news-'))
const zurueck = process.cwd()
try {
  mkdirSync(join(ordner, 'data'))
  /* Simulcast-Ankündigung für 900213 (auch ohne Tag angekündigt) und 900214 (nur Simulcast). */
  const simulcastSatz = (id: number) =>
    `  - anilistId: ${id}\n    platform: crunchyroll\n    omuAb: "2027-01-10"\n    synchro: angekuendigt\n    quellen: [https://a.example/s]\n    stand: "2026-11-01"\n`
  writeFileSync(join(ordner, 'data', 'ankuendigungen.yaml'), `eintraege:\n${simulcastSatz(900213)}${simulcastSatz(900214)}`)
  writeFileSync(join(ordner, 'data', 'offizielle-meldungen.yaml'), 'eintraege: []\n')
  const satz = (id: number, zeitraum: string, stand = '2026-08-02') =>
    `- anilistId: ${id}\n  titel: T${id}\n  anbieter: KSM\n  zeitraum: "${zeitraum}"\n  zitat: z\n  quelle: ${QUELLE}\n  stand: "${stand}"\n`
  /* 900215: abgelaufen, aber genau am ersten Tag des Fensters (02.12. minus 120 Tage = 04.08.): bleibt als gewöhnliche Meldung. */
  writeFileSync(join(ordner, 'data/synchro-ankuendigungen.yaml'), satz(900211, '2027') + satz(900212, '2024') + satz(900213, '2027') + satz(900215, '2024', '2026-08-04'))
  process.chdir(ordner)
  const { mitAnkuendigung } = await import('./bau/grundlagen.ts')
  const { baueNews } = await import('./lib/news.ts')
  const bau = (id: number): Title['synchroAnkuendigung'] => mitAnkuendigung({ id } as Pick<Title, 'id' | 'synchroAnkuendigung'>).synchroAnkuendigung
  const a = bau(900211)
  pruefe('Bau: Titel mit geltender Ankündigung trägt sie (ohne Zitat und Titel)', a?.anbieter === 'KSM' && a.zeitraum === '2027' && a.quelle === QUELLE && a.stand === '2026-08-02' && Object.keys(a).length === 4, a)
  pruefe('Bau: abgelaufene („2024“) nicht, fremder Titel nicht', bau(900212) === undefined && bau(900299) === undefined)
  const ganz = (id: number) => JSON.stringify(mitAnkuendigung({ id, titleDe: `T${id}` } as Pick<Title, 'id' | 'synchroAnkuendigung'>))
  const SIMULCAST = { platform: 'crunchyroll', omuAb: '2027-01-10', synchro: 'angekuendigt', quellen: ['https://a.example/s'], stand: '2026-11-01' }
  const OHNE_BAU = { quelle: QUELLE, stand: '2026-08-02', anbieter: 'KSM', zeitraum: '2027' }
  pruefe('Bau: nur ohne Tag → Titel samt Feldern plus synchroAnkuendigung', ganz(900211) === JSON.stringify({ id: 900211, titleDe: 'T900211', synchroAnkuendigung: OHNE_BAU }), ganz(900211))
  pruefe('Bau: beides → Simulcast und ohne Tag', ganz(900213) === JSON.stringify({ id: 900213, titleDe: 'T900213', ankuendigung: SIMULCAST, synchroAnkuendigung: OHNE_BAU }), ganz(900213))
  pruefe('Bau: nur Simulcast → ankuendigung', ganz(900214) === JSON.stringify({ id: 900214, titleDe: 'T900214', ankuendigung: SIMULCAST }), ganz(900214))
  /* Erschienen und belegt löst die Ankündigung ab (`urteilSynchroAnkuendigung`): je Beleg ein Fall, der Simulcast-Eintrag bleibt; OmU-Weg belegt nichts. */
  const mitBeleg = (id: number, beleg: object) => mitAnkuendigung({ id, ...beleg } as Pick<Title, 'id' | 'synchroAnkuendigung'>) as Partial<Title>
  const DUB = { streams: [{ platform: 'primevideo', url: 'https://www.example.org/', dub: true }] }
  pruefe('Bau: Weg mit Synchro → keine Ankündigung ohne Tag mehr', !('synchroAnkuendigung' in mitBeleg(900211, DUB)))
  pruefe('Bau: deutsche Erstausgabe mit Synchro → keine', !('synchroAnkuendigung' in mitBeleg(900211, { deErstausgabe: { synchro: true } })))
  pruefe('Bau: deutsche Sprecher → keine', !('synchroAnkuendigung' in mitBeleg(900211, { hasVoices: true })))
  pruefe('Bau: nur OmU-Weg (dub false) → Ankündigung bleibt', mitBeleg(900211, { streams: [{ ...DUB.streams[0], dub: false }] }).synchroAnkuendigung?.anbieter === 'KSM')
  const beides = mitBeleg(900213, DUB)
  pruefe('Bau: belegt mit Simulcast-Eintrag → ankuendigung bleibt, ohne Tag weg', beides.ankuendigung?.synchro === 'angekuendigt' && !('synchroAnkuendigung' in beides), beides)
  pruefe('Bau: nichts → Titel unverändert, kein Feld ankuendigung', ganz(900212) === JSON.stringify({ id: 900212, titleDe: 'T900212' }) && !('ankuendigung' in mitAnkuendigung({ id: 900212 })), ganz(900212))
  const meldungen = synchroOhneTagMeldungen([titel({ id: 900211 })], [{ anilistId: 900211, titel: 'T', anbieter: 'KSM', zeitraum: '2027', zitat: 'z', quelle: QUELLE, stand: '2026-08-02' }])
  const erwartet = [{ schluessel: `synchro-ohne-tag:900211:${QUELLE}`, fallback: '2026-08-02', art: 'angekuendigt', titel: titel({ id: 900211 }), anbieter: 'KSM', zeitraum: '2027', quelle: QUELLE, belege: [{ url: QUELLE, name: 'anime2you.de' }], omu: 'synchro-angekuendigt' }]
  pruefe('Rohmeldung vollständig (Schlüssel, Art, Beleg mit Host)', JSON.stringify(meldungen) === JSON.stringify(erwartet), meldungen)
  const news = baueNews([titel({ id: 900211 }), titel({ id: 900212 }), titel({ id: 900215, slug: 'rand' })], [], [], [], { zuerst: {} })
  const rand = news.filter((e) => e.slug === 'rand')
  pruefe('News: abgelaufene Ankündigung am ersten Tag des Fensters (04.08.) bleibt als gewöhnliche Meldung', rand.length === 1 && rand[0]!.am === '2026-08-04', rand)
  const treffer = news.filter((e) => e.slug !== 'rand' && e.meldungen.some((m) => m.omu === 'synchro-angekuendigt'))
  pruefe('News: genau eine Meldung, am Tag der Quelle (122 Tage alt, außerhalb des Fensters von 120 Tagen)', treffer.length === 1 && treffer[0]!.am === '2026-08-02' && treffer[0]!.slug === 'x', treffer)
  const m = treffer[0]?.meldungen[0]
  pruefe('News: ohne Termin, mit Zeitraum, Anbieter und Quelle', m?.datum === undefined && m?.zeitraum === '2027' && m?.anbieter === 'KSM' && m?.quelle === QUELLE && m?.belege?.[0]?.url === QUELLE, m)
} finally {
  process.chdir(zurueck)
  rmSync(ordner, { recursive: true, force: true })
  echteUhr()
}

console.log(verletzt === 0 ? '\nSynchro ohne Tag, News und Kasten: alle Zusicherungen halten.' : `\nSynchro ohne Tag, News und Kasten: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
