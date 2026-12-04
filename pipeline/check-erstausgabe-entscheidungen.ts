/**
 * Die drei Entscheidungen, ob etwas als deutsch belegt gilt und ob eine deutsche Erstausgabe vor einem Termin lag
 * (vorher nur mittelbar über Panel und Bestandswächter gefahren, nie mit ihren Grenzen):
 *   `serienbelegOhneFolgenbeleg` (shared/folgen-flagge.ts), `frueherDeutscheErstausgabe` (shared/tv-signale.ts),
 *   `erstausgabeBeimAnbieterVor` (shared/verlag-anbieter.ts).
 * Soll-Werte stehen als eigene Literale hier, nicht aus dem Prüfling. Läuft in `check:logic`.
 * Aufruf: npx tsx pipeline/check-erstausgabe-entscheidungen.ts
 */
import { serienbelegOhneFolgenbeleg } from '../shared/folgen-flagge.ts'
import { frueherDeutscheErstausgabe } from '../shared/tv-signale.ts'
import { erstausgabeBeimAnbieterVor } from '../shared/verlag-anbieter.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  if (ist === soll) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — gefunden: ${JSON.stringify(ist)}, erwartet: ${JSON.stringify(soll)}`)
}

console.log('serienbelegOhneFolgenbeleg')
const keine = (): boolean => false
const nurZwei = (nr: number): boolean => nr === 2
const alle = (): boolean => true
pruefe('belegt, drei Folgen, keine geflaggt: ja', serienbelegOhneFolgenbeleg(true, [1, 2, 3], keine), true)
pruefe('belegt, zwei Folgen, keine geflaggt: ja', serienbelegOhneFolgenbeleg(true, [7, 9], keine), true)
pruefe('belegt, eine Folge in der Mitte geflaggt: nein', serienbelegOhneFolgenbeleg(true, [1, 2, 3], nurZwei), false)
pruefe('belegt, nur die erste Folge geflaggt: nein', serienbelegOhneFolgenbeleg(true, [2, 5], nurZwei), false)
pruefe('belegt, alle geflaggt: nein', serienbelegOhneFolgenbeleg(true, [1, 2], alle), false)
pruefe('belegt, Flagge nur auf einer Folge außerhalb der Liste: ja', serienbelegOhneFolgenbeleg(true, [1, 3], nurZwei), true)
pruefe('nicht belegt, keine geflaggt: nein', serienbelegOhneFolgenbeleg(false, [1, 2, 3], keine), false)
pruefe('nicht belegt, geflaggt: nein', serienbelegOhneFolgenbeleg(false, [1, 2], alle), false)
pruefe('belegt, leere Folgenliste: nein', serienbelegOhneFolgenbeleg(true, [], keine), false)
pruefe('nicht belegt, leere Folgenliste: nein', serienbelegOhneFolgenbeleg(false, [], keine), false)

