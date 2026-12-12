/**
 * Zusicherungen zu Produktzusätzen hinter dem Titel einer Claude-Lesung (F173 Scheibe 4, 05.12.2026, `lib/anime2you-produktzusatz.ts`).
 * Die Fälle sind echte Einträge aus `data/proposals/anime2you-extraktion.json` (Disc-Meldungen 1076668, 1076257, 1061001); die Titel des Bestands sind
 * nachgebaut, damit die Prüfung nicht von `public/data` abhängt. Gegenproben: ähnlicher, aber anderer Titel bleibt unzugeordnet.
 */
import type { Title } from '../shared/types.ts'
import { bandImSatz, ohneProduktzusatz, volNummer } from './lib/anime2you-produktzusatz.ts'
import { uebernahmeAus } from './lib/anime2you-uebernahme.ts'
import type { GespeicherterVorschlag } from './lib/anime2you-bestand.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nZerlegung: nur Ausgabe-Wörter fallen weg')
const z = (s: string) => ohneProduktzusatz(s)
pruefe('Vol. und Limited Edition mit Sammelschuber', z('Sakamoto Days – Vol. 1 (Limited Edition mit Sammelschuber)')?.kopf === 'Sakamoto Days')
pruefe('Vol. ohne Klammer', z('Clevatess – Vol. 2')?.kopf === 'Clevatess')
pruefe('Komplettbox in Klammern', z('Eureka Seven (Komplettbox)')?.kopf === 'Eureka Seven')
pruefe('Box N', z('Dragon Ball Z – Box 5')?.kopf === 'Dragon Ball Z')
pruefe('Special Edition', z('Neon Genesis Evangelion (Special Edition)')?.kopf === 'Neon Genesis Evangelion')
pruefe('Staffel N mit Gesamtausgabe: Kopf und Staffel', JSON.stringify(z('Spy x Family – Staffel 2 (Gesamtausgabe mit Schuber)')) === '{"kopf":"Spy x Family","staffel":2}', z('Spy x Family – Staffel 2 (Gesamtausgabe mit Schuber)'))
pruefe('Staffel N und Vol. N: die Staffel bleibt erhalten', z('The 100 Girlfriends – Staffel 2 – Vol. 2')?.staffel === 2)
pruefe('Punkt im Titel („Kaiju No.8“) bleibt Teil des Kopfes', z('Kaiju No.8 – Staffel 2 (Komplettbox)')?.kopf === 'Kaiju No.8')
pruefe('Gegenprobe: kein Zusatz, nichts zu tun', z('Hell Mode') === undefined)
pruefe('Gegenprobe: fremdes Wort im Zusatz („The Eclipse Edition“)', z('Berserk – The Eclipse Edition') === undefined)
pruefe('Gegenprobe: Untertitel statt Ausgabe („The Wandering Witch“)', z('Elainas Reise – The Wandering Witch (Gesamtausgabe mit Schuber)') === undefined)
pruefe('Gegenprobe: Staffelbereich („Staffel 17 bis 19“) ist keine einzelne Staffel', z('Pokémon: XY (Staffel 17 bis 19)') === undefined && z('Pokémon – Staffel 14 bis 16 (Limitierte Komplettbox)') === undefined)
pruefe('Gegenprobe: „Staffel 1 und 2“ in einer Box', z('Pokémon: Die Anfänge (Staffel 1 und 2)') === undefined)
pruefe('Gegenprobe: Part ist ein Teil des Werks, keine Ausgabe', z('Berserk – Part 2') === undefined)
pruefe('Gegenprobe: eine Zahl ohne Vol., Box oder Staffel davor', z('Detektiv Conan Film 27 (Komplettbox 3)') === undefined)

const QUELLE = 'https://www.anime2you.de/news/1076257/akiba-pass-shop-sechs-polyband-neuheiten/'
const disc = (name: string, datum: string, extra: Partial<GespeicherterVorschlag> = {}): GespeicherterVorschlag => ({
  titel: name,
  zitat: `${name} 04.12. ${datum.slice(8, 10)}.${datum.slice(5, 7)}. Blu-ray`,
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
  ...extra,
})
const tv = (id: number, name: string, extra: Partial<Title> = {}): Title => ({ id, titleDe: name, format: 'TV', jpYear: 2024, ...extra }) as Title
const bestand = [
  tv(177709, 'Sakamoto Days'),
  tv(184237, 'Sakamoto Days: Teil 2'),
  tv(124080, 'Horimiya'),
  tv(140960, 'Spy × Family', { titleEn: 'Spy x Family' }),
  tv(158927, 'Spy × Family: Staffel 2', { titleEn: 'SPY x FAMILY Season 2' }),
  tv(178789, 'Mushoku Tensei: Jobless Reincarnation'),
  tv(108465, 'Mushoku Tensei: Jobless Reincarnation'),
  tv(527, 'Pokémon'),
  tv(33, 'Berserk'),
]
const lauf = (v: GespeicherterVorschlag[]) => uebernahmeAus({ vorschlaege: v, titel: bestand, vorhanden: [], heute: '2026-12-05' })

