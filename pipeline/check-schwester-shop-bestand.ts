/**
 * Zusicherungen zu „freenet meinVOD: Deutsch laut Schwester-Shop“ am gebauten Bestand (13.10.2026): Jede Kennzeichnung hat ihren
 * Schwester-Beleg und kein `dubRanges` daneben, und kein freenet-Weg mit Schwester-Beleg und ohne eigene Angabe bleibt ungekennzeichnet; kein Weg trägt den
 * Marker trotz Katalogbefund (`data/freenet-sprache.json`, „Marker trotz Befund“), und ein Weg mit Befund gilt nicht als ungekennzeichnet.
 * Läuft in `check:bestand` (nach dem Bau), nicht in `check:logic`. Die Regel selbst prüft `check-schwester-shop.ts`.
 */
import { existsSync } from 'node:fs'
import { readJson } from './lib/util.ts'
import { schwesterBelegtDeutsch, schwesterFehler } from './lib/schwester-shop.ts'
import { type FreenetDatei, freenetUrteil } from './lib/freenet-sprache.ts'
import { meldeVerletzte } from './lib/quarantaene.ts'
import type { Title, WatchLink } from '../shared/types.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (!ok) {
    fehler++
    console.error(`FEHLER: ${name} ${info}`)
  }
}

const OUT = 'public/data/titles.json'
if (!existsSync(OUT)) {
  console.error(`FEHLER: ${OUT} fehlt — erst bauen`)
  console.log('VERSTÖSSE: 1')
  process.exit(1)
}
const titel = readJson<Title[]>(OUT, [])
const katalog = readJson<FreenetDatei>('data/freenet-sprache.json', { items: {} })
const befund = (w: WatchLink) => freenetUrteil(w, katalog)
const freenet = (t: Title) => (t.watchLinks ?? []).filter((w) => /^freenet meinvod$/i.test(w.name))
const mitBeleg = titel.filter((t) => freenet(t).length && schwesterBelegtDeutsch(t.watchLinks ?? []))
const falschGekennzeichnet = meldeVerletzte(titel, 'schwester-shop', 'Kennzeichnung ohne Schwester-Beleg oder neben dubRanges', (t) => schwesterFehler([t], befund).length > 0)
pruefe('Bestand: keine Kennzeichnung ohne Schwester-Beleg, keine neben dubRanges, keine trotz Katalogbefund', falschGekennzeichnet.length === 0, schwesterFehler(titel, befund)[0])
const ungekennzeichnet = meldeVerletzte(mitBeleg, 'schwester-shop', 'freenet-Weg mit Schwester-Beleg ungekennzeichnet', (t) =>
  freenet(t).some((w) => !w.dubRanges?.length && w.dubAbgeleitet !== 'schwester-shop' && befund(w) === 'bleibt'),
)
pruefe(
  'Bestand: jeder freenet-Weg ohne eigene Angabe, dessen Schwester Deutsch belegt, ist gekennzeichnet',
  ungekennzeichnet.length === 0,
  ungekennzeichnet.map((t) => t.id).join(', '),
)
console.log(`  ${titel.filter((t) => freenet(t).some((w) => w.dubAbgeleitet)).length} Titel mit „laut Schwester-Shop“ bei freenet`)
if (fehler) {
  console.log(`VERSTÖSSE: ${fehler}`)
  process.exit(1)
}
console.log('VERSTÖSSE: 0')
