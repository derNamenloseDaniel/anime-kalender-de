/**
 * Test für tools/leistung-messen-urteil.mjs (Gelingen-Prädikat der Wiederholung in tools/leistung-messen.test.mjs, Lehre N-251).
 * Kulisse: gelesene Läufe in der Form, die leistung-messen.test.mjs aus den Zeilen von tools/leistung-messen.mjs bildet
 * („Desktop: erster Termin nach … ms, LCP … ms, DCL … ms, lange Tasks N (Summe S ms, max M ms)“), Treffer desselben Zeilenmusters.
 * Soll: [Lauf ohne lange Tasks, guter Lauf] → gelungen im 2. Versuch; [ohne, ohne, ohne] → nicht gelungen (3 Versuche, letzter im Ergebnis);
 * [Verhältnis falsch, guter Lauf] → wiederholt; je Teilbedingung (Anzahl ≥ 1, größter ≥ 25 ms, Summe ≥ größter) ein Fall, in dem nur sie entscheidet.
 */
import assert from 'node:assert/strict'
import { ersterGelungener } from './zeit-wiederholung.mjs'
import { readFileSync } from 'node:fs'
import { laufGelungen, langeTasksOk, verhaeltnisOk, messeLeistung, versucheText, PAUSE_MS, langsameNamen, nurDieseLangsam, MIN_TASK_MS } from './leistung-messen-urteil.mjs'

const muster = /^(Desktop|Handy 4x CPU): erster Termin nach (\d+) ms, LCP (\d+) ms, DCL (\d+) ms, lange Tasks (\d+) \(Summe (\d+) ms, max (\d+) ms\)$/
const zeile = (name, anzahl, summe, max) => muster.exec(`${name}: erster Termin nach 320 ms, LCP 120 ms, DCL 40 ms, lange Tasks ${anzahl} (Summe ${summe} ms, max ${max} ms)`)
/** Gelesener Lauf: desktop = [Anzahl, Summe, max], handy ebenso. */
const lauf = (d, h, code = 0) => ({ r: { code }, desktop: zeile('Desktop', ...d), handy: zeile('Handy 4x CPU', ...h) })
const GUT = lauf([1, 60, 60], [1, 240, 240])
const OHNE = lauf([0, 0, 0], [0, 0, 0])
/** Messung aus fester Folge; zählt die Aufrufe. */
const folge = (werte) => {
  const f = { aufrufe: 0, messe: (nr) => (f.aufrufe++, werte[nr] ?? werte[werte.length - 1]) }
  return f
}

assert.equal(MIN_TASK_MS, 25)
assert.ok(zeile('Desktop', 1, 60, 60) && zeile('Handy 4x CPU', 0, 0, 0), 'Kulisse passt zum Zeilenmuster')

// Normalfall: erster Lauf gut, keine Wiederholung.
let f = folge([GUT])
let r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 1])

// Ein Lauf ohne Trace-Ereignisse (0 Tasks, Verhältnis 0 > 0 falsch) wird wiederholt; der gute zweite gilt.
f = folge([OHNE, GUT])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe, r.alle.length], [true, true, 2, 2])

// Verhältnis passt, aber Desktop ohne Tasks (Handy 240 > 2 × 0): nur die Task-Bedingung entscheidet -> wiederholt.
const NUR_DESKTOP_LEER = lauf([0, 0, 0], [1, 240, 240])
assert.equal(verhaeltnisOk(NUR_DESKTOP_LEER), true)
f = folge([NUR_DESKTOP_LEER, GUT])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 2])

// In allen Versuchen ohne Tasks (echte Panne): rot, drei Versuche, letzter im Ergebnis.
f = folge([OHNE, OHNE, OHNE])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, f.aufrufe, r.alle.length], [false, 3, 3])
assert.equal(r.ergebnis, r.alle[2])

// Verhältnis falsch bei guten Tasks (Handy nur 1,5-fach) -> wiederholt; guter zweiter Lauf gilt.
const LANGSAM_VERHAELTNIS = lauf([1, 60, 60], [1, 90, 90])
assert.equal(langeTasksOk(LANGSAM_VERHAELTNIS.desktop) && langeTasksOk(LANGSAM_VERHAELTNIS.handy), true)
f = folge([LANGSAM_VERHAELTNIS, GUT])
r = ersterGelungener(f.messe, laufGelungen)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 2])
// … und in allen Versuchen falsch bleibt es rot.
assert.equal(ersterGelungener(folge([LANGSAM_VERHAELTNIS]).messe, laufGelungen).gelungen, false)

