/**
 * Ergebnisse von `sendeplatz` (Sendetage, Pausen, Rückwärts, Jahreswechsel) und `neuesteErschienen`/`neuAnKarte`
 * als Literale festgehalten, bevor beide für den Start der Kalender-Seite schneller gebaut wurden (N-625, 19.12.2026):
 * die schnellere Bauweise darf nichts ändern. Feste Daten, keine Uhr. Läuft in `check:logic`.
 */
import type { Release } from '../shared/types.ts'
import { sendeplatz } from '../shared/logic.ts'
import { neuAnKarte, neuesteErschienen, type Termin } from '../web/src/lib/gesehen.ts'

let fehler = 0
let faelle = 0
function pruefe(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (ist === soll) return
  fehler++
  console.error(`FEHLER: ${name}: gefunden ${JSON.stringify(ist)}, erwartet ${JSON.stringify(soll)}`)
}

type Plan = Release['schedule']
const plan = (wochentage?: number[]): Plan => ({ firstEpisodeDate: '2026-11-05', ...(wochentage ? { wochentage } : {}) }) as Plan
const MO_FR = plan([1, 2, 3, 4, 5])
const WOCHENENDE = plan([6, 7])
const MITTWOCH = plan([3])
const OHNE = plan()
const UNGUELTIG = plan([0, 8, 5]) // nur die 5 zählt
const PAUSEN = new Set(['2026-11-13', '2026-11-16'])

/** [Name, Plan, Datum, Schritte, Pausen, erwartet] */
const SENDEPLATZ: [string, Plan, string, number, Set<string> | undefined, string][] = [
  ['Freitag auf Montag', MO_FR, '2026-09-04', 1, undefined, '2026-09-07'],
  ['Montag zurück auf Freitag', MO_FR, '2026-09-07', -1, undefined, '2026-09-04'],
  ['zwei Pausentage hintereinander', MO_FR, '2026-11-12', 1, PAUSEN, '2026-11-17'],
  ['drei Schritte mit Pausen', MO_FR, '2026-11-12', 3, PAUSEN, '2026-11-19'],
  ['rückwärts über Pausen', MO_FR, '2026-11-17', -2, PAUSEN, '2026-11-11'],
  ['Jahreswechsel', MO_FR, '2026-12-31', 5, undefined, '2027-01-07'],
  ['Monatswechsel', MO_FR, '2026-02-26', 2, undefined, '2026-03-02'],
  ['Schaltjahr', MO_FR, '2028-02-25', 1, undefined, '2028-02-28'],
  ['null Schritte', MO_FR, '2026-11-12', 0, PAUSEN, '2026-11-12'],
  ['Start am Samstag', MO_FR, '2026-11-14', 1, undefined, '2026-11-16'],
  ['leere Pausenmenge', MO_FR, '2026-11-12', 1, new Set(), '2026-11-13'],
  ['vierzig Schritte', MO_FR, '2026-11-05', 40, undefined, '2026-12-31'],
  ['vierzig zurück mit Pausen', MO_FR, '2026-11-05', -40, PAUSEN, '2026-09-10'],
  ['vor 1970 (negative Tageszahl)', MO_FR, '1969-12-26', 1, undefined, '1969-12-29'],
  ['vor 1970, Wochentag ab Mittwoch', MO_FR, '1969-12-24', 1, undefined, '1969-12-25'],
  ['null Schritte, Datum unverändert', MO_FR, '2026-11-5', 0, PAUSEN, '2026-11-5'],
  ['Wochenende vier Schritte', WOCHENENDE, '2026-11-05', 4, undefined, '2026-11-15'],
  ['Wochenende drei zurück', WOCHENENDE, '2026-11-07', -3, undefined, '2026-10-25'],
  ['Mittwoch mit Pause', MITTWOCH, '2026-11-04', 2, new Set(['2026-11-11']), '2026-11-25'],
  ['Mittwoch zurück mit Pause', MITTWOCH, '2026-11-04', -2, new Set(['2026-10-28']), '2026-10-14'],
  ['ohne Sendetage zwei Wochen', OHNE, '2026-11-05', 2, undefined, '2026-11-19'],
  ['ohne Sendetage zurück', OHNE, '2026-11-05', -1, undefined, '2026-10-29'],
  ['ohne Sendetage, eine Pause', OHNE, '2026-11-05', 2, new Set(['2026-11-12']), '2026-11-26'],
  ['ohne Sendetage, zwei Pausen', OHNE, '2026-11-05', 1, new Set(['2026-11-12', '2026-11-19']), '2026-11-26'],
  ['ohne Sendetage, Jahreswechsel', OHNE, '2026-12-28', 1, undefined, '2027-01-04'],
  ['ungültige Wochentage werden ignoriert', UNGUELTIG, '2026-11-05', 2, undefined, '2026-11-13'],
]
for (const [name, s, datum, schritte, pausen, soll] of SENDEPLATZ) pruefe(`sendeplatz: ${name}`, sendeplatz(s, datum, schritte, pausen), soll)

