/**
 * Grenzfälle der Toggo-„offen“-Prüfung: `fensterOffen` und `bloeckeOffen` (`shared/toggo-fenster.ts`) sowie `toggoKompakt`
 * (`shared/kachel-toggo.ts`). Fenster sind `[ab, ende)`: `ab` zählt, `ende` nicht; Blöcke mit `bis < von` zählen nie.
 * Erwartete Werte stehen fest hier, nie aus dem Prüfling. Aufruf: `npm run check:logic`.
 */
import type { StreamLink, WatchLink } from '../shared/types.ts'
import { toggoKompakt } from '../shared/kachel-toggo.ts'
import { bloeckeOffen, fensterOffen, type ToggoBlock, type ToggoFenster } from '../shared/toggo-fenster.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const block = (von: number, ab: string, ende: string, bis = von): ToggoBlock => ({ staffel: 1, von, bis, ab, ende })

console.log('\nfensterOffen: [ab, ende):')
const zwei: ToggoFenster[] = [['2026-11-01T10:00', '2026-11-02T10:00'], ['2026-11-05T23:59', '2026-11-06T00:00']]
pruefe('leere Liste: zu', fensterOffen([], '2026-11-01T10:00') === false)
pruefe('genau auf ab: offen', fensterOffen(zwei, '2026-11-01T10:00') === true)
pruefe('eine Minute vor ab: zu', fensterOffen(zwei, '2026-11-01T09:59') === false)
pruefe('eine Minute vor ende: offen', fensterOffen(zwei, '2026-11-02T09:59') === true)
pruefe('genau auf ende: zu', fensterOffen(zwei, '2026-11-02T10:00') === false)
pruefe('eine Minute nach ende: zu', fensterOffen(zwei, '2026-11-02T10:01') === false)
pruefe('zwischen den Fenstern: zu', fensterOffen(zwei, '2026-11-03T12:00') === false)
pruefe('zweites Fenster: 23:59 offen', fensterOffen(zwei, '2026-11-05T23:59') === true)
pruefe('zweites Fenster: 00:00 des Folgetags zu', fensterOffen(zwei, '2026-11-06T00:00') === false)
pruefe('nur das zweite Fenster passt: offen', fensterOffen(zwei, '2026-11-05T23:59') === true && fensterOffen([zwei[0]!], '2026-11-05T23:59') === false)
pruefe('nur das erste Fenster passt: offen', fensterOffen(zwei, '2026-11-01T15:00') === true && fensterOffen([zwei[1]!], '2026-11-01T15:00') === false)

console.log('\nbloeckeOffen: [ab, ende), bis >= von:')
const bloecke = [block(1, '2026-11-01T10:00', '2026-11-02T10:00'), block(2, '2026-11-05T23:59', '2026-11-06T00:00')]
pruefe('leere Liste: zu', bloeckeOffen([], '2026-11-01T10:00') === false)
pruefe('genau auf ab: offen', bloeckeOffen(bloecke, '2026-11-01T10:00') === true)
pruefe('eine Minute vor ab: zu', bloeckeOffen(bloecke, '2026-11-01T09:59') === false)
pruefe('eine Minute vor ende: offen', bloeckeOffen(bloecke, '2026-11-02T09:59') === true)
pruefe('genau auf ende: zu', bloeckeOffen(bloecke, '2026-11-02T10:00') === false)
pruefe('eine Minute nach ende: zu', bloeckeOffen(bloecke, '2026-11-02T10:01') === false)
pruefe('zweiter Block: 23:59 offen, 00:00 zu', bloeckeOffen(bloecke, '2026-11-05T23:59') === true && bloeckeOffen(bloecke, '2026-11-06T00:00') === false)
pruefe('nur der zweite Block passt: offen', bloeckeOffen([bloecke[1]!], '2026-11-05T23:59') === true && bloeckeOffen([bloecke[0]!], '2026-11-05T23:59') === false)
pruefe('nur der erste Block passt: offen', bloeckeOffen([bloecke[0]!], '2026-11-01T15:00') === true && bloeckeOffen([bloecke[1]!], '2026-11-01T15:00') === false)
const kaputt = [block(5, '2026-01-01T00:00', '2027-01-01T00:00', 4), block(7, '2026-01-01T00:00', '2027-01-01T00:00', 3)]
pruefe('Blöcke mit bis < von zählen nie', bloeckeOffen(kaputt, '2026-06-01T12:00') === false)
pruefe('bis = von zählt', bloeckeOffen([block(5, '2026-01-01T00:00', '2027-01-01T00:00', 5)], '2026-06-01T12:00') === true)
pruefe('kaputter Block neben gutem: gutes entscheidet', bloeckeOffen([...kaputt, block(9, '2026-06-01T00:00', '2026-06-02T00:00', 9)], '2026-06-01T12:00') === true)