// Verhältnis: genau doppelt reicht nicht (Summe 120 gegen 60), eins mehr genügt.
assert.equal(verhaeltnisOk(lauf([1, 60, 60], [1, 120, 120])), false)
assert.equal(verhaeltnisOk(lauf([1, 60, 60], [1, 121, 121])), true)
// Exit-Code ≠ 0 oder fehlende Zeile: kein Gelingen.
assert.equal(laufGelungen(lauf([1, 60, 60], [1, 240, 240], 1)), false)
assert.equal(laufGelungen({ r: { code: 0 }, desktop: null, handy: zeile('Handy 4x CPU', 1, 240, 240) }), false)
assert.equal(laufGelungen({ r: { code: 0 }, desktop: zeile('Desktop', 1, 60, 60), handy: null }), false)

// Teilbedingungen der Tasks, je eine allein entscheidend (Verhältnis jeweils erfüllt).
assert.equal(langeTasksOk(zeile('Desktop', 1, 25, 25)), true, 'genau 25 ms zählt')
assert.equal(langeTasksOk(zeile('Desktop', 1, 24, 24)), false, '24 ms zu kurz (nur Grenze ≥ 25 entscheidet)')
assert.equal(langeTasksOk(zeile('Desktop', 0, 60, 60)), false, 'Anzahl 0 (nur Anzahl ≥ 1 entscheidet)')
assert.equal(langeTasksOk(zeile('Desktop', 2, 59, 60)), false, 'Summe unter dem größten (nur summe ≥ max entscheidet)')
assert.equal(langeTasksOk(zeile('Desktop', 2, 60, 60)), true)
assert.equal(langeTasksOk(null), false)
// Nur die Handy-Zeile fehlerhaft (Desktop gut, Verhältnis 61 > 60 erfüllt): größter Handy-Task 24 ms -> nicht gelungen.
assert.equal(verhaeltnisOk(lauf([1, 30, 30], [2, 61, 24])), true)
assert.equal(laufGelungen(lauf([1, 30, 30], [2, 61, 24])), false)
assert.equal(laufGelungen(lauf([1, 60, 60], [1, 240, 240])), true)

// --- messeLeistung: die Verdrahtung des Prädikats (Prüfer-Befund B1, N-271) mit Attrappe statt echtem Lauf ---
// Ein Lauf ohne Tasks wird wiederholt; ohne das Prädikat (oder mit verhaeltnisOk allein) bliebe der erste Lauf stehen.
f = folge([OHNE, GUT])
r = messeLeistung(f.messe)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 2])
// Verhältnis passt, Desktop ohne Tasks: nur laufGelungen (nicht verhaeltnisOk) wiederholt.
f = folge([NUR_DESKTOP_LEER, GUT])
r = messeLeistung(f.messe)
assert.deepEqual([r.gelungen, r.ergebnis === GUT, f.aufrufe], [true, true, 2])
// Immer ohne Tasks (kein Beobachter, keine Arbeit): drei Versuche, nicht gelungen und rot.
f = folge([OHNE])
r = messeLeistung(f.messe, 0)
assert.deepEqual([r.gelungen, f.aufrufe], [false, 3])
// Desktop 0 Tasks, Handy ok, in allen Versuchen: ebenso rot.
assert.equal(messeLeistung(folge([NUR_DESKTOP_LEER]).messe, 0).gelungen, false)
// Verhältnis unter 2 bei vorhandenen Tasks bleibt rot.
assert.equal(messeLeistung(folge([LANGSAM_VERHAELTNIS]).messe, 0).gelungen, false)
// Drossel am Desktop statt am Handy (25.12.2026): langer Desktop, kurzes Handy, in jedem Versuch. Früher „nicht messbar“ und damit grün.
for (const vertauscht of [lauf([1, 560, 560], [1, 140, 140]), lauf([1, 323, 323], [1, 64, 64])]) {
  f = folge([vertauscht])
  r = messeLeistung(f.messe, 0)
  assert.deepEqual([r.gelungen, f.aufrufe, 'nichtMessbar' in r], [false, 3, false])
}
// Ein langsamer Rechner allein kippt nichts: nur das Verhältnis zählt, keine Zeitgrenze am Desktop.
assert.equal(messeLeistung(folge([lauf([1, 900, 900], [1, 3600, 3600])]).messe, 0).gelungen, true)
assert.equal(messeLeistung(folge([lauf([1, 323, 323], [1, 1200, 1200])]).messe, 0).gelungen, true)
// Wirkungslose Drossel (Handy ≈ Desktop ≈ 140 ms): rot.
assert.equal(messeLeistung(folge([lauf([1, 140, 140], [1, 145, 145])]).messe, 0).gelungen, false)
// Alle Versuche fürs Log: je Versuch eine Zeile mit Nummer, Exit-Code und beiden Messzeilen.
assert.equal(
  versucheText([{ r: { code: 0, aus: 'Desktop: a\n  Antworten: b\nHandy: c\n' } }, { r: { code: 1, aus: 'Fehler' } }]),
  'Versuch 1/2: Exit 0 · Desktop: a ¦   Antworten: b ¦ Handy: c\nVersuch 2/2: Exit 1 · Fehler',
)
// Die Pause liegt zwischen den Versuchen (zwei Pausen bei drei Versuchen), Standard PAUSE_MS.
const pausen = []
messeLeistung(folge([OHNE]).messe, undefined, (ms) => pausen.push(ms))
assert.deepEqual(pausen, [PAUSE_MS, PAUSE_MS])
// Guter erster Lauf: keine Wiederholung.
f = folge([GUT])
assert.equal(messeLeistung(f.messe).gelungen && f.aufrufe, 1)