const HEUTE = '2026-12-09'
const JETZT = '13:00'
const t = (titleId: number, date: string, episode: number, extra: Partial<Termin> = {}): Termin => ({ titleId, date, episode, platform: 'crunchyroll', ...extra })
const TERMINE: Termin[] = [
  t(1, '2026-12-01', 3),
  t(1, '2026-12-08', 4),
  t(1, '2026-12-09', 5, { time: '12:00' }), // erschienen: Uhrzeit vorbei
  t(1, '2026-12-09', 6, { time: '18:00' }), // noch nicht
  t(1, '2026-12-16', 7),
  t(2, '2026-12-09', 2), // ohne Uhrzeit: zählt ab 23:59
  t(2, '2026-12-02', 1, { staffelVersatz: 0 }),
  t(2, '2026-12-03', 9, { platform: 'tv' }), // Fernsehen zählt nicht
  t(3, '2026-11-01', 13, { staffelVersatz: 12 }), // Staffelzählung: Folge 1
  t(3, '2026-11-08', 14, { staffelVersatz: 12, sichtung: {} }), // Sichtung zählt nicht
  t(4, '2026-11-20', 1, { releaseType: 'batch', katalog: 'x', episodeCount: 12 }), // Katalog: bis Folge 12
  t(5, '2026-12-20', 1), // nur Zukunft
]
pruefe('neueste: Uhrzeit heute vorbei, spätere nicht', neuesteErschienen(TERMINE, 1, HEUTE, JETZT), 5)
pruefe('neueste: abends zählt Folge 6', neuesteErschienen(TERMINE, 1, HEUTE, '18:00'), 6)
pruefe('neueste: eine Woche später Folge 7', neuesteErschienen(TERMINE, 1, '2026-12-16', '23:59'), 7)
pruefe('neueste: ohne Uhrzeit erst ab 23:59, Fernsehen nicht', neuesteErschienen(TERMINE, 2, HEUTE, '23:58'), 1)
pruefe('neueste: ab 23:59 zählt sie', neuesteErschienen(TERMINE, 2, HEUTE, '23:59'), 2)
pruefe('neueste: Staffelzählung und Sichtung', neuesteErschienen(TERMINE, 3, HEUTE, JETZT), 1)
pruefe('neueste: Katalog bis Folge 12', neuesteErschienen(TERMINE, 4, HEUTE, JETZT), 12)
pruefe('neueste: nur Zukunft ist 0', neuesteErschienen(TERMINE, 5, HEUTE, JETZT), 0)
pruefe('neueste: unbekannter Titel ist 0', neuesteErschienen(TERMINE, 99, HEUTE, JETZT), 0)
pruefe('neueste: leere Liste ist 0', neuesteErschienen([], 1, HEUTE, JETZT), 0)
// Dieselbe Liste, wechselnder Tag und Uhrzeit: nichts bleibt vom vorigen Aufruf hängen.
pruefe('neueste: Wechsel zurück auf früheren Tag', neuesteErschienen(TERMINE, 1, '2026-12-02', '00:00'), 3)
pruefe('neueste: gleicher Tag, andere Uhrzeit', neuesteErschienen(TERMINE, 1, HEUTE, '11:59'), 4)
pruefe('neueste: zweite Liste unabhängig von der ersten', neuesteErschienen([t(1, '2026-12-01', 20)], 1, HEUTE, JETZT), 20)

const karte = (...e: Termin[]): Termin[] => e
pruefe('Karte: neueste Folge, 2 neu seit gesehen 3', neuAnKarte(TERMINE, 1, 3, karte(TERMINE[2]!), HEUTE, JETZT), 2)
pruefe('Karte: nicht die neueste Folge, keine Marke', neuAnKarte(TERMINE, 1, 3, karte(TERMINE[1]!), HEUTE, JETZT), 0)
pruefe('Karte: ohne Eintrag (bis fehlt) 0', neuAnKarte(TERMINE, 1, undefined, karte(TERMINE[2]!), HEUTE, JETZT), 0)
pruefe('Karte: letzte Folge der Karte zählt', neuAnKarte(TERMINE, 1, 4, karte(TERMINE[1]!, TERMINE[2]!), HEUTE, JETZT), 1)
pruefe('Karte: Staffelzählung, Folge 1 der Staffel', neuAnKarte(TERMINE, 3, 0, karte(TERMINE[8]!), HEUTE, JETZT), 1)
pruefe('Karte: zweiter Titel, bis 1 → 1 neu', neuAnKarte(TERMINE, 2, 1, karte(TERMINE[5]!), HEUTE, '23:59'), 1)
pruefe('Karte: leere Karte 0', neuAnKarte(TERMINE, 2, 1, [], HEUTE, JETZT), 0)

// Der Merker je Liste: wächst dieselbe Liste, zählt der neue Termin sofort mit.
const WACHSEND: Termin[] = [t(1, '2026-12-01', 3), t(2, '2026-12-01', 8)]
pruefe('Merker: erste Frage Titel 1', neuesteErschienen(WACHSEND, 1, HEUTE, JETZT), 3)
WACHSEND.push(t(1, '2026-12-02', 4), t(2, '2026-12-02', 9))
pruefe('Merker: Liste gewachsen, Titel 1', neuesteErschienen(WACHSEND, 1, HEUTE, JETZT), 4)
pruefe('Merker: Liste gewachsen, Titel 2', neuesteErschienen(WACHSEND, 2, HEUTE, JETZT), 9)
// Die Reihenfolge zählt nicht: die größte erschienene Folge gewinnt, auch wenn sie vorn steht.
pruefe('Merker: größte Folge vorn', neuesteErschienen([t(1, '2026-12-01', 9), t(1, '2026-12-02', 4)], 1, HEUTE, JETZT), 9)
pruefe('Karte: ohne gesehen-Eintrag 0 auch bei neuer Folge', neuAnKarte(TERMINE, 1, undefined, karte(TERMINE[2]!), HEUTE, JETZT), 0)
if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log(`check-kalender-start-lasten: ${faelle} Fälle ok`)