console.log('\ntoggoKompakt:')
const JETZT = '2026-11-07T10:00'
const offen1 = block(3, '2026-11-01T00:00', '2026-11-20T00:00')
const offen2 = block(4, '2026-12-01T00:00', '2026-12-10T00:00')
const zu1 = block(1, '2026-01-01T00:00', '2026-11-07T10:00')
const zu2 = block(2, '2026-02-01T00:00', '2026-03-01T00:00')
const kaputtBlock = block(8, '2026-01-01T00:00', '2027-01-01T00:00', 7)
const weg: WatchLink = {
  name: 'Toggo',
  url: 'https://example.test/toggo',
  kind: 'stream',
  zugang: 'kostenlos',
  toggo: [zu1, offen2, zu2, offen1, kaputtBlock],
}
const kompakt = toggoKompakt(weg, JETZT)
pruefe('toggo verschwindet', !('toggo' in kompakt), Object.keys(kompakt))
pruefe('toggoOffen: zwei offene Fenster, sortiert, geschlossene und kaputte weg',
  JSON.stringify(kompakt.toggoOffen) === '[["2026-11-01T00:00","2026-11-20T00:00"],["2026-12-01T00:00","2026-12-10T00:00"]]', kompakt.toggoOffen)
pruefe('übrige Felder bleiben', kompakt.name === 'Toggo' && kompakt.url === 'https://example.test/toggo' && kompakt.kind === 'stream' && kompakt.zugang === 'kostenlos', kompakt)
pruefe('Eingabe bleibt unverändert', weg.toggo?.length === 5 && !('toggoOffen' in weg))
pruefe('alles geschlossen: leere Liste, toggo weg', JSON.stringify(toggoKompakt({ ...weg, toggo: [zu1, zu2] }, JETZT).toggoOffen) === '[]' && !('toggo' in toggoKompakt({ ...weg, toggo: [zu1, zu2] }, JETZT)))
pruefe('leere Blockliste: leere Liste (toggo [] ist ein Weg mit Fenstern)', JSON.stringify(toggoKompakt({ ...weg, toggo: [] }, JETZT).toggoOffen) === '[]')
pruefe('Block endet genau jetzt: weg; eine Minute später: bleibt',
  toggoKompakt({ ...weg, toggo: [block(1, '2026-01-01T00:00', '2026-11-07T10:00')] }, JETZT).toggoOffen?.length === 0
  && toggoKompakt({ ...weg, toggo: [block(1, '2026-01-01T00:00', '2026-11-07T10:01')] }, JETZT).toggoOffen?.length === 1)
const ohne: WatchLink = { name: 'Amazon', url: 'https://example.test/a', kind: 'buy' }
const ohne2: StreamLink = { platform: 'netflix', url: 'https://example.test/n' } as StreamLink
pruefe('Weg ohne toggo (WatchLink): dasselbe Objekt', toggoKompakt(ohne, JETZT) === ohne)
pruefe('Stream ohne toggo: dasselbe Objekt', toggoKompakt(ohne2, JETZT) === ohne2)
pruefe('Weg mit toggo: neues Objekt', toggoKompakt(weg, JETZT) !== weg)

console.log(verletzt === 0 ? '\nalle Zusicherungen erfüllt' : `\n${verletzt} verletzt`)
if (verletzt > 0) process.exit(1)
