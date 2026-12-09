/**
 * Zusicherungen zu `anbieterDerUeberschrift` (`lib/aussagen-anime2you.ts`): ein Anbietername zählt nur als ganzes Wort
 * oder ganze Wortfolge. „adn" in „Madness", „wow" in „Wowow", „joyn" in „Joyney" geben keinen Anbieter; „Disney+" und
 * „RTL+" mit Pluszeichen werden erkannt. Die Reihenfolge der Liste gilt weiter (Prime Video vor Netflix vor ADN).
 * Die Rückgabe ist `{ anbieter: <PlatformId>, kanal? }` oder `{}`.
 */
import { anbieterDerUeberschrift } from './lib/aussagen-anime2you.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Kein Anbieter: der Name steckt nur als Teilwort in der Überschrift. */
const OHNE: string[] = [
  'Madness: Neue Folgen im Dezember',
  'Gladness-Edition erscheint auf Blu-ray',
  'Wowow zeigt neues Original',
  'Joyney startet im Frühjahr',
  'Maxwow-Sonderpreis nur heute',
  'Crunchyrolls Katalog wächst',
  'Disney zeigt neue Serie',
  'RTL zeigt neue Serie',
  'Joyn2go startet im Frühjahr',
]
for (const u of OHNE) {
  const r = anbieterDerUeberschrift(u)
  pruefe(`kein Anbieter: „${u}"`, r.anbieter === undefined && r.kanal === undefined, r)
}

/** Echter Anbieter als ganzes Wort, am Anfang, in der Mitte, am Ende, nach Doppelpunkt, mit Bindestrich. */
const MIT: [string, string, string?][] = [
  ['ADN: Neue Folgen im Dezember', 'adn'],
  ['Neue Staffel bei ADN', 'adn'],
  ['Disney+ zeigt die Serie im Januar', 'disneyplus'],
  ['Neu auf Disney+', 'disneyplus'],
  ['Bei RTL+ startet der Film', 'rtlplus'],
  ['Anime-Marathon auf RTL+', 'rtlplus'],
  ['WOW startet neue Anime-Reihe', 'wow'],
  ['Neue Anime-Filme bei WOW', 'wow'],
  ['Joyn nimmt die Serie auf', 'joyn'],
  ['Crunchyroll-Simulcast zum Start', 'crunchyroll'],
  ['aniverse kündigt neue Titel an', 'primevideo', 'aniverse'],
  ['Netflix: Alle Folgen im Überblick', 'netflix'],
]
for (const [u, soll, kanal] of MIT) {
  const r = anbieterDerUeberschrift(u)
  pruefe(`Anbieter ${soll}: „${u}"`, r.anbieter === soll && r.kanal === kanal, r)
}

/** Reihenfolge der Liste: Prime Video vor Netflix, Netflix vor ADN, auch wenn ADN vorn steht. */
pruefe('Reihenfolge: Prime Video vor Netflix', anbieterDerUeberschrift('Netflix und Prime Video teilen sich die Serie').anbieter === 'primevideo')
pruefe('Reihenfolge: Netflix vor ADN', anbieterDerUeberschrift('ADN und Netflix zeigen die Serie').anbieter === 'netflix')
pruefe('Teilwort sperrt nicht den echten Anbieter dahinter', anbieterDerUeberschrift('Madness bei ADN').anbieter === 'adn')
pruefe('Teilwort davor und Teilwort danach', anbieterDerUeberschrift('Wowow und Joyney').anbieter === undefined)

if (fehler) { console.error(`${fehler} Zusicherung(en) verletzt`); process.exit(1) }
console.log('anime2you-anbieter-wortgrenze: alle Zusicherungen erfüllt')