// --- langsameNamen / nurDieseLangsam (Prüfer-Befund B2): Tabelle Name → { langsam } wie in ladezeiten-messen.test.mjs ---
const T = (...flags) => Object.fromEntries(['A', 'Kalender sichtbar', 'C'].map((n, i) => [n, { langsam: Boolean(flags[i]) }]))
assert.deepEqual(langsameNamen(T(0, 0, 0)), [])
assert.deepEqual(langsameNamen(T(0, 1, 0)), ['Kalender sichtbar'])
assert.deepEqual(langsameNamen(T(1, 1, 0)), ['A', 'Kalender sichtbar'])
const NAME = 'Kalender sichtbar'
// Genau diese Zeile langsam und passender Exit-Code: gelungen.
assert.equal(nurDieseLangsam({ code: 1 }, T(0, 1, 0), 1, NAME), true)
assert.equal(nurDieseLangsam({ code: 0 }, T(0, 1, 0), 0, NAME), true)
// Nur der Exit-Code entscheidet (Tabelle gut): falscher Code -> nicht gelungen (Mutant „code === weg“).
assert.equal(nurDieseLangsam({ code: 0 }, T(0, 1, 0), 1, NAME), false)
assert.equal(nurDieseLangsam({ code: 1 }, T(0, 1, 0), 0, NAME), false)
// Nur der Name entscheidet (Code passt): eine andere Zeile allein langsam, keine, oder zwei -> nicht gelungen (Mutant „Namensvergleich weg“).
assert.equal(nurDieseLangsam({ code: 1 }, T(1, 0, 0), 1, NAME), false)
assert.equal(nurDieseLangsam({ code: 1 }, T(0, 0, 0), 1, NAME), false)
assert.equal(nurDieseLangsam({ code: 1 }, T(1, 1, 0), 1, NAME), false)

