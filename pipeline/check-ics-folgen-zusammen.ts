/**
 * Zusicherung: `fasseFolgenZusammen` (shared/ics-folgen.ts) macht aus lückenlos aufeinanderfolgenden Folgen
 * desselben Tages, Release und derselben Hinweise einen Kalendereintrag (Kennung und Termin der ersten Folge,
 * `bis` = letzte Folge) und fasst nichts anderes zusammen. Feste Soll-Werte, jede Teilbedingung allein entscheidend.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-ics-folgen-zusammen.ts`
 */
import type { ReleaseEvent } from '../shared/types.ts'
import { fasseFolgenZusammen } from '../shared/ics-folgen.ts'

let verletzt = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  const a = JSON.stringify(ist)
  const b = JSON.stringify(soll)
  if (a === b) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — erwartet: ${b}, gefunden: ${a}`)
}

/** Folge `n` von Release `slug` am Tag `date`; `o` überschreibt einzelne Felder (die Kennung bleibt je Folge, Release und Tag eindeutig). */
const folge = (n: number | undefined, o: Partial<ReleaseEvent> = {}, slug = '1-crunchyroll', date = '2026-10-18'): ReleaseEvent =>
  ({ id: `${slug}-${n ?? 'x'}-${date}`, releaseSlug: slug, titleId: 1, date, time: '17:30', releaseType: 'weekly', platform: 'crunchyroll', name: 'Mushoku Tensei', episode: n, ...o }) as ReleaseEvent
/** Ergebnis als „Kennung bis“-Liste: leicht zu lesen, Soll-Werte von Hand geschrieben. */
const kurz = (events: ReleaseEvent[]): string[] => fasseFolgenZusammen(events).map((e) => `${e.ev.id}${e.bis === undefined ? '' : ` bis ${e.bis}`}`)

console.log('\nZusammenfassen:')
pruefe('Folge 13 und 14 am selben Tag: ein Eintrag mit Kennung der ersten, bis 14', kurz([folge(13), folge(14)]), ['1-crunchyroll-13-2026-10-18 bis 14'])
pruefe('drei Folgen: bis 15', kurz([folge(13), folge(14), folge(15)]), ['1-crunchyroll-13-2026-10-18 bis 15'])
pruefe('Einzelfolge: kein `bis`', kurz([folge(13)]), ['1-crunchyroll-13-2026-10-18'])
pruefe('der Eintrag trägt den Termin der ersten Folge (dasselbe Objekt)', fasseFolgenZusammen([folge(1), folge(2)])[0]!.ev.episode, 1)
pruefe('Lücke 13, 15: zwei Einträge', kurz([folge(13), folge(15)]), ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-15-2026-10-18'])
pruefe('dieselbe Folge doppelt: zwei Einträge', kurz([folge(13, { id: 'a' }), folge(13, { id: 'b' })]), ['a', 'b'])
pruefe('Lücke mitten in der Kette: 13, 14, 16, 17', kurz([folge(13), folge(14), folge(16), folge(17)]), ['1-crunchyroll-13-2026-10-18 bis 14', '1-crunchyroll-16-2026-10-18 bis 17'])
pruefe('nach einer Lücke zählt der neue Anfang: 13, 15, 16', kurz([folge(13), folge(15), folge(16)]), ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-15-2026-10-18 bis 16'])

console.log('\nReihenfolge:')
pruefe('Folge 14 vor 13 in der Eingabe: trotzdem ein Eintrag der 13', kurz([folge(14), folge(13)]), ['1-crunchyroll-13-2026-10-18 bis 14'])
{
  const b5 = folge(5, {}, '2-netflix')
  const a1 = folge(1, {}, '1-crunchyroll')
  pruefe('Ausgabe in der Reihenfolge der Eingabe, nicht nach Folgennummer', kurz([b5, a1]), [b5.id, a1.id])
  const a2 = folge(2, {}, '1-crunchyroll')
  pruefe('zwei Releases gemischt: je Release ein Eintrag, Reihenfolge der ersten Termine', kurz([folge(13, {}, 'B'), folge(13, {}, 'A'), folge(14, {}, 'B'), folge(14, {}, 'A'), a2]), ['B-13-2026-10-18 bis 14', 'A-13-2026-10-18 bis 14', a2.id])
  const eingabe = [folge(14), folge(13)]
  const vorher = eingabe.map((e) => e.id).join(',')
  fasseFolgenZusammen(eingabe)
  pruefe('die Eingabe wird nicht umsortiert', eingabe.map((e) => e.id).join(','), vorher)
  pruefe('leere Eingabe: leere Ausgabe', fasseFolgenZusammen([]), [])
}

console.log('\nNie zusammen: nicht zusammenfassbare Termine:')
pruefe('Sichtung (zwei Folgen)', kurz([folge(13, { sichtung: true }), folge(14, { sichtung: true })]), ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-14-2026-10-18'])
pruefe('nur die zweite ist eine Sichtung', kurz([folge(13), folge(14, { sichtung: true })]), ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-14-2026-10-18'])
pruefe('ausgeblieben (verpasst ohne erschienenAm)', kurz([folge(13, { verpasst: {} as ReleaseEvent['verpasst'] }), folge(14, { verpasst: {} as ReleaseEvent['verpasst'] })]), ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-14-2026-10-18'])
pruefe('nur die erste ist ausgeblieben', kurz([folge(13, { verpasst: {} as ReleaseEvent['verpasst'] }), folge(14)]), ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-14-2026-10-18'])
pruefe('nachgeholt (verpasst mit erschienenAm) zählt wieder', kurz([folge(13, { verpasst: { erschienenAm: '2026-10-19' } as ReleaseEvent['verpasst'] }), folge(14, { verpasst: { erschienenAm: '2026-10-19' } as ReleaseEvent['verpasst'] })]), ['1-crunchyroll-13-2026-10-18 bis 14'])
pruefe('Release-Art „batch“', kurz([folge(1, { releaseType: 'batch' }), folge(2, { releaseType: 'batch' })]), ['1-crunchyroll-1-2026-10-18', '1-crunchyroll-2-2026-10-18'])
pruefe('Release-Art „movie“', kurz([folge(1, { releaseType: 'movie' }), folge(2, { releaseType: 'movie' })]), ['1-crunchyroll-1-2026-10-18', '1-crunchyroll-2-2026-10-18'])
pruefe('ohne Folgennummer', kurz([folge(undefined, { id: 'p' }), folge(undefined, { id: 'q' })]), ['p', 'q'])
pruefe('Folge 0 und 1: die 0 ist keine Folge im Sinn der Regel', kurz([folge(0), folge(1)]), ['1-crunchyroll-0-2026-10-18', '1-crunchyroll-1-2026-10-18'])
pruefe('die zweite Folge ist eine Sichtung, die dritte nicht: 13 | 14 | 15 getrennt von der Sichtung', kurz([folge(13), folge(14, { sichtung: true }), folge(15)]), ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-14-2026-10-18', '1-crunchyroll-15-2026-10-18'])

console.log('\nNie zusammen: jedes Merkmal allein trennt zwei sonst gleiche Folgen:')
const getrennt = ['1-crunchyroll-13-2026-10-18', '1-crunchyroll-14-2026-10-18']
pruefe('anderer Release', kurz([folge(13), folge(14, {}, '9-netflix')]).length, 2)
pruefe('anderer Tag', kurz([folge(13), folge(14, {}, '1-crunchyroll', '2026-10-25')]).length, 2)
pruefe('andere Uhrzeit', kurz([folge(13), folge(14, { time: '18:00' })]), getrennt)
pruefe('eine Folge ohne Uhrzeit', kurz([folge(13), folge(14, { time: undefined })]), getrennt)
pruefe('beide ohne Uhrzeit: zusammen', kurz([folge(13, { time: undefined }), folge(14, { time: undefined })]), ['1-crunchyroll-13-2026-10-18 bis 14'])
pruefe('andere Sprache', kurz([folge(13), folge(14, { sprache: 'offen' })]), getrennt)
pruefe('Zweitanbieter nur bei einer', kurz([folge(13), folge(14, { zweitanbieter: { erster: 'adn', seit: '2026-09-19' } })]), getrennt)
pruefe('anderer erster Anbieter', kurz([folge(13, { zweitanbieter: { erster: 'adn', seit: '2026-09-19' } }), folge(14, { zweitanbieter: { erster: 'crunchyroll', seit: '2026-09-19' } })]), getrennt)
pruefe('anderes Erstdatum', kurz([folge(13, { zweitanbieter: { erster: 'adn', seit: '2026-09-19' } }), folge(14, { zweitanbieter: { erster: 'adn', seit: '2026-09-26' } })]), getrennt)
pruefe('gleicher Zweitanbieter: zusammen', kurz([folge(13, { zweitanbieter: { erster: 'adn', seit: '2026-09-19' } }), folge(14, { zweitanbieter: { erster: 'adn', seit: '2026-09-19' } })]), ['1-crunchyroll-13-2026-10-18 bis 14'])
pruefe('Premiere nur bei einer', kurz([folge(13, { premiere: true }), folge(14)]), getrennt)
pruefe('beide Premiere: zusammen', kurz([folge(13, { premiere: true }), folge(14, { premiere: true })]), ['1-crunchyroll-13-2026-10-18 bis 14'])
pruefe('Datum nur bei einer geschätzt', kurz([folge(13, { estimated: true }), folge(14)]), getrennt)
pruefe('beide geschätzt: zusammen', kurz([folge(13, { estimated: true }), folge(14, { estimated: true })]), ['1-crunchyroll-13-2026-10-18 bis 14'])
pruefe('Uhrzeit nur bei einer geschätzt', kurz([folge(13, { timeEstimated: true }), folge(14)]), getrennt)
pruefe('beide Uhrzeit geschätzt: zusammen', kurz([folge(13, { timeEstimated: true }), folge(14, { timeEstimated: true })]), ['1-crunchyroll-13-2026-10-18 bis 14'])

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
