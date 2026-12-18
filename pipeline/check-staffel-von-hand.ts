/**
 * Zusicherung: **eine von Hand belegte Staffelnummer macht aus „Teil 2" eine eigene Staffel** (18.10.2026,
 * „Though I Am an Inept Villainess": aniSearch führt die zweite Hälfte als „Dai 2 Cour" mit dem Synonym „Staffel 2";
 * AniList nennt sie „Part 2", das Panel zeigte „Teil 1"). Prüft die Handdatei `data/staffel-von-hand.yaml`
 * (Pflichtfelder) und ihre Wirkung auf `staffelBeschriftungen()`. Läuft in `check:logic`.
 */
import { staffelBeschriftungen, staffelStaende } from '../shared/titles.ts'
import { alleStaffelQuellen, alleStaffelTeile, fehlerImHandeintrag, staffelEintraegeVonHand, staffelQuellenAusAnisearch } from './bau/staffel-quelle.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info = ''): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name} ${info}`)
}

const eintraege = staffelEintraegeVonHand()
pruefe('Handdatei hat Einträge', eintraege.length > 0)
/* Ob jede Kennung in einer Reihe steht, prüft `check-staffel-von-hand-bestand.ts` (liest den gebauten Bestand). */
const eigeneIds = new Set(eintraege.map((e) => e.anilistId))
for (const e of eintraege) pruefe(`AniList ${e.anilistId}: Handeintrag in Ordnung`, fehlerImHandeintrag(e, eigeneIds).length === 0, fehlerImHandeintrag(e, eigeneIds).join(', '))

const gut = { anilistId: 188139, staffel: 2, quelle: 'https://x', belegtAm: '2026-10-18' }
const reihenIds = new Set([188139])
const fehlerFall = (aenderung: object) => fehlerImHandeintrag({ ...gut, ...aenderung }, reihenIds).length
pruefe('Gültiger Eintrag ohne Befund', fehlerFall({}) === 0)
pruefe('Staffel 1 ist keine Staffelangabe', fehlerFall({ staffel: 1 }) === 1)
pruefe('Staffel muss eine ganze Zahl sein', fehlerFall({ staffel: 2.5 }) === 1)
pruefe('Staffel 1 mit Teil 2 ist gültig (mehrere Titel in einer Staffel)', fehlerFall({ staffel: 1, teil: 2 }) === 0)
pruefe('Staffel 1 mit Teil 1 sagt nichts', fehlerFall({ staffel: 1, teil: 1 }) === 1)
pruefe('Teil 0 und Teil 1,5 sind ungültig', fehlerFall({ teil: 0 }) === 1 && fehlerFall({ teil: 1.5 }) === 1)
pruefe('Quelle ohne https', fehlerFall({ quelle: 'http://x' }) === 1)
pruefe('Quelle fehlt', fehlerFall({ quelle: undefined }) === 1)
pruefe('Tag der Lesung fehlt', fehlerFall({ belegtAm: undefined }) === 1)
pruefe('Tag der Lesung falsch geschrieben', fehlerFall({ belegtAm: '18.10.2026' }) === 1)
pruefe('Tag der Lesung nur als Monat', fehlerFall({ belegtAm: '2026-10' }) === 1)
pruefe('Tag der Lesung mit Vorsatz', fehlerFall({ belegtAm: 'am 2026-10-18' }) === 1)
pruefe('Kennung ohne Reihe', fehlerFall({ anilistId: 5 }) === 1)

/* Wirkung: Villainess Teil 1 und 2 (Namen wie bei AniList). */
const VILLAINESS = 'Though I Am an Inept Villainess'
const glieder = [
  { id: 188139, name: VILLAINESS, jpStart: '2026-07-12', jpYear: 2026 },
  { id: 217070, name: `${VILLAINESS} Part 2`, jpStart: '2027-01', jpYear: 2027 },
]
const ohne = staffelBeschriftungen(glieder, VILLAINESS)
pruefe('Ohne Handeintrag: „Teil 1" und „Teil 2" (Grundlage der Meldung)', ohne.get(188139) === 'Teil 1' && ohne.get(217070) === 'Teil 2', JSON.stringify([...ohne]))

