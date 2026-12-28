/**
 * Kleine Aussagen der Titelansicht (N200, 28.12.2026): „1 weitere Schreibweise“, kein Tag „00.00.“, „seit“ nach dem Start ohne deutsche
 * Fassung, gleich beschriftete Ausgaben in einer Zeile, kein Hinweis eines beendeten TV-Laufs. Eingaben sind erfunden, „heute“ ist fest.
 */
import type { Release, Title } from '../shared/types.ts'
import { ankuendigungOffenZeile } from '../shared/ankuendigung.ts'
import { antwortKopf } from '../web/src/components/detail/antwort-kopf.tsx'
import { ausgabenJeKanal } from '../web/src/components/detail/chips-regeln.ts'
import { kastenNotizVon } from '../web/src/components/detail/kasten-hinweise.ts'
import { jpAngabe } from '../web/src/components/detail/kino.tsx'
import { schreibweisenText, WeitereTitel } from '../web/src/components/detail/weitere.tsx'
import { streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { translate } from '../web/src/lib/i18n.tsx'
import '../web/src/lib/i18n-spaet.ts'

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

pruefe('Schreibweisen: eine, zwei', [schreibweisenText(1, translate), schreibweisenText(2, translate)], ['1 weitere Schreibweise', '2 weitere Schreibweisen'])

pruefe('Japan-Start: unbekannter Tag und Monat', [jpAngabe('1978-00-00', 1978), jpAngabe('1992-03-00', 1992), jpAngabe('1992-03-07', 1992), jpAngabe('1992-00-07', 1992)], ['JP 1978', 'JP 03.1992', 'JP 07.03.1992', 'JP 1992'])

const ank = (omuAb: string, erwartet?: true) => ({ platform: 'adn', omuAb, synchro: 'offen', quellen: [], stand: '2026-09-28', erwartet }) as unknown as NonNullable<Title['ankuendigung']>
const zeile = (a: ReturnType<typeof ank>, heute?: string): string => ankuendigungOffenZeile(a, (k, v) => translate(k as never, v), [], heute)
pruefe('Start vorbei: seit', zeile(ank('2026-10-02'), '2026-12-28'), 'ADN seit 02.10.2026 · deutsche Fassung noch offen')
pruefe('am Starttag und davor: ab', [zeile(ank('2026-10-02'), '2026-10-02'), zeile(ank('2026-10-02'), '2026-10-01')], ['ADN ab 02.10.2026 · deutsche Fassung noch offen', 'ADN ab 02.10.2026 · deutsche Fassung noch offen'])
pruefe('nur der Monat: bis zu seinem Ende „ab“', [zeile(ank('2026-10'), '2026-10-31'), zeile(ank('2026-10'), '2026-11-01')], ['ADN ab Oktober 2026 · deutsche Fassung noch offen', 'ADN seit Oktober 2026 · deutsche Fassung noch offen'])
pruefe('erwartet, Start vorbei', zeile(ank('2026-10-02', true), '2026-12-28'), 'ADN seit 02.10.2026 · deutsche Synchro erwartet')

/* Der Kasten selbst reicht den Tag weiter. */
const titel = { id: 1, format: 'TV', genres: [], keywords: [], streams: [], dubConfidence: 'low', ankuendigung: ank('2026-10-02') } as unknown as Title
const kopf = antwortKopf({ antwort: { art: 'ohne' } as never, title: titel, releases: [], deSeitNeben: '', T: (k, v) => translate(k as never, v), relativImSatz: (d) => d, betont: (x) => x, ohneSprachbeleg: undefined, folgenZahl: undefined, today: '2026-12-28' })
pruefe('Kasten: Start vorbei heißt seit', kopf.neben, 'ADN seit 02.10.2026 · deutsche Fassung noch offen')

const ausgabe = (n: number, kanal?: string) => ({ platform: 'primevideo' as const, url: `https://www.amazon.de/dp/B0${n}`, kanal, geprueftAm: '2026-12-27' })
pruefe('Ausgaben: je Anbieter und Kanal eine, mit Anzahl', ausgabenJeKanal({ ausgabenOhneDe: [ausgabe(1), ausgabe(2, 'ADN'), ausgabe(3)], streams: [] }).map((x) => [x.a.url.slice(-2), x.zahl]), [['01', 2], ['02', 1]])

const pillen = (anzahl: number, kanal?: string): string => {
  const title = { id: 1, streams: [], ausgabenOhneDe: Array.from({ length: anzahl }, (_, i) => ausgabe(i + 1, kanal)) } as unknown as Title
  const zeilen = streamZeilen({ sortiertNachZugang: [], title, t: (k, v) => translate(k, v), today: '2026-12-28', folgenAngabeFuer: () => '', dubZeilen: () => [], releaseJePlattform: new Map(), streamReleases: [], releases: [], tvVorbei: [] })
  return renderToStaticMarkup(createElement('div', null, ...zeilen))
}
const texte = (html: string): string[] => ['andere Ausgabe', '2 andere Ausgaben', '1 andere'].filter((s) => html.includes(`>${s}<`))
pruefe('Ausgaben-Zeile: eine', texte(pillen(1)), ['andere Ausgabe'])
pruefe('Ausgaben-Zeile: zwei als eine Zeile mit Anzahl', [texte(pillen(2)), pillen(2).split('amazon.de/dp/').length - 1], [['2 andere Ausgaben'], 1])
pruefe('Ausgaben eines Kanals tragen keine Unterzeile', texte(pillen(2, 'ADN')), [])

const schreibweise = renderToStaticMarkup(createElement(WeitereTitel, { title: { titleRomaji: 'Aaa', titleEn: 'Bbb', titleDe: 'Aaa', genres: [] } as unknown as Title }))
pruefe('Aufklapper: eine Schreibweise', schreibweise.includes('>1 weitere Schreibweise<'), true)

const termin = (platform: string, tag: string, hinweis: string): Release =>
  ({ slug: `${platform}-${tag}`, titleId: 1, platform, releaseType: 'weekly', hinweis, schedule: { firstEpisodeDate: tag, episodeCount: 2 }, sources: [] }) as unknown as Release
const notiz = (rs: Release[]): string | undefined => kastenNotizVon(rs, '2026-12-28')?.hinweis
pruefe('Hinweis eines beendeten TV-Laufs schweigt', notiz([termin('tv', '2026-11-01', 'alt')]), undefined)
pruefe('Hinweis eines laufenden TV-Termins bleibt', notiz([termin('tv', '2026-12-27', 'läuft')]), 'läuft')
pruefe('Hinweis eines erschienenen Streams bleibt', notiz([termin('netflix', '2026-11-01', 'stream')]), 'stream')

if (verletzt) process.exit(1)
console.log('check-titelansicht-texte: in Ordnung')
