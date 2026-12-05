/**
 * Zusicherungen zu `lib/lighthouse-laeufe.ts` (Q7f): Aus dem Protokoll eines Lighthouse-Jobs (PR-Kette, Nachlauf, Live) wird eine Zeile der
 * Läufe-Tabelle; die Tabelle liest `leseLaeufe()` des TBT-Drift-Wächters, und dessen Urteil (Drift, stabil, zu wenige Läufe) trägt die Kette
 * vom Protokoll bis zum Befund. Die Protokollzeilen sind echte Auszüge (Nachlauf 47436995804, Job „Nachlauf – Budgets“, 04.12.2026), die Werte
 * der zweiten Fixture nur geändert. Der Abruf selbst (`tools/lighthouse-laeufe-sammeln.ts`, `gh api`) ist Netz und hier nicht geprüft. Läuft in `check:logic`, kein Netz, keine Dateien.
 */
import { bandVon, leseLaeufe, pruefeDrift } from './lib/tbt-drift.ts'
import { leseLog, zuTsv, type LogLauf } from './lib/lighthouse-laeufe.ts'

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) {
    fehler++
    console.error(`FEHLER ${text}:\n  ist  ${JSON.stringify(ist)}\n  soll ${JSON.stringify(soll)}`)
  }
}

const KOPF = '| Seite | lcp | cls | tbt | bytes | performance | accessibility | best-practices | seo | benchmark |'
const zeile = (t: string, text: string) => `2026-12-04T${t}Z ${text}`
const protokoll = (uhr: string, profil: string, seiten: string[], kopf = KOPF, nach: string[] = []) =>
  [
    '﻿2026-12-04T22:20:56.5387120Z Current runner version: 2.338.2',
    zeile('22:26:16.4451548', `### Lighthouse mobil (${profil}, Median aus 3 Läufen, lighthouse@13.6.0)`),
    zeile('22:26:16.4453235', ''),
    zeile('22:26:16.4454263', kopf),
    zeile('22:26:16.4455381', '|---|---|---|---|---|---|---|---|---|---|'),
    ...seiten.map((s) => zeile('22:26:16.4456862', s)),
    zeile('22:26:16.4461559', ''),
    zeile('22:26:16.4461979', '✓ alle Grenzen gehalten'),
    ...nach.map((n) => zeile('22:26:17.0000000', n)),
  ]
    .join('\n')
    .replace(/22:26:16\.4451548/, uhr)

const KALENDER = '| Kalender | 934 (≤ 2500) | 0.001 (≤ 0.1) | 209 (≤ 260) | 406 KB (≤ 781 KB) | 97 (≥ 92) | 100 (≥ 96) | 100 (≥ 96) | 100 (≥ 100) | 2421 |'
const DATENBANK = '| Datenbank | 13035 (≤ 16500) | 0.055 (≤ 0.1) | 1187 (≤ 1420) | 2897 KB (≤ 3271 KB) | 51 (≥ 48) | 100 (≥ 100) | 100 (≥ 96) | 100 (≥ 100) | 2459 |'
const TITEL = '| Titel | 15529 (≤ 19500) | 0.056 (≤ 0.1) | 1449 (≤ 1720) | 3280 KB (≤ 3711 KB) | 48 (≥ 45) | 100 (≥ 100) | 100 (≥ 96) | 100 (≥ 100) | 2400 |'
const DATENBANK_B = '| Datenbank | 9000 (≤ 16500) | 0.05 (≤ 0.1) | 300 (≤ 1420) | 2897 KB (≤ 3271 KB) | 70 (≥ 48) | 100 (≥ 100) | 100 (≥ 96) | 100 (≥ 100) | 3601 |'
const KALENDER_B = '| Kalender | 900 (≤ 2500) | 0 (≤ 0.1) | 40 (≤ 260) | 406 KB (≤ 781 KB) | 99 (≥ 92) | 100 (≥ 96) | 100 (≥ 96) | 100 (≥ 100) | 3500 |'

// Lauf 1: Nachlauf, drei Seiten, benchmark in ungeordneter Reihenfolge (2421, 2459, 2400): der Median ist 2421, nicht der Mittelwert und nicht der erste Wert.
pruefe('Nachlauf-Protokoll', leseLog(protokoll('22:26:16.4451548', 'pr', [KALENDER, DATENBANK, TITEL]), '47436995804', 'Nachlauf'), {
  lauf: '47436995804',
  zeit: '2026-12-04 22:26',
  art: 'Nachlauf',
  benchmark: 2421,
  seiten: { Kalender: { tbt: 209, perf: 97 }, Datenbank: { tbt: 1187, perf: 51 }, Titel: { tbt: 1449, perf: 48 } },
})
// Lauf 2: Live-Profil, schneller Runner, zwei Seiten, gerade Zahl: Mittel 3550,5 gerundet (3551).
pruefe('Live-Protokoll', leseLog(protokoll('06:10:00.0000000', 'live', [KALENDER_B, DATENBANK_B]), '1', 'Live'), {
  lauf: '1',
  zeit: '2026-12-04 06:10',
  art: 'Live',
  benchmark: 3551,
  seiten: { Kalender: { tbt: 40, perf: 99 }, Datenbank: { tbt: 300, perf: 70 } },
})

