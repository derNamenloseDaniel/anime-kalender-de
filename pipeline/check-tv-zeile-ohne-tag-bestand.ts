/**
 * Tägliche Prüfung (`check:bestand`, N135): Jede neu gelesene TV-Zeile mit Sender und Uhrzeit, der kein Tag zugeordnet werden konnte, als Zeile
 * „⚠ WARNUNG“ mit Artikelnummer und Titel, ebenso jede neu gelesene Fernsehserie mit Sendetakt ohne Eintrag (N155). Nur Warnung (Exit 0): Die Lücke soll ein
 * Handeintrag schließen, der Bau läuft weiter.
 *
 * Aufruf: npx tsx pipeline/check-tv-zeile-ohne-tag-bestand.ts [--heute JJJJ-MM-TT]
 */
import { todayIso } from '../shared/time.ts'
import type { Release } from '../shared/types.ts'
import type { Bestand } from './lib/anime2you-bestand.ts'
import { ALTBESTAND_BIS, fundText, tvZeilenOhneTag } from './lib/anime2you-tv-ohne-tag.ts'
import { serienText, tvSerienOhneEintrag } from './lib/anime2you-tv-serie.ts'
import { readJson } from './lib/util.ts'

/** Mehr Funde nennt die Zeile nicht; die Zahl davor zählt alle. */
const HOECHSTENS = 20
const nachHeute = process.argv.indexOf('--heute')
const heute = nachHeute > 0 ? process.argv[nachHeute + 1]! : todayIso()

const bestand = readJson<Bestand>('data/proposals/anime2you-extraktion.json', { gelesen: {}, vorschlaege: [] })
const releases = readJson<Release[]>('public/data/releases.json', [])

if (!bestand.vorschlaege.length || !releases.length) {
  console.log(`  ⚠ WARNUNG TV-Zeilen ohne Tag: ${bestand.vorschlaege.length} Vorschläge und ${releases.length} Termine gelesen, nichts geprüft`)
} else {
  const { neu, alt } = tvZeilenOhneTag(bestand.vorschlaege, releases, heute)
  console.log(`TV-Zeilen ohne Tag: ${neu.length} offen, ${alt} im Altbestand (gelesen bis ${ALTBESTAND_BIS}, nicht erneut gemeldet)`)
  const serien = tvSerienOhneEintrag(bestand.vorschlaege, releases, heute)
  console.log(`TV-Serien mit Sendetakt ohne Eintrag: ${serien.length} offen`)
  const liste = (texte: string[]): string => `${texte.length}: ${texte.slice(0, HOECHSTENS).join(', ')}${texte.length > HOECHSTENS ? `, … +${texte.length - HOECHSTENS}` : ''}`
  if (neu.length) console.log(`  ⚠ WARNUNG TV-Zeile ohne Tag (Artikel lesen, Termin von Hand nachtragen): ${liste(neu.map(fundText))}`)
  if (serien.length) console.log(`  ⚠ WARNUNG TV-Serie ohne Eintrag (Artikel lesen, Sendetakt von Hand nachtragen): ${liste(serien.map(serienText))}`)
}
console.log('VERSTÖSSE: 0')
