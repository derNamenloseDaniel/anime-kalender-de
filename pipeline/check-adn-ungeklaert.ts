/**
 * Zusicherungen zu `lib/adn-ungeklaert.ts` (ADN-Sprung vom 03.12.2026): Die Regel trifft den festgehaltenen Sprung, lässt neue deutsche Reihen und
 * kleine Nachträge in Ruhe, und die Folgen setzen weder einen Termin noch ein Ja oder Nein. Verdrahtung in einer Kulisse (`AK_ROOT`).
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import type { Release, Title } from '../shared/types.ts'
import type { UngeklaertDatei, Wechsel } from './lib/adn-ungeklaert.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'adn-ungeklaert-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'adn-raw'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
const { ungeklaerteFolgen, ungeklaerteKennungen, sprungJeReihe, wechselAufVde, merkeWechsel, archivFolgen, ladeUngeklaerteFolgen, ladeUngeklaertDatei } = await import('./lib/adn-ungeklaert.ts')
const { ladeAdnArchiv, beurteileAdnVerweis } = await import('./lib/adn-sprachen.ts')
const { ausreisserAusArchiv } = await import('./lib/adn-ausreisser.ts')
const { ergaenzeAdnTitel } = await import('./bau/07-adn.ts')

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nFestgehaltene Wechsel (eingefroren, Stand 24.12.2026)')
const echt = JSON.parse(readFileSync(resolve(import.meta.dirname, 'fixtures', 'adn-ungeklaert-sprung.json'), 'utf8')) as UngeklaertDatei
const urteil = ungeklaerteFolgen({ tage: Object.fromEntries(Object.entries(echt.tage).filter(([tag]) => tag <= '2026-12-24')) })
pruefe('534 Folgen setzen keinen Termin', urteil.entfaellt.size === 534, urteil.entfaellt.size)
pruefe('11 Folgen (Tougen Anki Staffel 2) bleiben mit „Synchro offen“', urteil.offen.size === 11 && urteil.offen.has(32922) && urteil.offen.has(32930), [...urteil.offen])

console.log('\nGrenzen')
const TAG = '2026-12-03'
const folgen = (n: number, am = '2026-01-01', ab = 1, staffel = '1'): Wechsel['folgen'] =>
  Object.fromEntries(Array.from({ length: n }, (_, i) => [String(ab + i), { am, staffel }]))
const tag = (...reihen: Wechsel[]): UngeklaertDatei => ({ tage: { [TAG]: Object.fromEntries(reihen.map((w, i) => [String(i + 1), w])) } })
const zahl = (d: UngeklaertDatei) => ungeklaerteFolgen(d).entfaellt.size
pruefe('6 alte Folgen in einer Reihe: Sprung, auch ohne früheres Deutsch', zahl(tag({ folgen: folgen(6) })) === 6)
pruefe('5 alte Folgen: kein Sprung', zahl(tag({ folgen: folgen(5) })) === 0)
const klein = (n: number) => Array.from({ length: n }, (_, i) => ({ folgen: folgen(5, '2026-01-01', 1 + 10 * i) }))
pruefe('35 am Tag in sieben Reihen zu je 5: kein Sprung', zahl(tag(...klein(7))) === 0)
pruefe('39 am Tag: kein Sprung', zahl(tag(...klein(7), { folgen: folgen(4, '2026-01-01', 90) })) === 0)
pruefe('40 am Tag über lauter kleine Reihen: Sprung', zahl(tag(...klein(8))) === 40)
pruefe('genau 14 Tage alt zählt nicht als alt', zahl(tag({ folgen: folgen(6, '2026-11-19') })) === 0)
pruefe('15 Tage alt zählt', zahl(tag({ folgen: folgen(6, '2026-11-18') })) === 6)
const laufend = ungeklaerteFolgen(tag({ folgen: { ...folgen(6), ...folgen(1, '2026-11-30', 7), ...folgen(2, '2026-01-01', 20, '2') } }))
pruefe('laufende Staffel bleibt ganz „offen“, die alte Nachbarstaffel fällt', laufend.offen.size === 7 && laufend.entfaellt.size === 2, [[...laufend.offen], [...laufend.entfaellt]])
pruefe('freigegebene Folge ist weder noch', zahl({ ...tag({ folgen: folgen(6) }), freigegeben: [1] }) === 5)

console.log('\nSprünge je Reihe (für die Handbelege)')
const zweimal: UngeklaertDatei = {
  freigegeben: [21, 22, 23, 24, 25, 26],
  tage: {
    '2026-11-01': { 1: { folgen: folgen(6, '2026-01-01', 1, '1') }, 2: { folgen: folgen(5, '2026-01-01', 11) } },
    '2026-12-03': { 1: { folgen: { ...folgen(6, '2026-01-01', 31, '2'), ...folgen(6, '2026-01-01', 21, '3') } }, 3: { folgen: folgen(6, '2026-01-01', 21) } },
  },
}
const jeReihe = [...sprungJeReihe(zweimal)].map(([show, s]) => `${show}:${s.map((x) => `${x.tag}/${[...x.staffeln].join('+')}`).join(',')}`).join(' ')
pruefe('beide Sprünge der Reihe 1 mit Staffel; kleine und freigegebene Reihen fehlen', jeReihe === '1:2026-11-01/1,2026-12-03/2', jeReihe)

console.log('\nWache: was beim Abruf als Wechsel zählt')
const v = (id: number, sprachen: string[]) => ({ id, languages: sprachen, releaseDate: '2026-01-01T10:00:00Z', season: '1' })
const ohne = ['vostde']
const mit = ['vostde', 'vde']
const w = wechselAufVde([v(1, ohne), v(2, mit), v(3, ohne)], [v(1, mit), v(2, mit), v(3, ohne), v(4, mit)])
pruefe('nur die bekannte Folge ohne vde, die jetzt eines hat', JSON.stringify(w) === JSON.stringify({ folgen: { 1: { am: '2026-01-01', staffel: '1' } } }), w)
pruefe('neue Folge, die gleich vde trägt: kein Wechsel, sie zählt', wechselAufVde([v(1, mit)], [v(1, mit), v(2, mit)]) === undefined)
pruefe('schon im Gedächtnis: kein Wechsel', wechselAufVde([v(1, ohne)], [v(1, mit)], { 1: '2026-08-24' }) === undefined)
pruefe('ohne Archivdatei gibt es nichts zu vergleichen', archivFolgen(join(wurzel, 'data', 'adn-raw'), 9).length === 0)
const teil = (ab: number, n: number): Wechsel => ({ folgen: folgen(n, '2026-01-01', ab) })
pruefe('erster Lauf unter der Schwelle: kein Alarm', merkeWechsel(5, teil(1, 4), wurzel, TAG).length === 0)
pruefe('zweiter Lauf desselben Tages überschreitet sie: Alarm über alle 6', merkeWechsel(5, teil(5, 2), wurzel, TAG).length === 6)
pruefe('derselbe Sprung meldet nicht zweimal', merkeWechsel(5, teil(5, 2), wurzel, TAG).length === 0)
pruefe('die Datei hält den Befund', ladeUngeklaerteFolgen(wurzel).entfaellt.size === 6)
pruefe('ungeklaerteKennungen nennt genau diese sechs', [...ungeklaerteKennungen(wurzel)].join() === '1,2,3,4,5,6', [...ungeklaerteKennungen(wurzel)])

pruefe('ohne Datei ist nichts festgehalten', Object.keys(ladeUngeklaertDatei(join(wurzel, 'leer')).tage).length === 0)

console.log('\nWirkung: weder ja noch nein, kein Termin')
const video = (show: number, id: number, nummer: number, sprachen: string[], am: string) => ({
  id,
  languages: sprachen,
  season: '1',
  shortNumber: String(nummer),
  releaseDate: `${am}T10:00:00Z`,
  url: `https://animationdigitalnetwork.com/de/video/${show}-x/${id}-folge-${nummer}`,
})
const schreibe = (show: number, videos: unknown[]) => writeFileSync(join(wurzel, 'data', 'adn-raw', `${show}.json.gz`), gzipSync(JSON.stringify({ showId: show, videos })))
schreibe(5, [1, 2, 3, 4, 5, 6].map((i) => video(5, i, i, mit, '2026-01-01')))
schreibe(6, [...[11, 12].map((i) => video(6, i, i - 10, mit, '2026-01-01')), video(6, 13, 3, ohne, '2026-01-01')])
const archiv = ladeAdnArchiv()
const serie = beurteileAdnVerweis('https://animationdigitalnetwork.com/de/video/5-x', archiv)
pruefe('ganze Reihe aus dem Sprung: ungeklärt, kein Nein', serie.art === 'ungeklaert' && serie.dub === undefined, serie)
const folge = beurteileAdnVerweis('https://animationdigitalnetwork.com/de/video/5-x/1-folge-1', archiv)
pruefe('Folge aus dem Sprung: ungeklärt', folge.art === 'ungeklaert' && folge.dub === undefined, folge)
pruefe('andere Reihe bleibt gemischt', beurteileAdnVerweis('https://animationdigitalnetwork.com/de/video/6-x', archiv).art === 'gemischt')
pruefe('Sprungfolgen zählen nicht als deutsch', archiv.folgenMitVde === 2, archiv.folgenMitVde)
pruefe('Sprungfolgen setzen keinen Termin', [...ausreisserAusArchiv(wurzel)].sort().join() === '1,2,3,4,5,6', [...ausreisserAusArchiv(wurzel)])

console.log('\nVerdrahtung im Bau')
const show = (showId: number, nummern: number[], id: (n: number) => number, am: (n: number) => string) => ({
  showId,
  title: `Reihe ${showId}`,
  titleId: showId,
  batch: false,
  episodes: nummern.map((n) => ({ date: am(n), time: '12:00', episode: n, season: '1', url: video(showId, id(n), n, mit, am(n)).url })),
})
const alt = [1, 2, 3, 4, 5, 6]
const lauf = [1, 2, 3, 4, 5, 6, 7]
const am = (n: number) => `2026-10-0${n}`
writeFileSync(
  join(wurzel, 'data', 'adn.json'),
  JSON.stringify({ scrapedAt: '', window: { from: '', to: '' }, shows: [show(5, alt, (n) => n, am), show(7, lauf, (n) => 30 + n, am)] }),
)
merkeWechsel(7, { folgen: { ...folgen(6, '2026-10-01', 31), 37: { am: '2026-11-30', staffel: '1' } } }, wurzel, TAG)
const titel = (id: number) => ({ id, titleRomaji: `Reihe ${id}`, streams: [] }) as unknown as Title
const titles = new Map([5, 7, 8].map((id) => [id, titel(id)]))
/* Ein kuratierter Termin derselben offenen Staffel darf aus ADNs vde keinen Beleg ziehen. */
const kuratiert = { slug: 'hand-7', titleId: 8, name: 'Handeintrag', platform: 'adn', platformUrl: 'https://animationdigitalnetwork.com/de/video/7-x?s=1', releaseType: 'weekly', schedule: { firstEpisodeDate: am(1) }, year: 2026, sources: [] } as unknown as Release
const releases: Release[] = [kuratiert]
ergaenzeAdnTitel({ titles, releases, titleByName: new Map(), seenSlugs: new Set() })
pruefe('alte Reihe: kein Termin', !releases.some((r) => r.titleId === 5), releases)
const offen = releases.find((r) => r.titleId === 7)
pruefe('laufende Staffel: Termin bleibt, Synchro offen', offen?.sprache === 'offen' && offen.schedule.episodeCount === 7, offen)
pruefe('laufende Staffel: kein Weg mit dub', !titles.get(7)!.streams.some((s) => s.dub), titles.get(7)!.streams)

