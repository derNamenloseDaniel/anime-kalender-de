/**
 * Zusicherungen zu `lib/widerspruch-marken.ts` (22.12.2026): Ein Bauabbruch nennt je Fehler mit eindeutigem Titel eine Marke, bleibt aber ein Abbruch.
 * Die Fehlerzeilen sind echte aus den Sammel-PRs 7662 und 7736. Läuft in `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Release, Title } from '../shared/types.ts'
import { ROOT } from './lib/util.ts'
import { titelDesFehlers, widerspruchMarken } from './lib/widerspruch-marken.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
}

const slugs = new Map([['auto-150672-joyn', 150672], ['auto-150672-tv', 150672], ['auto-9-tv', 9], ['ohne-titel', -1]])
const bekannt = (id: number) => [9, 150672, 177704].includes(id)
const FAELLE: [string, number | undefined][] = [
  ['Titel 177704 (MASHLE: Sanma Taisou): crunchyroll dub:true, aber aniSearch führt Deutsch als „Geplant“', 177704],
  ['Anime 9: alle Termine auf netflix widerlegt', 9],
  ['"auto-150672-joyn": Quelle nennt einen Wochentakt, der Termin steht als „alle Folgen" (batch)', 150672],
  ['"auto-150672-joyn": 3 Joyn-Folge(n) geschätzt, obwohl der TV-Sendeplan ("auto-150672-tv") belegt ist', 150672],
  ['"auto-150672-joyn": Joyn zählt 3 erschienene Folgen, das Fernsehen ("auto-9-tv") 4', undefined],
  ['Titel 9: gleicher Weg wie Titel 177704', undefined],
  ['Titel 12345: kein Titel im Bestand', undefined],
  ['"ohne-titel": Release ohne Titel (titleId -1)', undefined],
  ['aniSearch-Zeile 5 und AniList-Titel 9 sind dasselbe Werk', undefined],
  ['Suchadresse an Titel 9', undefined],
  ['releases.json fehlt', undefined],
]
for (const [zeile, soll] of FAELLE) {
  const ist = titelDesFehlers(zeile, slugs, bekannt)
  pruefe(`${soll ?? 'keine Marke'}: ${zeile.slice(0, 60)}`, ist === soll, ist)
}

const titles = new Map([[9, { id: 9, titleRomaji: 'Neun', streams: [{ url: 'https://a.example/9' }] } as unknown as Title]])
const releases = [{ slug: 'auto-9-tv', titleId: 9, sources: ['https://b.example/9'] } as unknown as Release]
const marken = liesMarken(widerspruchMarken(['"auto-9-tv": kaputt', 'Struktur kaputt', 'Anime 9: auch'], { titles, releases }).join('\n'))
pruefe('je Fehler mit Titel eine Marke, der Fehler ohne Titel bekommt keine', marken.length === 2 && marken.every((m) => m.titleId === 9 && m.pruefung === 'bau-widerspruch'), marken)
pruefe('die Marke trägt Grund, Adressen und Namen', JSON.stringify(marken[0]) === JSON.stringify({ titleId: 9, pruefung: 'bau-widerspruch', grund: '"auto-9-tv": kaputt', adressen: { 'https://a.example/9': 0, 'https://b.example/9': 0 }, namen: ['Neun'] }), marken[0])

/* Hinter dem Schalter (24.12.2026, PR 7985): die echte DD-06-Zeile; `ohne-synchro.json` führt Wege nur bei Nachgetragenen. */
const DD06 = 'Titel 202282 (Disney Twisted-Wonderland: THE ANIMATION - Season 2: EPISODE of SAVANACLAW): hinter dem Toggle, aber aniSearch-Dub-Liste und aniSearch-Kennung „d"'
const hinterToggle = () => [{ id: 7, titleRomaji: 'Sieben' }, { id: 202282, titleRomaji: 'Savanaclaw' }, { id: 9, titleRomaji: 'Neun alt' }] as unknown as Title[]
const zeilen = [DD06, 'Titel 7: gleicher Weg wie Titel 202282', 'Titel 9: gleicher Weg wie Titel 7', 'Titel 12345: unbekannt', 'releases.json fehlt', 'Anime 9: auch']
const dahinter = liesMarken(widerspruchMarken(zeilen, { titles, releases, hinterToggle }).join('\n'))
pruefe('Titel hinter dem Schalter: eine Marke für 202282, keine bei zwei Titeln, unbekannter Kennung oder Struktur', JSON.stringify(dahinter.map((m) => m.titleId)) === '[202282,9]', dahinter)
pruefe('die Marke trägt seinen Namen; der Hauptbestand geht vor', JSON.stringify(dahinter.map((m) => m.namen)) === '[["Savanaclaw"],["Neun"]]', dahinter)
pruefe('ohne die Titel hinter dem Schalter bleibt die Zeile ohne Marke', widerspruchMarken([DD06], { titles, releases }).length === 0)

/** Der Abbruch als eigener Prozess: Exit 1 mit und ohne Bestand, die Marke nur mit. */
function abbruch(bestand: string): { status: number | null; marken: number } {
  const code = `import { brichAbBeiWiderspruch } from './pipeline/lib/bau-widerspruch.ts'; brichAbBeiWiderspruch(['Titel 9: kaputt'], 'x'${bestand}); console.log('lief weiter')`
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], { cwd: join(ROOT), encoding: 'utf8', timeout: 60_000, env: { ...process.env, BAU_VERGLEICH: '' } })
  if (r.stdout.includes('lief weiter')) return { status: -1, marken: 0 }
  return { status: r.status, marken: liesMarken(r.stdout).length }
}
const mit = abbruch(', { titles: new Map([[9, { id: 9 }]]), releases: [] }')
const ohne = abbruch('')
pruefe('mit Bestand: Abbruch mit Exit 1 und Marke', mit.status === 1 && mit.marken === 1, mit)
pruefe('ohne Bestand: Abbruch mit Exit 1 wie bisher, keine Marke', ohne.status === 1 && ohne.marken === 0, ohne)

if (fehler) process.exit(1)
console.log('check-widerspruch-marken: alle Zusicherungen gehalten.')
