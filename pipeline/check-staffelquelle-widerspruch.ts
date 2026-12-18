/**
 * Zusicherung: **zwei Hauptstaffeln einer Reihe mit derselben belegten Staffelnummer sind ein Widerspruch** (Anlass: Tokyo Ghoul √A und :re 2 beide
 * „Staffel 2“, weil aniSearch „:re (Staffel 2)“ innerhalb von :re zählt, 21.11.2026). Regel `staffelQuellenWidersprueche`, Kulisse im Format der
 * `franchises.json`-Glieder; dazu die Handdatei: `alleStaffelQuellen()` ordnet :re 2 (102351) Staffel 4 zu. Läuft in `check:logic`.
 */
import { alleStaffelQuellen } from './bau/staffel-quelle.ts'
import { staffelQuellenWidersprueche, type QuellenGlied } from './lib/staffelquelle-widerspruch.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${info}`)
}

const g = (id: number, name: string, staffelQuelle?: number, extra: Partial<QuellenGlied> = {}): QuellenGlied => ({ id, name, format: 'TV', episodes: 12, staffelQuelle, ...extra })
const ghoul = [g(900001, 'Tokyo Ghoul'), g(900002, 'Tokyo Ghoul √A', 2), g(900003, 'Tokyo Ghoul:re'), g(900004, 'Tokyo Ghoul:re — 2', 2)]

const treffer = staffelQuellenWidersprueche(ghoul, new Set())
pruefe('zwei Hauptstaffeln mit Quelle 2: ein Widerspruch', treffer.length === 1 && treffer[0]!.staffel === 2 && treffer[0]!.ids.join() === '900002,900004', JSON.stringify(treffer))
pruefe('verschiedene Nummern: kein Widerspruch', staffelQuellenWidersprueche([g(900011, 'A', 2), g(900012, 'B', 3), g(900013, 'C')], new Set()).length === 0)
pruefe('nur ein Eintrag mit Quelle: kein Widerspruch', staffelQuellenWidersprueche([g(900021, 'A', 2), g(900022, 'B')], new Set()).length === 0)
pruefe('belegte Ausnahme (Pokémon): kein Widerspruch', staffelQuellenWidersprueche([g(900031, 'A', 16), g(900032, 'B', 16)], new Set([900031, 900032])).length === 0)
pruefe('Ausnahme gilt nur für ihre Kennungen: dritter Eintrag mit 16 meldet', staffelQuellenWidersprueche([g(900041, 'A', 16), g(900042, 'B', 16), g(900043, 'C', 16)], new Set([900041])).length === 1)
pruefe('Beiwerk zählt nicht', staffelQuellenWidersprueche([g(900051, 'A', 2), g(900052, 'Special', 2, { format: 'SPECIAL', beiwerk: true })], new Set()).length === 0)
pruefe('zwei getrennte Staffelnummern doppelt: zwei Widersprüche', staffelQuellenWidersprueche([g(900061, 'A', 2), g(900062, 'B', 2), g(900063, 'C', 3), g(900064, 'D', 3)], new Set()).length === 2)

/* Teil (Bakemonogatari, 18.12.2026): mehrere Titel einer deutschen Staffel mit verschiedenen Plätzen sind kein Widerspruch, gleicher Platz schon. */
const teil = (id: number, name: string, staffel: number, platz: number) => g(id, name, staffel, { staffelTeil: platz })
pruefe('Teile 1 bis 3 derselben Staffel: kein Widerspruch', staffelQuellenWidersprueche([teil(900071, 'A', 1, 1), teil(900072, 'B', 1, 2), teil(900073, 'C', 1, 3)], new Set()).length === 0)
pruefe('Ohne Teil dieselbe Lage: Widerspruch', staffelQuellenWidersprueche([g(900081, 'A', 1), g(900082, 'B', 1), g(900083, 'C', 1)], new Set()).length === 1)
pruefe('Gleicher Platz in derselben Staffel: Widerspruch', staffelQuellenWidersprueche([teil(900091, 'A', 1, 2), teil(900092, 'B', 1, 2)], new Set()).length === 1)

/* Handdatei: :re 2 steht in Staffel 4, √A behält 2 (aniSearch), sonst bliebe der Widerspruch. */
const quellen = alleStaffelQuellen()
pruefe('Handdatei: Tokyo Ghoul:re — 2 (102351) = Staffel 4', quellen.get(102351) === 4, String(quellen.get(102351)))
pruefe('Handdatei: Seven Deadly Sins Urteil des Drachen (116752) = Staffel 5 (Netflix), nicht aniSearch 4', quellen.get(116752) === 5, String(quellen.get(116752)))
{
  /* Zwei Hauptstaffeln neben der Staffel 4 (Kaiserlicher Zorn, 108928): mit der Hand-Nummer 5 keine Doppelung, mit aniSearch 4 eine. */
  const reihe = [
    { id: 20789, name: 'The Seven Deadly Sins', format: 'TV', episodes: 24 },
    { id: 108928, name: 'The Seven Deadly Sins: Kaiserlicher Zorn der Götter', format: 'TV', episodes: 24, staffelQuelle: 4 },
    { id: 116752, name: 'The Seven Deadly Sins: Urteil des Drachen', format: 'TV', episodes: 24, staffelQuelle: quellen.get(116752) },
  ]
  pruefe('Seven Deadly Sins mit Handnummer: kein Widerspruch', staffelQuellenWidersprueche(reihe, new Set()).length === 0)
  const alt = reihe.map((m) => (m.id === 116752 ? { ...m, staffelQuelle: 4 } : m))
  pruefe('Seven Deadly Sins mit aniSearch-Nummer 4: ein Widerspruch', staffelQuellenWidersprueche(alt, new Set()).length === 1)
}
pruefe('√A (20850) bleibt Staffel 2', quellen.get(20850) === 2, String(quellen.get(20850)))

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-staffelquelle-widerspruch: ok')