console.log('\nBau: Lesungen mit Produktzusatz werden dem Titel zugeordnet')
const sak = lauf([disc('Sakamoto Days – Vol. 1 (Limited Edition mit Sammelschuber)', '2026-12-11')])
pruefe('Sakamoto Days Vol. 1: Termin am Titel 177709 (nicht am „Teil 2“), Artikeladresse als sources', sak.releases.length === 1 && sak.releases[0]!.titleId === 177709 && sak.releases[0]!.sources[0] === QUELLE && sak.releases[0]!.automatisch === true, sak)
pruefe('kein Verlust mehr', sak.verluste.length === 0)
const hori = lauf([disc('Horimiya – Staffel 1 (Gesamtausgabe mit Schuber)', '2027-02-05')])
pruefe('Horimiya Staffel 1 geht an den Titel ohne Zahl', hori.releases[0]?.titleId === 124080, hori.gezaehlt)
const spy = lauf([disc('Spy x Family – Staffel 2 (Gesamtausgabe mit Schuber)', '2027-02-19')])
pruefe('Spy x Family Staffel 2 geht an den Titel „Staffel 2“, nicht an den ohne Zahl', spy.releases[0]?.titleId === 158927, spy.releases.map((r) => r.titleId))

console.log('\nBau: Gegenproben bleiben Verlust, nie geraten')
const eclipse = lauf([disc('Berserk – The Eclipse Edition', '2027-02-25')])
pruefe('Berserk – The Eclipse Edition: kein Termin, Verlust ohneTitel (fremdes Wort im Zusatz)', eclipse.releases.length === 0 && eclipse.verluste[0]?.grund === 'ohneTitel', eclipse.gezaehlt)
const xy = lauf([disc('Pokémon: XY (Staffel 17 bis 19)', '2026-12-18')])
pruefe('Pokémon: XY (Staffel 17 bis 19): kein Termin am Titel „Pokémon“ (anderer Titel, Bereich)', xy.releases.length === 0 && xy.verluste[0]?.grund === 'ohneTitel', xy.gezaehlt)
const box = lauf([disc('Pokémon – Staffel 17 bis 19 (Limitierte Komplettbox)', '2027-02-26')])
pruefe('Pokémon – Staffel 17 bis 19: der Sammeltitel „Pokémon“ bekommt keine Staffelbox', box.releases.length === 0, box.gezaehlt)
const mush = lauf([disc('Mushoku Tensei: Jobless Reincarnation – Staffel 1 (Gesamtausgabe mit Schuber)', '2027-02-05')])
pruefe('Mushoku Tensei: zwei Titel gleichen Namens bleiben mehrdeutig', mush.releases.length === 0 && mush.verluste[0]?.grund === 'mehrdeutig', mush.gezaehlt)
const saison2 = lauf([disc('Sakamoto Days – Staffel 2 (Komplettbox)', '2027-03-01')])
pruefe('Sakamoto Days – Staffel 2: der Titel trägt keine 2, also ohneTeil statt Termin an Staffel 1', saison2.releases.length === 0 && saison2.verluste[0]?.grund === 'ohneTeil', saison2.gezaehlt)
const aehnlich = lauf([disc('Horimiya: The Missing Pieces – Vol. 1 (Limited Edition)', '2027-02-05')])
pruefe('ähnlicher Titel („Horimiya: The Missing Pieces“) bleibt unzugeordnet', aehnlich.releases.length === 0 && aehnlich.verluste[0]?.grund === 'ohneTitel', aehnlich.gezaehlt)

console.log('\nBand: „Vol. N“ im Namen, „das erste Volume“ im Satz (N-169)')
pruefe('Vol. 2 hinter dem Titel', volNummer('Bocchi the Rock! – Vol. 2 (Limited Edition)') === 2)
pruefe('Vol.3 ohne Leerzeichen', volNummer('Clevatess Vol.3') === 3)
pruefe('Gegenprobe: ohne Band (Box 5, Komplettbox) kein Band', volNummer('Dragon Ball Z – Box 5') === undefined && volNummer('Eureka Seven (Komplettbox)') === undefined)
pruefe('Gegenprobe: „Volume“ als Wortteil („Volumen“) ist kein Band', volNummer('Volumen 3') === undefined)
pruefe('Satz: „Das erste Volume von …“ = 1', bandImSatz('Das erste Volume von »Yamada-kun« erscheint am 6. November.') === 1)
pruefe('Satz: „das zweite Volume“ = 2, „dritte“ = 3', bandImSatz('Darauf folgt das zweite Volume der Filmkollektion.') === 2 && bandImSatz('Das dritte Volume kommt im Januar.') === 3)
pruefe('Satz: „Vol. 4“ = 4', bandImSatz('Bocchi the Rock! Vol. 4 erscheint im Februar.') === 4)
pruefe('Satz mit zwei verschiedenen Bänden: kein Band', bandImSatz('Das erste Volume erscheint am 6. November, das zweite Volume folgt.') === undefined)
pruefe('Satz mit demselben Band zweimal: dieser Band', bandImSatz('Das erste Volume (Vol. 1) erscheint am 6. November.') === 1)
pruefe('Satz ohne Band („zwei Volumes“): kein Band', bandImSatz('Die Gesamtausgabe enthält alle zwölf Episoden in zwei Volumes mit Sammelschuber.') === undefined)

if (fehler) {
  console.error(`\n${fehler} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nProduktzusätze der Claude-Lesungen: alle Zusicherungen erfüllt')
