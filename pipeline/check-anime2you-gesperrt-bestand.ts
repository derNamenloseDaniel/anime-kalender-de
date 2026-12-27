/**
 * Tägliche Prüfung (`check:bestand`, N151): Jeder kommende Anime2You-Termin, den allein eine Warnung zu Uhrzeit oder Wochentag sperrt, als Zeile
 * „⚠ WARNUNG“ mit Artikelnummer, Titel und Widerspruch. Nur Warnung (Exit 0): Die richtige Angabe trägt ein Handeintrag nach, der Bau läuft weiter.
 *
 * Aufruf: npx tsx pipeline/check-anime2you-gesperrt-bestand.ts [--heute JJJJ-MM-TT]
 */
import { todayIso } from '../shared/time.ts'
import type { Release } from '../shared/types.ts'
import { mitWiderspruechen, type Bestand } from './lib/anime2you-bestand.ts'
import { gesperrteTermine, gesperrtText } from './lib/anime2you-gesperrt.ts'
import { readJson } from './lib/util.ts'

/** Mehr Funde nennt die Zeile nicht; die Zahl davor zählt alle. */
const HOECHSTENS = 20
const nachHeute = process.argv.indexOf('--heute')
const heute = nachHeute > 0 ? process.argv[nachHeute + 1]! : todayIso()

const bestand = readJson<Bestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
const releases = readJson<Release[]>('public/data/releases.json', [])

if (!bestand.vorschlaege.length || !releases.length) {
  console.log(`  ⚠ WARNUNG Gesperrte Anime2You-Termine: ${bestand.vorschlaege.length} Vorschläge und ${releases.length} Termine gelesen, nichts geprüft`)
} else {
  const offen = gesperrteTermine(mitWiderspruechen(bestand.vorschlaege), releases, heute)
  console.log(`Gesperrte Anime2You-Termine ab ${heute}: ${offen.length} offen`)
  const rest = offen.length > HOECHSTENS ? `, … +${offen.length - HOECHSTENS}` : ''
  if (offen.length) console.log(`  ⚠ WARNUNG Anime2You-Termin gesperrt (Artikel lesen, richtige Angabe von Hand eintragen): ${offen.length}: ${offen.slice(0, HOECHSTENS).map(gesperrtText).join(', ')}${rest}`)
}
console.log('VERSTÖSSE: 0')
