/**
 * Zusicherungen zur zweiten Namensstufe der Claude-Lesungen (F173 B2, 05.12.2026, `lib/anime2you-weicher-name.ts`). Die Fälle sind echte Einträge aus
 * `data/proposals/anime2you-extraktion.json` (Disc-Meldungen vom 27.11.2026); die Titel des Bestands sind mit ihren echten Kennungen und Namen nachgebaut, damit die
 * Prüfung nicht von `public/data` abhängt. Gegenproben: Namen, die zu mehreren Titeln passen oder keinen Beleg tragen, bleiben Verlust.
 */
import type { Title } from '../shared/types.ts'
import { uebernahmeAus } from './lib/anime2you-uebernahme.ts'
import { titelUndUntertitel, untertitelBelegt, weicheNamen } from './lib/anime2you-weicher-name.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const QUELLE = 'https://www.anime2you.de/news/1076257/akiba-pass-shop-sechs-polyband-neuheiten/'
const disc = (name: string, datum: string): GespeicherterVorschlag => ({
  titel: name,
  zitat: `${name} ${datum.slice(8, 10)}.${datum.slice(5, 7)}. Blu-ray`,
  art: 'disc',
  sprache: 'unklar',
  plattform: 'disc',
  datum,
  uhrzeit: null,
  anbieter: 'Crunchyroll',
  sender: null,
  wochentage: null,
  folgen: null,
  unsicher: null,
  wochentag: null,
  warnungen: [],
  artikelId: '1076257',
  artikel: 'Sechs Neuheiten',
  quelle: QUELLE,
  veroeffentlicht: '2026-11-27',
  gelesenAm: '2026-11-27',
})
const titel = (id: number, format: string, titleDe: string | undefined, titleEn?: string): Title => ({ id, titleDe, titleEn, format, jpYear: 2024 }) as Title
const bestand = [
  titel(5231, 'TV', 'Inazuma Eleven'),
  titel(9032, 'MOVIE', 'Inazuma Eleven: The Movie - Team Oger greift an'),
  titel(113415, 'TV', 'Jujutsu Kaisen'),
  titel(192809, 'MOVIE', undefined, 'JUJUTSU KAISEN: Hidden Inventory / Premature Death – The Movie'),
  titel(185212, 'MOVIE', 'Detektiv Conan: Der Flashback des Einäugigen'),
  titel(185213, 'MOVIE', 'Detektiv Conan: Die Braut von Halloween'),
  titel(112609, 'TV', 'Elainas Reise', 'Wandering Witch: The Journey of Elaina'),
  titel(33, 'TV', 'Berserk'),
  titel(21560, 'TV', 'Berserk (2016)'),
  titel(2571, 'TV', 'Die Biene Maja'),
  titel(8373, 'TV', 'Die Biene Maja'),
  titel(300001, 'TV', 'Naruto'),
  titel(300002, 'MOVIE', 'Naruto - The Movie'),
  titel(300003, 'MOVIE', 'Reihe A: Der Schatten des Mondes'),
  titel(300004, 'MOVIE', 'Reihe B: Der Schatten des Mondes'),
]
const lauf = (v: GespeicherterVorschlag[]) => uebernahmeAus({ vorschlaege: v, titel: bestand, vorhanden: [], heute: '2026-12-05' })
const ids = (v: GespeicherterVorschlag) => lauf([v]).releases.map((r) => r.titleId)

