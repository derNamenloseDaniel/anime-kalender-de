/**
 * Wächter (29.11.2026): Ein Crunchyroll-Block ohne Deutsch kippt das Urteil nicht, wenn ein Zwillingsblock
 * „<gleicher Name> (German Dub)“ mit gleicher Folgenzahl deutsch ist (Brave Story, seriesId GXJHM3K5M: 1/0 neben 1/1).
 * Gegenprobe: Ohne Zwilling bleibt der nichtdeutsche Block ein Nein.
 */
import { beurteile, type CrSerie } from './lib/crunchyroll-dub.ts'
import { ohneJapanischeZwillinge } from './lib/cr-zwillingsblock.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const block = (name: string, folgen: number, deutsch: number) => ({
  name,
  staffelId: name,
  folgen,
  kacheln: folgen,
  deutsch,
  fremd: 0,
  deutscheFassung: deutsch > 0,
})
const serie = (staffeln: ReturnType<typeof block>[]): CrSerie =>
  ({ url: 'https://www.crunchyroll.com/brave-story/x', seriesId: 'GXJHM3K5M', quelle: 'api', katalog: 'de', geprueftAm: '2026-11-29', deutschImAngebot: true, staffeln }) as unknown as CrSerie
const film = { id: 1681, episodes: 1, format: 'MOVIE', jpYear: 2006, titleEn: 'Brave Story', streams: [] } as unknown as Title

const mitZwilling = serie([block('Brave Story', 1, 0), block('Brave Story (German Dub)', 1, 1)])
pruefe('Brave Story: Zwillingsblock lässt das Ja stehen', beurteile(mitZwilling, [film]).some((u) => u.titleId === 1681 && u.dub === true), beurteile(mitZwilling, [film]))

const ohneZwilling = serie([block('Brave Story', 1, 0), block('Anderer Film (German Dub)', 1, 1)])
pruefe('Gegenprobe: nichtdeutscher Block ohne Zwilling bleibt ohne Urteil', beurteile(ohneZwilling, [film]).length === 0, beurteile(ohneZwilling, [film]))

const andereZahl = serie([block('Heart Throb', 13, 0), block('Heart Throb (German Dub)', 1, 1)])
pruefe('Zwilling nur bei gleicher Folgenzahl', ohneJapanischeZwillinge(andereZahl.staffeln ?? []).length === 2)

const nurJapanisch = serie([block('Brave Story', 1, 0)])
pruefe('Block ohne jeden deutschen Zwilling bleibt stehen', ohneJapanischeZwillinge(nurJapanisch.staffeln ?? []).length === 1)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
