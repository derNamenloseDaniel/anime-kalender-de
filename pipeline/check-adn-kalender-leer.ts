/**
 * Zusicherungen zu `pipeline/lib/adn-kalender.ts` (10.12.2026): Ein leerer ADN-Kalender ist nur „erreichbar, aber leer", wenn das Archiv
 * im Fenster keine deutsche Folge kennt; eine Antwort ohne `videos`-Liste ist kein gelesener Tag. Die Rohantwort ist ein gekürzter echter
 * Eintrag (TOUGEN ANKI Folge 10, ADN-Serienabruf vom 10.12.2026, Felder wie ADN sie liefert); sie liegt in einem Temp-Ordner, nicht in `data/adn-raw`.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { archivDeutschImFenster, kalenderUrteil, kalenderVideos, nichtImKatalog, sprachenText, sprachenZaehlen } from './lib/adn-kalender.ts'
import { katalogNachfuehren, mitFrischenFolgen, type AdnVideo } from './lib/adn-folgen.ts'
import type { AdnShow } from './lib/adn.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ROH = {
  videos: [
    {
      id: 32931,
      title: 'TOUGEN ANKI - Folge 10',
      name: 'Was das Herz sieht',
      number: 'Folge 10',
      type: 'EPS',
      releaseDate: '2026-12-04T16:00:00Z',
      languages: ['vostde', 'vde'],
      show: { id: 1311, title: 'TOUGEN ANKI', languages: ['vde', 'vostde'] },
    },
    { id: 32930, title: 'TOUGEN ANKI - Folge 9', releaseDate: '2026-11-27T16:00:00Z', languages: ['vostde'], show: { id: 1311, title: 'TOUGEN ANKI' } },
  ],
}

const ordner = mkdtempSync(join(tmpdir(), 'adn-kalender-leer-'))
try {
  const datei = join(ordner, 'roh.json')
  writeFileSync(datei, JSON.stringify(ROH))
  const body: unknown = JSON.parse(readFileSync(datei, 'utf8'))

  console.log('\nForm der Kalenderantwort')
  pruefe('echte Antwort: Videoliste', kalenderVideos(body)?.length === 2)
  pruefe('leere Liste ist eine gültige Antwort', kalenderVideos({ videos: [] })?.length === 0)
  pruefe('Antwort ohne videos: keine Liste', kalenderVideos({ items: [] }) === undefined)
  pruefe('videos keine Liste: keine Liste', kalenderVideos({ videos: 'x' }) === undefined && kalenderVideos({ videos: {} }) === undefined)
  pruefe('null/Text/Liste statt Objekt: keine Liste', kalenderVideos(null) === undefined && kalenderVideos('x') === undefined && kalenderVideos([]) === undefined)

  console.log('\nArchiv als Gegenprobe')
  const archiv = [{ videos: kalenderVideos(body)! }, {}]
  pruefe('eine deutsche Folge im Fenster', archivDeutschImFenster(archiv, '2026-12-02', '2026-12-10').length === 1)
  pruefe('Untertitelfolge zählt nicht', archivDeutschImFenster(archiv, '2026-11-27', '2026-11-27').length === 0)
  pruefe('Fenster einschließlich: Starttag', archivDeutschImFenster(archiv, '2026-12-04', '2026-12-10').length === 1)
  pruefe('Fenster einschließlich: Endtag', archivDeutschImFenster(archiv, '2026-11-01', '2026-12-04').length === 1)
  pruefe('vor dem Fenster: nichts', archivDeutschImFenster(archiv, '2026-12-05', '2026-12-31').length === 0)
  pruefe('nach dem Fenster: nichts', archivDeutschImFenster(archiv, '2026-11-01', '2026-12-03').length === 0)

  console.log('\nUrteil')
  const u = (tageOk: number, tageFormfehler: number, serien: number, archivDeutsch: number) => kalenderUrteil({ tageOk, tageFormfehler, serien, archivDeutsch })
  pruefe('Serien gefunden: Erfolg', u(121, 0, 3, 0).erfolg && u(121, 0, 3, 0).fehler === undefined)
  pruefe('leer, Archiv ohne deutsche Folge: Erfolg (erreichbar, aber leer)', u(121, 0, 0, 0).erfolg)
  pruefe('leer, Archiv kennt deutsche Folgen: Fehler mit Zahl', !u(121, 0, 0, 29).erfolg && u(121, 0, 0, 29).fehler?.includes('29') === true, u(121, 0, 0, 29))
  pruefe('leer, Archiv kennt genau eine: schon Fehler', !u(5, 0, 0, 1).erfolg)
  pruefe('kein Tag, Formfehler: Fehler nennt die Form', !u(0, 7, 0, 0).erfolg && u(0, 7, 0, 0).fehler?.includes('videos') === true, u(0, 7, 0, 0))
  pruefe('kein Tag, kein Formfehler: nicht abrufbar', !u(0, 0, 0, 0).erfolg && u(0, 0, 0, 0).fehler === 'kein einziger Tag abrufbar')
  pruefe('einzelne Formfehler neben guten Tagen: kein Fehler allein', u(100, 3, 2, 0).erfolg)

  console.log('\nKalender ohne vde (seit 02.12.2026)')
  const o = (deutscheSicht: boolean, ohneKatalog: number, archivDeutsch = 126) => kalenderUrteil({ tageOk: 121, tageFormfehler: 0, serien: 0, archivDeutsch, deutscheSicht, ohneKatalog })
  pruefe('deutsche Sicht, Katalog führt alle: Erfolg mit Marke', o(true, 0).erfolg && o(true, 0).ohneVde === true, o(true, 0))
  pruefe('deutsche Sicht, eine Folge fehlt im Katalog: Fehler nennt sie', !o(true, 1).erfolg && o(true, 1).fehler?.includes('126 deutsche Folgen im Fenster, 1 davon nicht im Katalog') === true, o(true, 1))
  pruefe('keine deutsche Sicht, Katalog führt alle: Fehler ohne Katalogzusatz', !o(false, 0).erfolg && o(false, 0).fehler?.includes('nicht im Katalog') === false, o(false, 0))
  pruefe('leer ohne Archivfolgen: Erfolg ohne Marke', o(true, 0, 0).erfolg && o(true, 0, 0).ohneVde === undefined, o(true, 0, 0))

  const folge = (nr: number, sprachen: string[]) => ({ id: nr, shortNumber: String(nr), order: nr, releaseDate: `2026-12-0${nr}T16:00:00Z`, languages: sprachen, url: `https://x.test/${nr}` }) as unknown as AdnVideo
  const drei = [folge(3, ['vostde', 'vde']), folge(1, ['vde']), folge(2, ['vostde', 'vde'])]
  const serie = (showId: number, ...nummern: number[]) => ({ showId, title: `S${showId}`, url: 'u', batch: false, episodes: nummern.map((n) => ({ date: `2026-12-0${n}`, time: '17:00', url: `https://x.test/${n}` })) }) as unknown as AdnShow
  pruefe('nicht im Katalog: gezählt über die Adresse, über mehrere Serien', nichtImKatalog(drei, [serie(1, 1), serie(2, 3)]) === 1 && nichtImKatalog(drei, []) === 3 && nichtImKatalog(drei, [serie(1, 1, 2, 3)]) === 0)

  console.log('\nKatalog laufender Serien nachführen')
  const nach = katalogNachfuehren([serie(1, 1, 2), serie(2, 1, 2, 3), serie(3, 1)], new Map([[1, [...drei, folge(4, ['vostde'])]], [2, drei.slice(0, 1)]]))
  pruefe('Zuwachs: nur vde, nach Nummer sortiert, Kopf der Serie bleibt', JSON.stringify(nach.shows[0]!.episodes.map((e) => e.episode)) === '[1,2,3]' && nach.shows[0]!.title === 'S1' && nach.shows[0]!.showId === 1, nach.shows[0])
  pruefe('weniger Folgen oder nicht gefragt: unverändert', nach.shows[1]!.episodes.length === 3 && nach.shows[2]!.episodes.length === 1)
  pruefe('Protokoll nennt nur den Zuwachs', JSON.stringify(nach.zeilen) === '["S1: 2 → 3 Folgen"]', nach.zeilen)
  pruefe('gleich viele Folgen: unverändert', katalogNachfuehren([serie(1, 1, 2, 3)], new Map([[1, drei]])).zeilen.length === 0)
  pruefe('Antwort ohne vde: nichts', mitFrischenFolgen(serie(1, 1), [folge(1, ['vostde'])]) === undefined)
  pruefe('eine Folge ist kein Komplettabwurf, drei am selben Tag schon', mitFrischenFolgen(serie(1), [folge(1, ['vde'])])?.batch === false && mitFrischenFolgen(serie(1), [1, 2, 3].map((n) => ({ ...folge(n, ['vde']), releaseDate: '2026-12-01T16:00:00Z' })))?.batch === true)

  console.log('\nSprachen des Kalenders (Diagnose bei leerem Kalender, 13.12.2026)')
  const franz = new Map<string, number>()
  sprachenZaehlen(franz, [
    { id: 1, languages: ['vostf', 'vf'] },
    { id: 2, languages: ['vostf'] },
    { id: 3, languages: ['vostde'] },
    { id: 4 },
  ] as never)
  sprachenZaehlen(franz, [{ id: 5, languages: ['vostf', 'vf'] }] as never)
  pruefe('zählt je Kürzel über mehrere Tage', franz.get('vostf') === 3 && franz.get('vf') === 2 && franz.get('vostde') === 1, [...franz])
  pruefe('Video ohne languages zählt unter „ohne“', franz.get('ohne') === 1)
  pruefe('Text: nach Anzahl absteigend, gleich nach Kürzel', sprachenText(franz) === 'vostf 3, vf 2, ohne 1, vostde 1', sprachenText(franz))
  const tauschA = new Map([['vf', 1], ['vde', 1], ['ohne', 1]])
  const tauschB = new Map([['ohne', 1], ['vde', 1], ['vf', 1]])
  pruefe('Gleichstand: Reihenfolge der Zählung egal (zwei Einfügereihenfolgen)', sprachenText(tauschA) === 'ohne 1, vde 1, vf 1' && sprachenText(tauschB) === 'ohne 1, vde 1, vf 1', [sprachenText(tauschA), sprachenText(tauschB)])
  pruefe('Text ohne Videos', sprachenText(new Map()) === 'keine Videos')
  const mitSprachen = kalenderUrteil({ tageOk: 121, tageFormfehler: 0, serien: 0, archivDeutsch: 75, sprachen: 'vf 4' })
  pruefe('Fehlertext nennt die Kalendersprachen', !mitSprachen.erfolg && mitSprachen.fehler?.endsWith('; Kalender nannte: vf 4') === true, mitSprachen)
  pruefe('ohne Sprachen: Fehlertext wie vorher', u(121, 0, 0, 75).fehler?.includes('Kalender nannte') === false)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nADN-Kalender-Urteil: alle Zusicherungen halten.')
