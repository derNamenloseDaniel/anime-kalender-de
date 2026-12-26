/**
 * Tägliche Prüfung am gebauten Bestand (26.12.2026, GROTESQQQUE): Welcher Starttag eines Anbieters in den nächsten 30 Tagen ist gemeldet, steht aber nicht im
 * Kalender? Läuft in `check:bestand` nach jedem Bestandsbau. Nur Warnung (Posteingang, Exit 0): Eine Meldung, die niemand zuordnen kann, bringt nichts Falsches
 * live. Regel und Zeilen: `pipeline/lib/termin-bekannt.ts`; was außerhalb des Umfangs liegt, nennt `data/ausserhalb-umfang.yaml`.
 */
import { todayIso } from '../shared/time.ts'
import type { Release, Title } from '../shared/types.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'
import { ausschlussFuer, ausserhalbVonHand } from './lib/ausserhalb-umfang.ts'
import type { Vorschlag } from './lib/meldungen.ts'
import { kalenderTermine } from './lib/meldungen-ohne-release.ts'
import { terminLage, terminLageZeilen } from './lib/termin-bekannt.ts'
import { readJson } from './lib/util.ts'

const heute = todayIso()
const meldungen = readJson<{ proposals?: Vorschlag[] }>('data/proposals/anime2you.json', {}).proposals ?? []
const lesungen = readJson<{ vorschlaege?: GespeicherterVorschlag[] }>('data/proposals/anime2you-extraktion.json', {}).vorschlaege ?? []
const kalender = kalenderTermine(readJson<Release[]>('public/data/releases.json', []), readJson<Title[]>('public/data/titles.json', []))
const ausserhalb = ausserhalbVonHand()
const lage = terminLage(meldungen, lesungen, kalender, heute)
for (const zeile of terminLageZeilen({ ...lage, fehlt: lage.fehlt.filter((t) => !ausschlussFuer(t.titel, ausserhalb)) }, heute)) console.log(zeile)
console.log('VERSTÖSSE: 0')
