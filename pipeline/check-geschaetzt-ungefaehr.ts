/**
 * Zusicherung: ein geschätzter Tag (`estimated`) trägt an jedem Anzeigeort das „≈“, ein belegter keins (Banana Fish, Netflix-Komplettstart, Issue 5496):
 * Panel-Zeile „ab …“ (`seitAbText`), Fahne der Kachel (`artName`) und die Pille unten, die einen geschätzten Tag gar nicht nennt (`seitDatumVon`).
 * Aufruf: `npm run check:logic`.
 */
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { seitAbText } from '../web/src/components/detail/seit-datum.ts'
import { terminTeil } from '../web/src/components/detail/termin-zeile.tsx'
import { seitDatumVon } from '../web/src/components/detail/chips-regeln.ts'
import { artName } from '../web/src/lib/kachel-folgen.ts'
import { translate } from '../web/src/lib/i18n.tsx'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const heute = '2026-12-01'
const ev = (o: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: 'bf@2026-12-10', releaseSlug: 'bf-netflix', titleId: 1, name: 'BF', date: '2026-12-10', releaseType: 'batch', platform: 'netflix', episodeCount: 24, imAngebot: true, ...o }) as unknown as ReleaseEvent

const rel = (estimated: boolean) => ({ slug: 'r', platform: 'netflix', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-10', estimated } }) as unknown as Release

console.log('\nPanel „ab …“:')
const ab = (geschaetzt?: boolean, datum = '2026-12-10') => seitAbText(datum, heute, translate, geschaetzt)
pruefe('geschätzt, künftig: „ab ≈ 10.12.2026“', ab(true) === 'ab ≈ 10.12.2026', ab(true))
pruefe('belegt, künftig: „ab 10.12.2026“ ohne ≈', ab(false) === 'ab 10.12.2026', ab(false))
pruefe('ohne Angabe: kein ≈', ab(undefined) === 'ab 10.12.2026', ab(undefined))
pruefe('geschätzt, vergangen: „seit ≈ 20.11.2026“', ab(true, '2026-11-20') === 'seit ≈ 20.11.2026', ab(true, '2026-11-20'))
pruefe('belegt, vergangen: „seit 20.11.2026“', ab(false, '2026-11-20') === 'seit 20.11.2026', ab(false, '2026-11-20'))
pruefe('ohne Datum: nichts', seitAbText(undefined, heute, translate, true) === undefined)

const zeile = (estimated: boolean) => terminTeil(rel(estimated), undefined, heute, translate)
pruefe('Panel-Zeile eines geschätzten Releases: „ab ≈ 10.12.2026“', zeile(true) === 'ab ≈ 10.12.2026', zeile(true))
pruefe('Panel-Zeile eines belegten Releases: „ab 10.12.2026“', zeile(false) === 'ab 10.12.2026', zeile(false))

console.log('\nFahne der Kachel:')
pruefe('geschätzt ohne Uhrzeit: „≈ Neu bei Netflix“', artName('imAngebot', [ev({ estimated: true })], translate) === '≈ Neu bei Netflix', artName('imAngebot', [ev({ estimated: true })], translate))
pruefe('belegt: „Neu bei Netflix“ ohne ≈', artName('imAngebot', [ev()], translate) === 'Neu bei Netflix', artName('imAngebot', [ev()], translate))
pruefe('geschätzt mit Uhrzeit: die Zeit-Pille trägt das Zeichen, die Fahne nicht', artName('imAngebot', [ev({ estimated: true, time: '08:00' })], translate) === 'Neu bei Netflix')
pruefe('Fahne „Staffelstart“ geschätzt: „≈“ davor', artName('start', [ev({ estimated: true, imAngebot: false })], translate).startsWith('≈ '))
pruefe('Fahne „Staffelstart“ belegt: kein ≈', !artName('start', [ev({ imAngebot: false })], translate).includes('≈'))
pruefe('im Bündel zählt der Termin mit Marke, nicht der erste', artName('imAngebot', [ev({ estimated: true, imAngebot: false }), ev()], translate) === 'Neu bei Netflix')

console.log('\nPille unten:')
pruefe('ein geschätzter Tag steht nie als „seit/ab“ in der Pille', seitDatumVon('netflix', [rel(true)]) === undefined)
pruefe('ein belegter steht dort', seitDatumVon('netflix', [rel(false)]) === '2026-12-10')

console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