// Ohne vollständige Tabelle kein Lauf: Protokoll ohne Überschrift (zwei Formen), Tabelle ohne Datenzeilen, Messwert fehlt.
pruefe('ohne Überschrift', leseLog('2026-12-04T22:20:56.5387120Z Current runner version: 2.338.2\n', '2', 'Nachlauf'), null)
pruefe('leeres Protokoll', leseLog('', '3', 'Nachlauf'), null)
pruefe('Überschrift ohne Tabelle', leseLog(protokoll('22:26:16.4451548', 'pr', []), '4', 'Nachlauf'), null)
pruefe('Messwert fehlt', leseLog(protokoll('22:26:16.4451548', 'pr', [KALENDER, DATENBANK.replace('1187 (≤ 1420)', '–')]), '5', 'Nachlauf'), null)
pruefe('benchmark fehlt', leseLog(protokoll('22:26:16.4451548', 'pr', [KALENDER.replace('| 2421 |', '| 0 |')]), '6', 'Nachlauf'), null)
pruefe('0 ms TBT ist ein Messwert', leseLog(protokoll('22:26:16.4451548', 'pr', [KALENDER.replace('209 (≤ 260)', '0 (≤ 260)')]), '7', 'Nachlauf')?.seiten, { Kalender: { tbt: 0, perf: 97 } })
const NACHZUEGLER = '| Nachzügler | 1 (≤ 1) | 0 (≤ 1) | 1 (≤ 1) | 1 KB (≤ 1 KB) | 1 (≥ 1) | 1 (≥ 1) | 1 (≥ 1) | 1 (≥ 1) | 5000 |'
pruefe('Zeile nach der Tabelle zählt nicht', Object.keys(leseLog(protokoll('22:26:16.4451548', 'pr', [KALENDER], KOPF, [NACHZUEGLER]), '8', 'Nachlauf')?.seiten ?? {}), ['Kalender'])
for (const spalte of ['tbt', 'performance', 'benchmark']) {
  pruefe(`Spalte ${spalte} fehlt`, leseLog(protokoll('22:26:16.4451548', 'pr', [KALENDER], KOPF.replace(spalte, 'x')), '9', 'Nachlauf'), null)
}

// Tabelle: sortiert nach Zeit, Seiten in Reihenfolge des ersten Auftretens, fehlende Seite „–“.
const eins = leseLog(protokoll('22:26:16.4451548', 'pr', [KALENDER, DATENBANK, TITEL]), '47436995804', 'Nachlauf') as LogLauf
const zwei = leseLog(protokoll('06:10:00.0000000', 'live', [KALENDER_B, DATENBANK_B]), '1', 'Live') as LogLauf
pruefe(
  'zuTsv',
  zuTsv([eins, zwei]),
  [
    'Lauf\tZeit (UTC)\tArt\tbenchmark\tKalender TBT/Perf\tDatenbank TBT/Perf\tTitel TBT/Perf',
    '1\t2026-12-04 06:10\tLive\t3551\t40/99\t300/70\t–',
    '47436995804\t2026-12-04 22:26\tNachlauf\t2421\t209/97\t1187/51\t1449/48',
    '',
  ].join('\n'),
)
pruefe('zuTsv leer', zuTsv([]), 'Lauf\tZeit (UTC)\tArt\tbenchmark\n')
pruefe('gleiche Zeit: nach Lauf-Nummer', zuTsv([{ ...eins, lauf: '2' }, { ...eins, lauf: '1' }]).split('\n').map((z) => z.split('\t')[0]), ['Lauf', '1', '2', ''])

// Kette bis zum Urteil: 2 × n Läufe auf dem langsamen Band (benchmark 2459), erste Woche Datenbank 1000, zweite `neu`.
const JETZT = Date.parse('2026-12-04T12:00:00Z')
const TAG = 86_400_000
function tsvMit(neu: number, n: number): string {
  const laeufe: LogLauf[] = Array.from({ length: 2 * n }, (_, i) => {
    const zweite = i >= n
    const tage = zweite ? 6.5 - ((i - n) * 6) / n : 13.5 - (i * 6) / n
    const d = new Date(JETZT - tage * TAG).toISOString()
    return { lauf: String(1000 + i), zeit: `${d.slice(0, 10)} ${d.slice(11, 16)}`, art: 'Nachlauf', benchmark: 2459, seiten: { Datenbank: { tbt: zweite ? neu : 1000, perf: 50 } } }
  })
  return zuTsv(laeufe)
}
const urteil = (tsv: string) => pruefeDrift(leseLaeufe(tsv), JETZT).map((b) => `${b.seite}/${b.band}/${b.stufe}`)
pruefe('Band der Tabelle', bandVon(leseLaeufe(tsvMit(1000, 20))[0].benchmark), 'langsam')
pruefe('Kette: driftend (+20 %) ist Fehler', urteil(tsvMit(1200, 24)), ['Datenbank/langsam/fehler'])
pruefe('Kette: driftend (+10 %) ist Warnung', urteil(tsvMit(1100, 24)), ['Datenbank/langsam/warnung'])
pruefe('Kette: stabil ist ok', urteil(tsvMit(1030, 24)), ['Datenbank/langsam/ok'])
pruefe('Kette: stabil (gleich) ist ok', urteil(tsvMit(1000, 30)), ['Datenbank/langsam/ok'])
pruefe('Kette: zu wenige Läufe sind ein eigener Befund', urteil(tsvMit(1200, 19)), ['Datenbank/langsam/zu-wenig'])
pruefe('Kette: nur 5 Läufe sind ein eigener Befund', urteil(tsvMit(1500, 5)), ['Datenbank/langsam/zu-wenig'])

if (fehler) process.exit(1)
console.log('check-lighthouse-laeufe: ok')