pruefe('kuratierter Termin der offenen Staffel: kein Weg mit dub', !titles.get(8)!.streams.some((s) => s.dub), titles.get(8)!.streams)

console.log('\nVerdrahtung im Abruf (fetch-adn.ts --laufend mit Attrappe)')
const projekt = resolve(import.meta.dirname, '..')
const kulisse = join(wurzel, 'abruf')
mkdirSync(join(kulisse, 'data', 'adn-raw'), { recursive: true })
writeFileSync(join(kulisse, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
const alteListe = [1, 2, 3, 4, 5, 6, 7].map((i) => video(1375, i, i, i === 7 ? mit : ohne, '2026-01-01'))
writeFileSync(join(kulisse, 'data', 'adn-raw', '1375.json.gz'), gzipSync(JSON.stringify({ showId: 1375, videos: alteListe })))
writeFileSync(join(kulisse, 'antwort.json'), JSON.stringify(alteListe.map((x) => ({ ...x, languages: mit }))))
const tsx = createRequire(join(projekt, 'package.json')).resolve('tsx/cli')
const attrappe = pathToFileURL(join(projekt, 'tools/adn-franzoesisch-mock.mjs')).href
const abruf = () =>
  spawnSync(process.execPath, [tsx, '--import', attrappe, join(projekt, 'pipeline/fetch-adn.ts'), '--laufend'], {
    cwd: projekt,
    encoding: 'utf8',
    env: { ...process.env, AK_ROOT: kulisse, AK_ADN_ANTWORT: join(kulisse, 'antwort.json'), AK_ADN_LISTE: '', AK_ADN_STATUS: '', AK_ADN_WIEDERHOLUNG_MS: '0' },
  })
const erster = abruf()
const ausgabe = `${erster.stdout}${erster.stderr}`
pruefe('neuer Sprung: der Lauf meldet ihn', ausgabe.includes('Sprung auf vde — 6 Folgen'), ausgabe.slice(-600))
pruefe('neuer Sprung: der Lauf endet rot', erster.status === 1, erster.status)
pruefe('neuer Sprung: die Folgen stehen in der Datei', ladeUngeklaerteFolgen(kulisse).entfaellt.size === 6, [...ladeUngeklaerteFolgen(kulisse).entfaellt])
const zweiter = abruf()
pruefe('nächster Lauf ohne neuen Wechsel bleibt grün', zweiter.status === 0, `${zweiter.stdout}${zweiter.stderr}`.slice(-600))
pruefe('Lieferliste führt die Datei', readFileSync(join(projekt, 'tools', 'quellen-liste.sh'), 'utf8').split('\n').includes('  data/adn-ungeklaert.json'))

rmSync(wurzel, { recursive: true, force: true })
console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt` : '\nalle Zusicherungen erfüllt')
process.exit(fehler ? 1 : 0)
