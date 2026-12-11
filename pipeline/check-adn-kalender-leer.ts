/**
 * Zusicherungen zu `pipeline/lib/adn-kalender.ts` (10.12.2026): Ein leerer ADN-Kalender ist nur „erreichbar, aber leer", wenn das Archiv
 * im Fenster keine deutsche Folge kennt; eine Antwort ohne `videos`-Liste ist kein gelesener Tag. Die Rohantwort ist ein gekürzter echter
 * Eintrag (TOUGEN ANKI Folge 10, ADN-Serienabruf vom 10.12.2026, Felder wie ADN sie liefert); sie liegt in einem Temp-Ordner, nicht in `data/adn-raw`.
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { archivDeutschImFenster, kalenderUrteil, kalenderVideos } from './lib/adn-kalender.ts'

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
  pruefe('eine deutsche Folge im Fenster', archivDeutschImFenster(archiv, '2026-12-02', '2026-12-10') === 1)
  pruefe('Untertitelfolge zählt nicht', archivDeutschImFenster(archiv, '2026-11-27', '2026-11-27') === 0)
  pruefe('Fenster einschließlich: Starttag', archivDeutschImFenster(archiv, '2026-12-04', '2026-12-10') === 1)
  pruefe('Fenster einschließlich: Endtag', archivDeutschImFenster(archiv, '2026-11-01', '2026-12-04') === 1)
  pruefe('vor dem Fenster: nichts', archivDeutschImFenster(archiv, '2026-12-05', '2026-12-31') === 0)
  pruefe('nach dem Fenster: nichts', archivDeutschImFenster(archiv, '2026-11-01', '2026-12-03') === 0)

  console.log('\nUrteil')
  const u = (tageOk: number, tageFormfehler: number, serien: number, archivDeutsch: number) => kalenderUrteil({ tageOk, tageFormfehler, serien, archivDeutsch })
  pruefe('Serien gefunden: Erfolg', u(121, 0, 3, 0).erfolg && u(121, 0, 3, 0).fehler === undefined)
  pruefe('leer, Archiv ohne deutsche Folge: Erfolg (erreichbar, aber leer)', u(121, 0, 0, 0).erfolg)
  pruefe('leer, Archiv kennt deutsche Folgen: Fehler mit Zahl', !u(121, 0, 0, 29).erfolg && u(121, 0, 0, 29).fehler?.includes('29') === true, u(121, 0, 0, 29))
  pruefe('leer, Archiv kennt genau eine: schon Fehler', !u(5, 0, 0, 1).erfolg)
  pruefe('kein Tag, Formfehler: Fehler nennt die Form', !u(0, 7, 0, 0).erfolg && u(0, 7, 0, 0).fehler?.includes('videos') === true, u(0, 7, 0, 0))
  pruefe('kein Tag, kein Formfehler: nicht abrufbar', !u(0, 0, 0, 0).erfolg && u(0, 0, 0, 0).fehler === 'kein einziger Tag abrufbar')
  pruefe('einzelne Formfehler neben guten Tagen: kein Fehler allein', u(100, 3, 2, 0).erfolg)
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nADN-Kalender-Urteil: alle Zusicherungen halten.')
