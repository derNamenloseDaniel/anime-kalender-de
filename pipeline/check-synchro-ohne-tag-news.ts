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
import type { NewsEintrag, NewsMeldung, Title } from '../shared/types.ts'
import { synchroOhneTagGilt, synchroOhneTagGiltBis, synchroOhneTagWas, synchroOhneTagZeile, titelSynchroAngekuendigt } from '../shared/ankuendigung.ts'
import { GESAMT_HOECHSTENS, kappeNews } from './lib/news-obergrenze.ts'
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
pruefe('Ankündigung vorn (Platz 1) bleibt ohne Sonderweg', kappeNews([...ohneTag(1, '2024'), ...alt(10)], HEUTE, 400).length === 11)

console.log('\nAntwortkasten:')
const titel = (extra: object = {}): Title =>
  ({ id: 900201, slug: 'x', format: 'TV', episodes: 12, jpYear: 2026, hasVoices: false, streams: [], watchLinks: [], titleDe: 'Probe', ...extra }) as unknown as Title
const ANK = { anbieter: 'KSM', zeitraum: '2027', quelle: QUELLE, stand: '2026-08-02' }
function kasten(t: Title): { text: string; html: string } {
  const antwort = berechneAntwort({ title: t, releases: [], today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00Z`) })!
  const html = renderToStaticMarkup(createElement(AntwortKasten, { antwort, title: t, t: translate as never, today: HEUTE, releases: [] }))
  return { html, text: html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ') }
}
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

/* Film ohne Synchro (Girls & Panzer das Finale 5, 202390): vorher „Noch keine deutsche Fassung“ neben der News-Meldung. */
const film = (extra: object = {}): Title => titel({ format: 'MOVIE', episodes: 1, ...extra })
const artVon = (t: Title): string => berechneAntwort({ title: t, releases: [], today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00Z`) })!.art
const filmKopf = (t: Title) =>
  antwortKopf({ antwort: berechneAntwort({ title: t, releases: [], today: HEUTE, jetzt: new Date(`${HEUTE}T12:00:00Z`) })!, T: translate as never, relativImSatz: (d: string) => d, betont: (x: string) => x, ohneSprachbeleg: undefined, releases: [], folgenZahl: undefined, deSeitNeben: '', title: t })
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
  writeFileSync(join(ordner, 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
  writeFileSync(join(ordner, 'data', 'offizielle-meldungen.yaml'), 'eintraege: []\n')
  const satz = (id: number, zeitraum: string, stand = '2026-08-02') =>
    `- anilistId: ${id}\n  titel: T${id}\n  anbieter: KSM\n  zeitraum: "${zeitraum}"\n  zitat: z\n  quelle: ${QUELLE}\n  stand: "${stand}"\n`
  writeFileSync(join(ordner, 'data/synchro-ankuendigungen.yaml'), satz(900211, '2027') + satz(900212, '2024') + satz(900213, '2027'))
  process.chdir(ordner)
  const { mitAnkuendigung } = await import('./bau/grundlagen.ts')
  const { baueNews } = await import('./lib/news.ts')
  const bau = (id: number): Title['synchroAnkuendigung'] => mitAnkuendigung({ id } as Pick<Title, 'id' | 'synchroAnkuendigung'>).synchroAnkuendigung
  const a = bau(900211)
  pruefe('Bau: Titel mit geltender Ankündigung trägt sie (ohne Zitat und Titel)', a?.anbieter === 'KSM' && a.zeitraum === '2027' && a.quelle === QUELLE && a.stand === '2026-08-02' && Object.keys(a).length === 4, a)
  pruefe('Bau: abgelaufene („2024“) nicht, fremder Titel nicht', bau(900212) === undefined && bau(900299) === undefined)
  const news = baueNews([titel({ id: 900211 }), titel({ id: 900212 })], [], [], [], { zuerst: {} })
  const treffer = news.filter((e) => e.meldungen.some((m) => m.omu === 'synchro-angekuendigt'))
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
