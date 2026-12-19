/**
 * Zusicherung: `eindeutschenStaffel` (shared/titles.ts) liefert für echte Titel aus dem Bestand feste Soll-Werte.
 * Die Eingaben sind Titelnamen, wie sie im Datensatz stehen (je ein Muster, dazu die unveränderten Fälle mit
 * Stichwort im Namen); die Soll-Werte stehen als Literale da, damit eine schnellere Bauweise der Funktion
 * dieselbe Ausgabe beweisen muss. Die Regel-für-Regel-Fälle stehen in `check-titles-eindeutschen.ts`.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-titles-eindeutschen-echt.ts`
 */
import { eindeutschenStaffel } from '../shared/titles.ts'

const FAELLE: [string, string][] = [
  // Season N / Nth Season, Groß-/Kleinschreibung, Doppelpunkt, Zusatz dahinter
  ['K-ON! Season 2', 'K-ON! Staffel 2'],
  ['K-ON! Season 2: Plan!', 'K-ON! Staffel 2: Plan!'],
  ['Kuroko’s Basketball: 1st Season', 'Kuroko’s Basketball: Staffel 1'],
  ['Kuroko no Basket 2nd SEASON', 'Kuroko no Basket Staffel 2'],
  ['Kuroko no Basket 3rd SEASON', 'Kuroko no Basket Staffel 3'],
  ['Arifureta Shokugyou de Sekai Saikyou 2nd season', 'Arifureta Shokugyou de Sekai Saikyou Staffel 2'],
  ['VINLAND SAGA SEASON 2', 'VINLAND SAGA Staffel 2'],
  ['Golden Kamuy 4th Season', 'Golden Kamuy Staffel 4'],
  ['Fate/stay night: Unlimited Blade Works 2nd Season - sunny day', 'Fate/stay night: Unlimited Blade Works Staffel 2 - sunny day'],
  ['Magia Record: Puella Magi Madoka Magica Side Story Season 2 -The Eve of Awakening-', 'Magia Record: Puella Magi Madoka Magica Side Story Staffel 2 -The Eve of Awakening-'],
  ['Magia Record: Mahou Shoujo Madoka☆Magica Gaiden 2nd SEASON - Kakusei Zenya', 'Magia Record: Mahou Shoujo Madoka☆Magica Gaiden Staffel 2 - Kakusei Zenya'],
  ['Disney Twisted-Wonderland: THE ANIMATION - Season 1: EPISODE of HEARTSLABYUL', 'Disney Twisted-Wonderland: THE ANIMATION - Staffel 1: EPISODE of HEARTSLABYUL'],
  ['One Punch Man Season 2 OVAs', 'One Punch Man Staffel 2 OVAs'],
  ['Shingeki no Kyojin Season 2: Kakusei no Houkou', 'Shingeki no Kyojin Staffel 2: Kakusei no Houkou'],
  ['Kaguya-sama wa Kokurasetai: Ultra Romantic 3rd Season Teaser PV - Ishigami Yuu wa Kataritai', 'Kaguya-sama wa Kokurasetai: Ultra Romantic Staffel 3 Teaser PV - Ishigami Yuu wa Kataritai'],
  ['Tayo the Little Bus Season 1', 'Tayo the Little Bus Staffel 1'],
  ['The Devil is a Part-Timer! Season 2', 'The Devil is a Part-Timer! Staffel 2'],
  // Seasons N-M
  ['Pretty Guardian Sailor Moon Crystal: Seasons 1-2', 'Pretty Guardian Sailor Moon Crystal: Staffeln 1 & 2'],
  // Final Season
  ['Attack on Titan: Final Season', 'Attack on Titan: Finale Staffel'],
  ['Shingeki no Kyojin: The Final Season', 'Shingeki no Kyojin: Die finale Staffel'],
  ['Magia Record: Mahou Shoujo Madoka☆Magica Gaiden Final SEASON - Asaki Yume no Akatsuki', 'Magia Record: Mahou Shoujo Madoka☆Magica Gaiden Finale Staffel - Asaki Yume no Akatsuki'],
  ['BEASTARS FINAL SEASON Part 1', 'BEASTARS Finale Staffel Teil 1'],
  // Part N / Cour N (auch groß, auch in Klammern, auch mitten im Namen)
  ['Lupin III.: Part 1', 'Lupin III.: Teil 1'],
  ['LUPIN THE 3rd PART 6', 'LUPIN THE 3rd Teil 6'],
  ['Lupin III: PART 6', 'Lupin III: Teil 6'],
  ['Kizumonogatari Part 1: Tekketsu', 'Kizumonogatari Teil 1: Tekketsu'],
  ['Girls und Panzer das Finale - Part 1', 'Girls und Panzer das Finale - Teil 1'],
  ['Haikara-san: Here Comes Miss Modern – Part 1', 'Haikara-san: Here Comes Miss Modern – Teil 1'],
  ['RE:cycle of the PENGUINDRUM Part 1: Your Train Is the Survival Tactic', 'RE:cycle of the PENGUINDRUM Teil 1: Your Train Is the Survival Tactic'],
  ['Haikyu!! To the Top Cour 2', 'Haikyu!! To the Top Teil 2'],
  ['Spy × Family (Cour 2)', 'Spy × Family (Teil 2)'],
  ['Mushoku Tensei: Jobless Reincarnation Cour 2 - Eris the Goblin Slayer', 'Mushoku Tensei: Jobless Reincarnation Teil 2 - Eris the Goblin Slayer'],
  ['7SEEDS Part 2', '7SEEDS Teil 2'],
  ['86 EIGHTY-SIX Part 2', '86 EIGHTY-SIX Teil 2'],
  // Staffel und Teil zusammen: gleicher Strich
  ['Attack on Titan: Staffel 3 – Teil 2', 'Attack on Titan: Staffel 3 - Teil 2'],
  ['Attack on Titan Season 3 Part 2', 'Attack on Titan Staffel 3 - Teil 2'],
  ['Tensei Shitara Slime Datta Ken 2nd Season Part 2', 'Tensei Shitara Slime Datta Ken Staffel 2 - Teil 2'],
  ['Jujutsu Kaisen: Staffel 3 – Teil 1', 'Jujutsu Kaisen: Staffel 3 - Teil 1'],
  // unverändert: schon deutsch, Stichwort ohne Zahl, römische Zahl, Eigenname
  ['DoReMi Staffel 2', 'DoReMi Staffel 2'],
  ['Topo Gigio, die Weltraummaus (1. Staffel)', 'Topo Gigio, die Weltraummaus (1. Staffel)'],
  ['Encouragement of Climb: Staffel 2', 'Encouragement of Climb: Staffel 2'],
  ['Shakugan no Shana: Season II', 'Shakugan no Shana: Season II'],
  ['Mobile Suit Gundam 00 Second Season', 'Mobile Suit Gundam 00 Second Season'],
  ['Genius Party', 'Genius Party'],
  ['Detektiv Conan: Die Partitur des Grauens', 'Detektiv Conan: Die Partitur des Grauens'],
  ['Encouragement of Climb', 'Encouragement of Climb'],
  ['Pokémon: Schwarz & Weiß Staffel 2', 'Pokémon: Schwarz & Weiß Staffel 2'],
  ['Naruto', 'Naruto'],
  // Leerraum
  ['  K-ON!   Season  2 ', 'K-ON! Staffel 2'],
  ['Foo  Bar', 'Foo Bar'],
  [' Foo', 'Foo'],
  ['Foo\u00a0', 'Foo'],
  ['', ''],
]

let verletzt = 0
for (const [eingabe, soll] of FAELLE) {
  const ist = eindeutschenStaffel(eingabe)
  if (ist === soll) continue
  verletzt++
  console.error(`  ✖ ${JSON.stringify(eingabe)} — erwartet: ${JSON.stringify(soll)}, gefunden: ${JSON.stringify(ist)}`)
}
console.log(`${FAELLE.length - verletzt} von ${FAELLE.length} Titeln wie erwartet`)
if (verletzt) process.exit(1)
