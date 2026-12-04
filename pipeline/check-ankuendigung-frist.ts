/**
 * Zusicherung: `ankuendigungFrisch(omuAb, heute)` (Bau: `pipeline/bau/ohne-beleg.ts`, `pipeline/lib/news-obergrenze.ts`) hält eine Synchro-Ankündigung
 * bis 60 Tage nach dem Start für gültig (Start selbst und Tage davor eingeschlossen), den Tag danach nicht mehr. Nennt die Quelle nur den Monat
 * (`JJJJ-MM`), zählt dessen erster Tag. `omuDatumText` zeigt einen Tag als `TT.MM.JJJJ`, einen Monat als Monatsname mit Jahr.
 * Soll-Werte stehen als eigene Literale da, nicht aus dem Prüfling. Aufruf: `npm run check:logic`.
 */
import { ankuendigungFrisch, omuDatumText } from '../shared/ankuendigung.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Ein Fall: Start, Tag der Frage, erwartetes Urteil. */
const frisch = (name: string, omuAb: string, heute: string, soll: boolean): void =>
  pruefe(`${name}: ${omuAb} an ${heute} → ${soll}`, ankuendigungFrisch(omuAb, heute) === soll, ankuendigungFrisch(omuAb, heute))

console.log('\nankuendigungFrisch, genauer Tag:')
frisch('Starttag', '2026-10-07', '2026-10-07', true)
frisch('Tag vor dem Fristende (59 Tage)', '2026-10-07', '2026-12-05', true)
frisch('Fristende genau (60 Tage)', '2026-10-07', '2026-12-06', true)
frisch('Tag nach dem Fristende (61 Tage)', '2026-10-07', '2026-12-07', false)
frisch('Start liegt noch in der Zukunft', '2026-10-07', '2026-09-01', true)
frisch('Start morgen', '2026-10-07', '2026-10-06', true)
frisch('Zweiter Start, Fristende genau', '2026-03-15', '2026-05-14', true)
frisch('Zweiter Start, Tag danach', '2026-03-15', '2026-05-15', false)

console.log('\nankuendigungFrisch, Jahreswechsel und Schaltjahr:')
frisch('Jahreswechsel, Fristende (60 Tage)', '2026-12-15', '2027-02-13', true)
frisch('Jahreswechsel, Tag danach', '2026-12-15', '2027-02-14', false)
frisch('Schaltjahr 2028, Fristende am 29.02.', '2027-12-31', '2028-02-29', true)
frisch('Schaltjahr 2028, Tag danach (01.03.)', '2027-12-31', '2028-03-01', false)
frisch('Kein Schaltjahr 2027, Fristende am 01.03.', '2026-12-31', '2027-03-01', true)
frisch('Kein Schaltjahr 2027, Tag danach (02.03.)', '2026-12-31', '2027-03-02', false)
frisch('Schalttag selbst als Start, Fristende', '2028-02-29', '2028-04-29', true)
frisch('Schalttag selbst als Start, Tag danach', '2028-02-29', '2028-04-30', false)

console.log('\nankuendigungFrisch, nur Monat genannt (erster Tag zählt):')
frisch('Monat, letzter Tag der Frist (30.11.)', '2026-10', '2026-11-30', true)
frisch('Monat, Tag danach (01.12.)', '2026-10', '2026-12-01', false)
frisch('Monat, Anfang des Monats', '2026-10', '2026-10-01', true)
frisch('Monat, Mitte des Monats', '2026-10', '2026-10-20', true)
frisch('Monat in der Zukunft', '2026-10', '2026-08-15', true)
frisch('Februar im Schaltjahr, Fristende (01.04.)', '2028-02', '2028-04-01', true)
frisch('Februar im Schaltjahr, Tag danach (02.04.)', '2028-02', '2028-04-02', false)
frisch('Februar ohne Schaltjahr, Fristende (02.04.)', '2027-02', '2027-04-02', true)
frisch('Februar ohne Schaltjahr, Tag danach (03.04.)', '2027-02', '2027-04-03', false)
frisch('Dezember, Jahreswechsel, Fristende (30.01.)', '2026-12', '2027-01-30', true)
frisch('Dezember, Jahreswechsel, Tag danach (31.01.)', '2026-12', '2027-01-31', false)

console.log('\nomuDatumText:')
const text = (omuAb: string, soll: string): void => pruefe(`${omuAb} → „${soll}“`, omuDatumText(omuAb) === soll, omuDatumText(omuAb))
text('2026-10-07', '07.10.2026')
text('2027-01-31', '31.01.2027')
text('2028-02-29', '29.02.2028')
text('2026-10', 'Oktober 2026')
text('2027-01', 'Januar 2027')
text('2026-03', 'März 2026')
text('2026-12', 'Dezember 2026')

console.log(verletzt === 0 ? '\nAnkündigungs-Frist: alle Zusicherungen halten.' : `\nAnkündigungs-Frist: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