console.log('frueherDeutscheErstausgabe')
const titel = (e: Record<string, unknown> | undefined): Title => ({ id: 900601, deErstausgabe: e }) as unknown as Title
const sy = titel({ von: '2026-05-10', synchro: true })
pruefe('Synchro-Marke, Erstausgabe einen Tag vor dem Stichtag: ja', frueherDeutscheErstausgabe(sy, '2026-05-11'), true)
pruefe('Synchro-Marke, Erstausgabe genau am Stichtag: nein', frueherDeutscheErstausgabe(sy, '2026-05-10'), false)
pruefe('Synchro-Marke, Erstausgabe einen Tag nach dem Stichtag: nein', frueherDeutscheErstausgabe(sy, '2026-05-09'), false)
pruefe('Abstand 0 entspricht dem Stichtag selbst', frueherDeutscheErstausgabe(sy, '2026-05-11', 0), true)
pruefe('Abstand 1: Erstausgabe liegt genau am Rand, nicht davor: nein', frueherDeutscheErstausgabe(sy, '2026-05-11', 1), false)
pruefe('Abstand 1: Erstausgabe einen Tag weiter vorn: ja', frueherDeutscheErstausgabe(sy, '2026-05-12', 1), true)
pruefe('Abstand 30: Stichtag 30 Tage danach (Rand): nein', frueherDeutscheErstausgabe(sy, '2026-06-09', 30), false)
pruefe('Abstand 30: Stichtag 31 Tage danach (über dem Rand): ja', frueherDeutscheErstausgabe(sy, '2026-06-10', 30), true)
const wiki = titel({ von: '1999-03-04', quelle: 'wikipedia' })
pruefe('Wikipedia-Episodenliste ohne Synchro-Marke zählt: ja', frueherDeutscheErstausgabe(wiki, '2026-01-01'), true)
pruefe('Wikipedia-Episodenliste, Stichtag davor: nein', frueherDeutscheErstausgabe(wiki, '1999-03-03'), false)
const anisearch = titel({ von: '2001-01-01', quelle: 'anisearch' })
pruefe('aniSearch ohne Synchro-Marke (evtl. nur OmU): nein', frueherDeutscheErstausgabe(anisearch, '2026-01-01'), false)
pruefe('aniSearch mit Synchro-Marke false: nein', frueherDeutscheErstausgabe(titel({ von: '2001-01-01', quelle: 'anisearch', synchro: false }), '2026-01-01'), false)
pruefe('aniSearch mit Synchro-Marke true: ja', frueherDeutscheErstausgabe(titel({ von: '2001-01-01', quelle: 'anisearch', synchro: true }), '2026-01-01'), true)
pruefe('Synchro-Marke ohne `von`: nein', frueherDeutscheErstausgabe(titel({ synchro: true }), '2026-01-01'), false)
pruefe('Wikipedia ohne `von`: nein', frueherDeutscheErstausgabe(titel({ quelle: 'wikipedia' }), '2026-01-01'), false)
pruefe('Titel ohne Erstausgabe: nein', frueherDeutscheErstausgabe(titel(undefined), '2026-01-01'), false)

console.log('erstausgabeBeimAnbieterVor')
const nf = { von: '2026-03-10', publisher: 'Netflix, Inc.' }
pruefe('Netflix-Verlag, Anbieter Netflix, Tag einen Tag danach: ja', erstausgabeBeimAnbieterVor(nf, 'netflix', '2026-03-11'), true)
pruefe('Netflix-Verlag, Anbieter Netflix, Tag genau gleich: ja', erstausgabeBeimAnbieterVor(nf, 'netflix', '2026-03-10'), true)
pruefe('Netflix-Verlag, Anbieter Netflix, Tag einen Tag davor: nein', erstausgabeBeimAnbieterVor(nf, 'netflix', '2026-03-09'), false)
pruefe('Netflix-Verlag, aber Anbieter Prime Video: nein', erstausgabeBeimAnbieterVor(nf, 'primevideo', '2026-03-11'), false)
const am = { von: '2025-12-24', publisher: 'Amazon.com, Inc.' }
pruefe('Amazon-Verlag (Tabelle), Anbieter Prime Video, später: ja', erstausgabeBeimAnbieterVor(am, 'primevideo', '2026-01-01'), true)
pruefe('Amazon-Verlag, Anbieter Netflix: nein', erstausgabeBeimAnbieterVor(am, 'netflix', '2026-01-01'), false)
const cr = { von: '2024-04-01', publisher: 'Crunchyroll' }
pruefe('Verlagsname trägt den Anbieternamen (Crunchyroll): ja', erstausgabeBeimAnbieterVor(cr, 'crunchyroll', '2024-04-01'), true)
pruefe('Kazé ist nicht Crunchyroll: nein', erstausgabeBeimAnbieterVor({ von: '2024-04-01', publisher: 'Kazé' }, 'crunchyroll', '2026-01-01'), false)
pruefe('ohne `von`: nein', erstausgabeBeimAnbieterVor({ publisher: 'Netflix, Inc.' }, 'netflix', '2026-03-11'), false)
pruefe('ohne `publisher`: nein', erstausgabeBeimAnbieterVor({ von: '2026-03-10' }, 'netflix', '2026-03-11'), false)
pruefe('ohne Erstausgabe: nein', erstausgabeBeimAnbieterVor(undefined, 'netflix', '2026-03-11'), false)

if (verletzt) {
  console.error(`\n${verletzt} Prüfung(en) verletzt.`)
  process.exit(1)
}
console.log('\nalle Prüfungen bestanden.')