console.log('\nBausteine')
pruefe('Film ohne „The Movie“ (mit Strich am Ende)', weicheNamen(bestand[3]!).includes('JUJUTSU KAISEN: Hidden Inventory / Premature Death'), weicheNamen(bestand[3]!))
pruefe('Film ohne „The Movie“ (nach dem Doppelpunkt)', weicheNamen(bestand[1]!).includes('Inazuma Eleven: Team Oger greift an'), weicheNamen(bestand[1]!))
pruefe('Film ohne Reihenpräfix: mindestens drei Wörter', weicheNamen(bestand[4]!).includes('Der Flashback des Einäugigen'), weicheNamen(bestand[4]!))
pruefe('Gegenprobe: ein Serientitel hat keine weichen Namen', weicheNamen(bestand[0]!).length === 0 && weicheNamen(titel(1, 'TV', 'X: Der Film von Y'))!.length === 0)
pruefe('Gegenprobe: ein Rest unter drei Wörtern wird kein Name („Staffel 2“)', weicheNamen(titel(2, 'MOVIE', 'Reihe: Staffel 2')).length === 0)
pruefe('Untertitel hinter dem Strich, Ausgabe-Klammer fällt weg', JSON.stringify(titelUndUntertitel('Elainas Reise – The Wandering Witch (Gesamtausgabe mit Schuber)')) === '{"kopf":"Elainas Reise","untertitel":"The Wandering Witch"}', titelUndUntertitel('Elainas Reise – The Wandering Witch (Gesamtausgabe mit Schuber)'))
pruefe('Untertitel belegt nur durch einen Namen des Titels', untertitelBelegt('The Wandering Witch', bestand[6]!) && !untertitelBelegt('Part 2', bestand[7]!))

console.log('\nBau: eindeutige Namensfälle werden dem Titel zugeordnet')
pruefe('Inazuma Eleven: Team Oger greift an! gehört dem Film 9032, nicht der Serie 5231', JSON.stringify(ids(disc('Inazuma Eleven: Team Oger greift an!', '2027-01-29'))) === '[9032]', lauf([disc('Inazuma Eleven: Team Oger greift an!', '2027-01-29')]).gezaehlt)
pruefe('Der Flashback des Einäugigen gehört dem Film 185212', JSON.stringify(ids(disc('Der Flashback des Einäugigen', '2026-11-20'))) === '[185212]')
pruefe('Jujutsu Kaisen: Hidden Inventory + Premature Death gehört dem Film 192809, nicht der Serie', JSON.stringify(ids(disc('Jujutsu Kaisen: Hidden Inventory + Premature Death', '2027-01-15'))) === '[192809]')
pruefe('Jujutsu Kaisen: Hidden Inventory / Premature Death (Schrägstrich) ebenso', JSON.stringify(ids(disc('Jujutsu Kaisen: Hidden Inventory / Premature Death', '2027-01-15'))) === '[192809]')
pruefe('Elainas Reise – The Wandering Witch gehört der Serie 112609', JSON.stringify(ids(disc('Elainas Reise – The Wandering Witch (Gesamtausgabe mit Schuber)', '2027-02-05'))) === '[112609]')

pruefe('Film mit Ausgabe-Zusatz: Zusatz fällt weg, dann der weiche Name', JSON.stringify(ids(disc('Der Flashback des Einäugigen – Vol. 1 (Limited Edition)', '2026-11-20'))) === '[185212]')
pruefe('Gegenprobe: ein kurzer Untertitel („Ei“) ist kein Beleg, auch wenn er im Namen steckt', !untertitelBelegt('Ei', bestand[6]!))

pruefe('Untertitel: Satzzeichen und Leerstellen zählen nicht („Wandering-Witch“)', untertitelBelegt('The Wandering-Witch', bestand[6]!))
pruefe('Untertitel: genau sechs Buchstaben reichen als Beleg', untertitelBelegt('Wander', bestand[6]!))
pruefe('Rest nach dem Doppelpunkt: genau drei Wörter reichen', weicheNamen(titel(3, 'MOVIE', 'Reihe: Das große Finale')).includes('Das große Finale'))
pruefe('Gegenprobe: Strich ohne Kopf oder ohne Untertitel zerlegt nichts', titelUndUntertitel('Foo – !!!') === undefined && titelUndUntertitel('!!! – Foo') === undefined && titelUndUntertitel('Foo') === undefined)