// --- Quelltext-Wächter: die echten Aufrufer nutzen die Funktionen (Mutant „Aufruf ohne Prädikat“ / „Prädikat ersetzt“) ---
const ohneKommentare = (q) => q.split('\n').filter((z) => !z.trim().startsWith('//')).join('\n')
/** leistung-messen.test.mjs: Import von messeLeistung aus der Urteilsdatei, Aufruf mit der Messung, kein direktes ersterGelungener/Prädikat. */
function leistungVerdrahtet(q) {
  q = ohneKommentare(q)
  return /import \{ messeLeistung, versucheText \} from '\.\/leistung-messen-urteil\.mjs'/.test(q) && /= messeLeistung\(\(\) => lesen\(/.test(q) && !q.includes('ersterGelungener')
    && /if \(!gemessen\.gelungen\) console\.log\(versucheText\(gemessen\.alle\)\)/.test(q)
}
/** leistung-messen.test.mjs: die zwei Zusicherungen zu langen Tasks und Verhältnis gelten ohne Ausnahme (Prüfer-Befund 1, PR 6923). */
function ohneLockerung(q) {
  q = ohneKommentare(q)
  return /assert\.ok\(anzahl >= 1 && max >= 25 && summe >= max, /.test(q) && /assert\.ok\(gemessen\.gelungen, /.test(q) && !q.includes('::warning::')
}
/** ladezeiten-messen.test.mjs: beide Wiederholungen mit nurDieseLangsam (Code 1 und 0), die Zusicherungen über langsameNamen. */
function ladezeitenVerdrahtet(q) {
  q = ohneKommentare(q)
  return /ersterGelungener\(\(\) => lauf\(\), nurSichtbar\)/.test(q) && /nurSichtbar = \(l\) => nurDieseLangsam\(l, tabelle\(l\.stdout\), 1, 'Kalender sichtbar'\)/.test(q)
    && /ersterGelungener\(\(\) => lauf\(\['--nur-messen', '--ausgabe', ausgabe\]\), nurGelungen\)/.test(q) && /nurGelungen = \(l\) => nurDieseLangsam\(l, tabelle\(l\.stdout\), 0, 'Kalender sichtbar'\)/.test(q)
    && /langsameNamen\(lz\)/.test(q) && /langsameNamen\(tabelle\(nur\.stdout\)\)/.test(q)
}
const lies = (n) => readFileSync(new URL(`./${n}`, import.meta.url), 'utf8')
const LEISTUNG = lies('leistung-messen.test.mjs')
const LADEZEITEN = lies('ladezeiten-messen.test.mjs')
assert.equal(leistungVerdrahtet(LEISTUNG), true, 'leistung-messen.test.mjs ruft messeLeistung')
assert.equal(ladezeitenVerdrahtet(LADEZEITEN), true, 'ladezeiten-messen.test.mjs nutzt nurDieseLangsam/langsameNamen')
// Negativfälle: der Wächter wird rot, wenn die Verdrahtung fehlt.
assert.equal(ohneLockerung(LEISTUNG), true, 'leistung-messen.test.mjs lockert nichts')
assert.equal(ohneLockerung(LEISTUNG.replace('assert.ok(anzahl', 'assert.ok(true || anzahl')), false, 'Tasks-Zusicherung gelockert')
assert.equal(ohneLockerung(LEISTUNG.replace('assert.ok(gemessen.gelungen,', 'assert.ok(gemessen.gelungen || true,')), false, 'Verhältnis gelockert')
assert.equal(leistungVerdrahtet(LEISTUNG.replace('messeLeistung(() => lesen(', 'ersterGelungener(() => lesen(')), false, 'Aufruf ohne messeLeistung')
assert.equal(leistungVerdrahtet(LEISTUNG.replace("import { messeLeistung, versucheText } from", "import { laufGelungen } from")), false, 'Import fehlt')
assert.equal(leistungVerdrahtet(LEISTUNG.replace('console.log(versucheText(gemessen.alle))', 'console.log()')), false, 'Versuche nicht im Log')
assert.equal(ladezeitenVerdrahtet(LADEZEITEN.replace('nurDieseLangsam(l, tabelle(l.stdout), 1,', 'nurDieseLangsam(l, tabelle(l.stdout), 0,')), false, 'Code 1 -> 0')
assert.equal(ladezeitenVerdrahtet(LADEZEITEN.replace('ersterGelungener(() => lauf(), nurSichtbar)', 'ersterGelungener(() => lauf(), () => true)')), false, 'Aufruf ohne Prädikat')
assert.equal(ladezeitenVerdrahtet(LADEZEITEN.replace('nurGelungen = (l) => nurDieseLangsam(l, tabelle(l.stdout), 0,', 'nurGelungen = (l) => nurDieseLangsam(l, tabelle(l.stdout), 1,')), false, 'Code 0 -> 1')
console.log('leistung-messen-urteil.test: ok')
