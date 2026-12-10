/**
 * Zusicherung: `eindeutschenStaffel` und `ohneStaffelEins` (shared/titles.ts) setzen jede Regel der Eindeutschung
 * einzeln und mit festen Soll-Werten um (bisher nur indirekt über `anzeigeName` geprüft).
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-titles-eindeutschen.ts`
 */
import { eindeutschenStaffel, ohneStaffelEins } from '../shared/titles.ts'

let verletzt = 0
function pruefe(name: string, ist: string, soll: string): void {
  if (ist === soll) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — erwartet: ${JSON.stringify(soll)}, gefunden: ${JSON.stringify(ist)}`)
}
function tabelle(titel: string, faelle: [string, string][], f: (s: string) => string): void {
  console.log(`\n${titel}:`)
  for (const [eingabe, soll] of faelle) pruefe(JSON.stringify(eingabe), f(eingabe), soll)
}

tabelle('„Final Season“', [
  ['Attack on Titan The Final Season', 'Attack on Titan Die finale Staffel'],
  ['Foo THE FINAL SEASON', 'Foo Die finale Staffel'],
  ['Bar Final Season', 'Bar Finale Staffel'],
  ['Baz final season', 'Baz Finale Staffel'],
], eindeutschenStaffel)

tabelle('„Seasons N & M“ (Mehrzahl, jedes Trennzeichen)', [
  ['Urusei Yatsura (2022) Seasons 1 & 2', 'Urusei Yatsura (2022) Staffeln 1 & 2'],
  ['Foo Seasons 3 and 4', 'Foo Staffeln 3 & 4'],
  ['Foo Seasons 5 + 6', 'Foo Staffeln 5 & 6'],
  ['Foo Seasons 7 – 8', 'Foo Staffeln 7 & 8'],
  ['Foo Seasons 9-10', 'Foo Staffeln 9 & 10'],
  ['Foo SEASONS 1&2', 'Foo Staffeln 1 & 2'],
], eindeutschenStaffel)

tabelle('„2nd Season“ (Ordnungszahl)', [
  ['Foo 2nd Season', 'Foo Staffel 2'],
  ['Bar 3rd Season', 'Bar Staffel 3'],
  ['Baz 4th Season', 'Baz Staffel 4'],
  ['Qux 1st Season', 'Qux Staffel 1'],
  ['Quux 12th SEASON', 'Quux Staffel 12'],
], eindeutschenStaffel)

tabelle('„Season N“', [
  ['That Time I Got Reincarnated as a Slime Season 4', 'That Time I Got Reincarnated as a Slime Staffel 4'],
  ['Foo season 2', 'Foo Staffel 2'],
  ['Bar SEASON 10', 'Bar Staffel 10'],
], eindeutschenStaffel)

tabelle('„Part N“ und „Part.N“ werden „Teil N“', [
  ['Kengan Ashura Part.2', 'Kengan Ashura Teil 2'],
  ['Foo Part 3', 'Foo Teil 3'],
  ['Bar Part2', 'Bar Teil 2'],
  ['Baz PART. 4', 'Baz Teil 4'],
], eindeutschenStaffel)

tabelle('„Cour N“ wird „Teil N“', [
  ['Foo Cour 1', 'Foo Teil 1'],
  ['Bar COUR 2', 'Bar Teil 2'],
], eindeutschenStaffel)

tabelle('zwischen Staffel und Teil steht immer derselbe Strich', [
  ['Foo Staffel 3 Part 2', 'Foo Staffel 3 - Teil 2'],
  ['Foo Staffel 3 - Teil 1', 'Foo Staffel 3 - Teil 1'],
  ['Foo Staffel 3 – Teil 1', 'Foo Staffel 3 - Teil 1'],
  ['Foo Staffel 3 — Teil 1', 'Foo Staffel 3 - Teil 1'],
  ['Foo Staffel 3 - Cour 1', 'Foo Staffel 3 - Teil 1'],
  ['Foo Staffel 3- Teil 1', 'Foo Staffel 3 - Teil 1'],
  ['Foo Staffel 3 Teil Zwei', 'Foo Staffel 3 Teil Zwei'],
  ['Foo Season 3 Cour 2', 'Foo Staffel 3 - Teil 2'],
  ['Bar Staffel 12 Teil 2', 'Bar Staffel 12 - Teil 2'],
], eindeutschenStaffel)

tabelle('Leerraum', [
  ['Foo  Bar', 'Foo Bar'],
  ['Foo   Bar    Baz', 'Foo Bar Baz'],
  ['  Foo Bar  ', 'Foo Bar'],
  ['Foo Season  2', 'Foo Staffel 2'],
], eindeutschenStaffel)

tabelle('Eigennamen bleiben unangetastet', [
  ['That Time I Got Reincarnated as a Slime the Movie: Scarlet Bond', 'That Time I Got Reincarnated as a Slime the Movie: Scarlet Bond'],
  ['Seasonal Affective Girls', 'Seasonal Affective Girls'],
  ['Party 2', 'Party 2'],
  ['Encour 1', 'Encour 1'],
  ['Das Band der Unterwelt', 'Das Band der Unterwelt'],
  ['Staffel 2', 'Staffel 2'],
  ['', ''],
], eindeutschenStaffel)

tabelle('ohneStaffelEins: nur Staffel 1 fällt weg', [
  ['Foo Season 1', 'Foo'],
  ['Foo (Season 1)', 'Foo'],
  ['Foo - Staffel 1', 'Foo'],
  ['Foo – Season 1', 'Foo'],
  ['Foo Staffel 1', 'Foo'],
  ['Bar 1st Season', 'Bar'],
  ['Foo Season1', 'Foo'],
  ['Foo (Season1)', 'Foo'],
  ['Foo Season 2', 'Foo Staffel 2'],
  ['Foo Season 10', 'Foo Staffel 10'],
  ['Foo Season 11', 'Foo Staffel 11'],
  ['Bar', 'Bar'],
  ['Foo Season 1 Part 2', 'Foo Staffel 1 - Teil 2'],
], ohneStaffelEins)

if (verletzt > 0) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