const quellen = alleStaffelQuellen()
pruefe('Handdatei liefert Staffel 2 für 217070', quellen.get(217070) === 2)
const mit = staffelBeschriftungen(glieder.map((g) => ({ ...g, staffelQuelle: quellen.get(g.id) })), VILLAINESS)
pruefe('Mit Handeintrag: „Staffel 1" und „Staffel 2"', mit.get(188139) === 'Staffel 1' && mit.get(217070) === 'Staffel 2', JSON.stringify([...mit]))

/* Teil: drei Titel in einer deutschen Staffel zählen als Teil 1 bis 3, nicht als drei gleiche Staffelnummern (Bakemonogatari, 18.12.2026). */
const REIHE = 'Alpha'
const drei = [
  { id: 1, name: REIHE, jpStart: '2009-07-03', jpYear: 2009 },
  { id: 2, name: 'Beta', jpStart: '2012-01-08', jpYear: 2012, staffelQuelle: 1, staffelTeil: 2 },
  { id: 3, name: 'Gamma', jpStart: '2012-12-31', jpYear: 2012, staffelQuelle: 1, staffelTeil: 3 },
  { id: 4, name: 'Delta', jpStart: '2013-07-07', jpYear: 2013, staffelQuelle: 2 },
]
const stand = staffelStaende(drei, REIHE)
pruefe('Teile derselben Staffel tragen verschiedene Plätze', [1, 2, 3].map((i) => `${stand.get(i)?.staffel}/${stand.get(i)?.teil}`).join() === '1/1,1/2,1/3' && stand.get(4)?.staffel === 2, JSON.stringify([...stand]))
const ohneTeil = staffelStaende(drei.map(({ staffelTeil: _t, ...r }: { staffelTeil?: number }) => r) as typeof drei, REIHE)
pruefe('Ohne Teil stünden die drei als Staffel 1 ohne Platz (die Kollision)', [1, 2, 3].every((i) => ohneTeil.get(i)?.staffel === 1 && ohneTeil.get(i)?.teil === undefined), JSON.stringify([...ohneTeil]))
const teile = alleStaffelTeile([{ ...gut, staffel: 1, teil: 2 }, { ...gut, anilistId: 5, staffel: 3 }])
pruefe('Teile aus der Handdatei: nur Einträge mit Teil', teile.size === 1 && teile.get(188139) === 2)

/* Bakemonogatari (fernsehserien.de, 18.12.2026): vier Staffeln aus zehn Titeln; die Grenzen liegen an den Sendetagen. */
const monogatari = { 11597: [1, 2], 15689: [1, 3], 17074: [2, 1], 20593: [2, 2], 20918: [3, 1], 21262: [3, 2], 21745: [3, 3], 173533: [4, undefined] } as const
const handTeile = alleStaffelTeile()
pruefe(
  'Bakemonogatari: Staffel und Teil je Titel aus der Handdatei',
  Object.entries(monogatari).every(([id, [staffel, teil]]) => quellen.get(Number(id)) === staffel && handTeile.get(Number(id)) === teil),
  JSON.stringify(Object.keys(monogatari).map((id) => [id, quellen.get(Number(id)), handTeile.get(Number(id))])),
)

/* Hand schlägt Ableitung. */
const [abgeleitetId, abgeleitetNr] = [...staffelQuellenAusAnisearch()][0]!
const hand = [
  { ...gut, anilistId: 900001, staffel: 3 },
  { ...gut, anilistId: abgeleitetId, staffel: abgeleitetNr + 5 },
  { ...gut, anilistId: 900003, staffel: 4 },
]
const handQuellen = alleStaffelQuellen(hand)
pruefe('Hand überschreibt aniSearch-Staffel', handQuellen.get(abgeleitetId) === abgeleitetNr + 5)
pruefe('Jeder Handeintrag zählt, vorn wie hinten', handQuellen.get(900001) === 3 && handQuellen.get(900003) === 4)

if (fehler) {
  console.error(`${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log(`Staffel von Hand: ${eintraege.length} Eintrag/Einträge, Wirkung bestätigt`)
