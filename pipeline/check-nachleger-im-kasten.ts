/**
 * Zusicherung: Die Nachleger-Angabe („Netflix legt Folge 24 am 12.12. nach“) steht weder in der Folgenliste (Daniel, 27.11.2026, Black
 * Clover S2: „keine folgen ankündigung info im folgen kasten“) noch im Kopf des roten Kastens (Daniel, 09.12.2026, Daemons: „oben in der
 * roten box darf nur allgemeine info stehen, keine für einen spezifischen anbieter“), sondern als Abzeichen an der Pille des Anbieters
 * (`pipeline/check-pille-folgen-kalender.ts`). Aufruf: `npm run check:logic`.
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { KastenKopfblock } from '../web/src/components/detail/antwort-kasten-kopfblock.tsx'
import { FolgenMitNachlegern } from '../web/src/components/detail/nachleger-zeilen.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ZEILE = 'Crunchyroll: Folge 4 am Sa 28.11. um 17:00 Uhr'
const antwort = { art: 'laeuft', haupt: { platform: 'netflix', date: '2026-11-29', episode: 5 } }
const titel = { id: 1, slug: 't' } as unknown as Title
const umschalter = { aktivDisc: false, streamLeer: false, discLeer: true, onWahl: () => undefined }
const kopf = renderToStaticMarkup(
  h(KastenKopfblock, { antwort, title: titel, today: '2026-11-27', T: (k: string) => k, haupt: 'Nächste Folge', gedaempft: false, neben: '', zaehl: '', umschalter, nachleger: [ZEILE] } as never),
)
pruefe('Kopf des roten Kastens trägt keine Nachleger-Zeile mehr', !kopf.includes(ZEILE), kopf.slice(0, 300))
pruefe('der Antwortbereich reicht keine Nachleger an den Kasten', !readFileSync('web/src/components/detail/antwort-bereich.tsx', 'utf8').includes('nachleger='))

const ev = (platform: string, schedule: object): Release => ({ slug: platform, titleId: 1, platform, releaseType: 'weekly', schedule }) as unknown as Release
const releases = [
  ev('netflix', { firstEpisodeDate: '2026-10-25', firstEpisodeNumber: 1, episodeCount: 8 }),
  ev('crunchyroll', { firstEpisodeDate: '2026-11-28', firstEpisodeNumber: 4, episodeCount: 3, time: '17:00' }),
]
const liste = renderToStaticMarkup(h(FolgenMitNachlegern, { titleId: 1, wege: [], antwort: antwort as never, releases, jetzt: new Date('2026-11-27T12:00:00+01:00') }))
pruefe('Folgenliste enthält keine Nachleger-Zeile', !liste.includes('Uhr') && !liste.includes(' am Sa '), liste.slice(0, 200))

console.log(verletzt ? `✖ ${verletzt} Verstöße` : '✔ Nachleger stehen an der Pille, nicht im Kasten')
process.exit(verletzt ? 1 : 0)
