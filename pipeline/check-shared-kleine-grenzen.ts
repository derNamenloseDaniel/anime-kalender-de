/**
 * Zusicherung: `folgenblockBis` (shared/folgenblock.ts) verwirft den Block bei jedem einzelnen Ausschlussgrund allein, und
 * `netflixAdresseTaugt` (shared/netflix-adresse-pruefung.ts) lehnt Netflix-Adressen ohne passende Kennung ab und lässt fremde Anbieter durch.
 * Anlass: Mutationsprobe N-647 (19.12.2026): vier Mutanten `||` → `&&` in `folgenblockBis` (Zeile 11) und ein Mutant am Ausgang „keine Kennung“
 * von `netflixAdresseTaugt` (Zeile 25) überlebten; die Namenstests prüfen je Grund nur das Zusammenspiel bzw. laufen zu lang für die Probe.
 * Soll-Werte als Literale, Fixtures mit Folgen vor und nach `n` am selben Tag. Läuft in `check:logic`.
 */
import { deepStrictEqual } from 'node:assert/strict'
import { folgenblockBis } from '../shared/folgenblock.ts'
import { netflixAdresseTaugt } from '../shared/netflix-adresse-pruefung.ts'
import type { ReleaseEvent } from '../shared/types.ts'

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  try {
    deepStrictEqual(ist, soll)
    console.log(`  ✓ ${name}`)
  } catch {
    verletzt++
    console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}`)
  }
}

const TAG = '2026-10-16'
const ev = (episode: number | undefined, extra: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: `x@${TAG}#${episode}`, releaseSlug: 'x', titleId: 1, date: TAG, episode, releaseType: 'weekly', platform: 'paramountplus', name: 'T', ...extra }) as ReleaseEvent
const bis = (n: ReleaseEvent, ...weitere: ReleaseEvent[]): number | undefined => folgenblockBis([n, ...weitere], n)

console.log('\nfolgenblockBis: jeder Ausschlussgrund allein beendet den Block, obwohl Folgen danach am selben Tag stehen')
gleich('Grundfall: 4 und 5 am Tag, 6 folgt → bis 6', bis(ev(4), ev(5), ev(6)), 6)
gleich('Grundfall: 4 und 5 am Tag → bis 5', bis(ev(4), ev(5)), 5)
gleich('ohne Folgennummer', bis(ev(undefined), ev(5), ev(6)), undefined)
gleich('geschätzter Start (estimated)', bis(ev(4, { estimated: true }), ev(5), ev(6)), undefined)
gleich('Sichtung als Start', bis(ev(4, { sichtung: true }), ev(5), ev(6)), undefined)
gleich('kein Wochentermin (batch)', bis(ev(4, { releaseType: 'batch' }), ev(5), ev(6)), undefined)
gleich('ausgebliebener Start (verpasst ohne erschienenAm)', bis(ev(4, { verpasst: { erwartetAm: TAG } } as Partial<ReleaseEvent>), ev(5), ev(6)), undefined)
gleich('nachgeholter Start (verpasst mit erschienenAm) zählt', bis(ev(4, { verpasst: { erwartetAm: TAG, erschienenAm: TAG } } as Partial<ReleaseEvent>), ev(5), ev(6)), 6)

console.log('\nfolgenblockBis: Folgen am Tag, die nicht belegt da sind, schließen den Block nicht an')
gleich('Folge 5 geschätzt, 6 belegt', bis(ev(4), ev(5, { estimated: true }), ev(6)), undefined)
gleich('Folge 5 Sichtung, 6 belegt', bis(ev(4), ev(5, { sichtung: true }), ev(6)), undefined)
gleich('Folge 5 ausgeblieben, 6 belegt', bis(ev(4), ev(5, { verpasst: { erwartetAm: TAG } } as Partial<ReleaseEvent>), ev(6)), undefined)
gleich('Folge 5 am anderen Tag, 6 am Tag', folgenblockBis([ev(4), { ...ev(5), date: '2026-10-17' }, ev(6)], ev(4)), undefined)

console.log('\nnetflixAdresseTaugt: nur Netflix-Adressen brauchen eine Kennung')
gleich('fremder Anbieter ohne Netflix-Muster', netflixAdresseTaugt('https://www.crunchyroll.com/de/series/GRMG8ZQZR/beispiel'), true)
gleich('fremder Anbieter, Pfad mit title ohne Zahl', netflixAdresseTaugt('https://www.amazon.de/gp/video/detail/B0B8TR93HR'), true)
gleich('Netflix mit sechsstelliger Kennung', netflixAdresseTaugt('https://www.netflix.com/title/123456'), true)
gleich('Netflix mit fünfstelliger Kennung', netflixAdresseTaugt('https://www.netflix.com/title/12345'), false)
gleich('Netflix-Genre-Liste', netflixAdresseTaugt('https://www.netflix.com/DetectiveConanMovies'), false)

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nKleine shared-Grenzen: alle Zusicherungen erfüllt.')