/* Cartoons (Kennung unter 0) zählen nur im Jahr des Termins: der Tag muss bis in beide Stufen durchgereicht werden. */
const cartoon = (id: number, format: string, titleDe: string, titleEn?: string): Title => ({ id, titleDe, titleEn, format, jpYear: 2027 }) as Title
const mitCartoons = (v: GespeicherterVorschlag, synonyme?: Map<number, string[]>) =>
  uebernahmeAus({ vorschlaege: [v], titel: bestand, cartoons: [cartoon(-7, 'MOVIE', 'Reihe C: Der Zauber von Mitte'), cartoon(-8, 'TV', 'Mondwald', 'Mondwald: Die Rückkehr der Waldhexe')], vorhanden: [], heute: '2026-12-05', synonyme })
pruefe('Cartoon-Film über den weichen Namen, im Jahr des Termins', mitCartoons(disc('Der Zauber von Mitte', '2027-01-15')).releases[0]?.titleId === -7)
pruefe('Cartoon über den Untertitel-Beleg, im Jahr des Termins', mitCartoons(disc('Mondwald – Rückkehr der Waldhexe', '2027-01-15')).releases[0]?.titleId === -8)
pruefe('Gegenprobe: ein Cartoon aus anderem Jahr (Termin 2031) bekommt keinen Termin', mitCartoons(disc('Der Zauber von Mitte', '2031-01-15')).releases.length === 0)
pruefe('aniSearch-Synonym eines Titels führt weiter zum genauen Namen (Stufe 1 unverändert)', mitCartoons(disc('Das Waldmärchen', '2027-01-15'), new Map([[5231, ['Das Waldmärchen']]])).releases[0]?.titleId === 5231)

console.log('\nBau: Gegenproben bleiben Verlust, nie geraten')
const maja = lauf([disc('Die Biene Maja', '2026-12-15')])
pruefe('Die Biene Maja (2571 und 8373): mehrdeutig, kein Termin', maja.releases.length === 0 && maja.verluste[0]?.grund === 'mehrdeutig', maja.gezaehlt)
const mond = lauf([disc('Der Schatten des Mondes', '2027-01-15')])
pruefe('Zwei Filme mit gleichem Rest nach dem Doppelpunkt: mehrdeutig statt Ratezuordnung', mond.releases.length === 0 && mond.verluste[0]?.grund === 'mehrdeutig', mond.gezaehlt)
const naruto = lauf([disc('Naruto', '2027-01-15')])
pruefe('Naruto: der genaue Name der Serie gewinnt, der Film „Naruto – The Movie“ macht ihn nicht mehrdeutig', JSON.stringify(naruto.releases.map((r) => r.titleId)) === '[300001]', naruto.gezaehlt)
const part2 = lauf([disc('Berserk – Part 2', '2026-12-24')])
pruefe('Berserk – Part 2 (zwei Berserk-Titel, „Part 2“ ohne Beleg): kein Termin, Verlust ohneTitel', part2.releases.length === 0 && part2.verluste[0]?.grund === 'ohneTitel', part2.gezaehlt)
const hidden = lauf([disc('Jujutsu Kaisen – Hidden Inventory', '2027-01-15')])
pruefe('Jujutsu Kaisen – Hidden Inventory: der Untertitel steht in keinem Namen der Serie, also kein Termin an der Serie', hidden.releases.length === 0 && hidden.verluste[0]?.grund === 'ohneTitel', hidden.gezaehlt)
const eclipse = lauf([disc('Berserk – The Eclipse Edition', '2027-02-25')])
pruefe('Berserk – The Eclipse Edition bleibt ohne Titel', eclipse.releases.length === 0 && eclipse.verluste[0]?.grund === 'ohneTitel', eclipse.gezaehlt)
const fremd = lauf([disc('Der Flashback des Mondes', '2026-11-20')])
pruefe('ähnlicher, aber anderer Name („Der Flashback des Mondes“) bleibt ohne Titel', fremd.releases.length === 0 && fremd.verluste[0]?.grund === 'ohneTitel', fremd.gezaehlt)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nNamensfälle der Claude-Lesungen: alle Zusicherungen erfüllt')
