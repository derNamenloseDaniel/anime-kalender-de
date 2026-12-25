/**
 * Zusicherungen zu `lib/patchnotes-links.ts` an festen Werten (kein Bestand); den echten Ordner prüft `check-patchnotes-titel.ts`.
 * Anlass 25.12.2026: alle Titel-Links nannten die AniList-Kennung, „Dragon Ball“ (`t=223`) öffnete „Haré+Guu Deluxe“.
 */
import { linkBefunde, linkEintrag, teileBefunde, type LinkEintrag } from './lib/patchnotes-links.ts'
import type { KennungsZeile } from './lib/ausgabe-kennung.ts'
import type { TitelNamen } from './lib/patchnotes-titel.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, info: unknown = ''): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`FEHLER: ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`)
}

const KENNUNGEN: KennungsZeile[] = [
  [193, 223, 1],
  [254, 1100, 2],
  [300, 400, 3],
  [301, 401, 4],
  [302, 402, 5],
  [303, 403, 6],
  [304, 404, 7],
  [390, 490, 8, 193],
  [500, 600, 9],
  [1, 700, 10],
  [305, 405, 11],
  [306, 406, 12],
  [307, 407, 13],
]
const TITEL: TitelNamen[] = [
  { id: 223, titleDe: 'Dragon Ball' },
  { id: 1100, titleDe: 'Haré+Guu Deluxe' },
  { id: 400, titleDe: 'Beyblade' },
  { id: 401, titleDe: 'Beyblade X' },
  { id: 402, titleDe: 'Magic Knight Rayearth (2026)' },
  { id: 403, titleEn: 'Black Clover Season 2' },
  { id: 404, titleDe: 'Die Legende', titleEn: 'The Legend: Zero', titleRomaji: 'Densetsu' },
  { id: 700, titleDe: 'Erster Titel' },
  { id: 1, titleDe: 'Ein anderer' },
  { id: 405, titleDe: 'Probe: Staffel 7' },
  { id: 406, titleDe: 'Was? (Ja+Nein)' },
  { id: 407, titleDe: 'Gaiden', titleEn: 'Gaiden Zero' },
  { id: 408, titleDe: 'Beyblade X Turbo' },
  { id: 409, titleDe: 'Ball ist rund' },
  /* Dieselbe Kennung in zwei Dateien: die erste zählt. */
  { id: 223, titleDe: 'Doppelter Eintrag' },
  { id: -12, titleDe: 'Avatar' },
  { id: -1, titleDe: 'Arcane' },
]

const eintrag = (text: string, t: number | string, name = 'x', linkGrund?: string): LinkEintrag => ({ name, text, link: `#/datenbank?t=${t}`, linkGrund })
const arten = (e: LinkEintrag): string => linkBefunde([e], TITEL, KENNUNGEN).map((b) => b.art).join()
const meldung = (e: LinkEintrag): string => linkBefunde([e], TITEL, KENNUNGEN)[0]?.meldung ?? ''

function kennungen(): void {
  pruefe('Eigene Kennung, Text nennt den Titel: still', arten(eintrag('Dragon Ball neu', 193)) === '')
  pruefe('Fall 223: gültige eigene Kennung eines anderen Titels wird gemeldet', arten(eintrag('Dragon Ball: welche Folgen Joyn zeigt', 254)) === 'titel')
  pruefe('Fall 223: die Meldung nennt Datei, Kennung und den geöffneten Titel', meldung(eintrag('Dragon Ball', 254, 'joyn')).startsWith('joyn: Link t=254 öffnet „Haré+Guu Deluxe“'))
  pruefe('AniList-Kennung statt eigener: Art „kennung“', arten(eintrag('Dragon Ball', 223)) === 'kennung', arten(eintrag('Dragon Ball', 223)))
  pruefe('Kennung ohne Titel im Bestand: Art „bestand“', arten(eintrag('Irgendwas', 500)) === 'bestand')
  pruefe('Zusammengeführte Kennung geht auf den Nachfolger', arten(eintrag('Dragon Ball', 390)) === '' && arten(eintrag('Beyblade X', 390)) === 'titel')
  pruefe('Cartoon (negativ) ohne Zeile in den Kennungen: still', arten(eintrag('Avatar neu', -12)) === '')
  pruefe('Cartoon: falscher Name wird gemeldet', arten(eintrag('Avatar neu', -1)) === 'titel')
  pruefe('Cartoon, den es nicht gibt: Art „bestand“', arten(eintrag('Avatar', -99)) === 'bestand')
  pruefe('t= nach weiterem Parameter zählt', linkBefunde([{ name: 'x', text: 'Dragon Ball', link: '#/woche?d=2026-12-01&t=254' }], TITEL, KENNUNGEN).length === 1)
  pruefe('Link ohne t= und Eintrag ohne Link: still', linkBefunde([{ name: 'x', text: 'a', link: '#/news' }, { name: 'y', text: 'b' }], TITEL, KENNUNGEN).length === 0)
  pruefe('Parameter, der nur auf t endet, zählt nicht', linkBefunde([{ name: 'x', text: 'a', link: '#/datenbank?sort=1' }], TITEL, KENNUNGEN).length === 0)
}

function namen(): void {
  pruefe('Kürzerer Titel verlinkt, Text nennt den längeren: gemeldet samt Name', meldung(eintrag('Beyblade X zeigt mehr', 300)).includes('der Text nennt „Beyblade X“'))
  pruefe('Längerer Titel verlinkt und genannt: still', arten(eintrag('Beyblade X zeigt mehr', 301)) === '')
  pruefe('Beide genannt, der kürzere verlinkt: still', arten(eintrag('Beyblade und Beyblade X', 300)) === '')
  pruefe('Jahreszusatz „(2026)“ muss nicht im Text stehen', arten(eintrag('Zum Beispiel Magic Knight Rayearth', 302)) === '')
  pruefe('„Staffel“ und „Season“, mit und ohne Doppelpunkt, sind derselbe Name', arten(eintrag('Black Clover: Staffel 2 läuft', 303)) === '')
  pruefe('Englischer und Romaji-Name zählen', arten(eintrag('The Legend: Zero', 304)) === '' && arten(eintrag('Densetsu', 304)) === '')
  pruefe('Teilwort zählt nicht', arten(eintrag('Beyblades neu', 300)) === 'titel' && arten(eintrag('XBeyblade', 300)) === 'titel')
  pruefe('Kein Titel im Text: gemeldet', arten(eintrag('Karte „Termin offen“', 193)) === 'titel')
  pruefe('linkGrund nimmt den Eintrag aus', arten(eintrag('Karte „Termin offen“', 193, 'x', 'Beispiel für die Karte')) === '')
  pruefe('Leerer linkGrund nimmt nichts aus', arten(eintrag('Karte', 193, 'x', '  ')) === 'titel')
  pruefe('linkGrund rettet keine falsche Kennung', arten(eintrag('Karte', 223, 'x', 'Grund')) === 'kennung')
}

function raender(): void {
  pruefe('„Season“ im Text, „Staffel“ im Namen', arten(eintrag('Probe: Season 7', 305)) === '')
  pruefe('Sonderzeichen im Namen sind Text, kein Muster', arten(eintrag('Neu: Was? (Ja+Nein)', 306)) === '' && arten(eintrag('Neu: Wa (JaaNein)', 306)) === 'titel')
  pruefe('Ein eigener längerer Name verdeckt den eigenen kürzeren nicht', arten(eintrag('Gaiden Zero', 307)) === '')
  pruefe('Fremder Name, der nur überlappt, verdeckt nicht', arten(eintrag('Dragon Ball ist rund', 193)) === '', meldung(eintrag('Dragon Ball ist rund', 193)))
  pruefe('Der längste verdeckende Name wird genannt', meldung(eintrag('Beyblade X Turbo startet', 300)).includes('„Beyblade X Turbo“'), meldung(eintrag('Beyblade X Turbo startet', 300)))
  pruefe('Kennung 1 ist die eigene, nicht die AniList-Kennung 1', arten(eintrag('Erster Titel', 1)) === '')
  pruefe('t=0 ist keine eigene Kennung', arten(eintrag('Dragon Ball', 0)) === 'kennung')
  pruefe('Meldung zur falschen Kennung nennt den Grund', meldung(eintrag('x', 223)) === 'x: Link t=223 ist keine eigene Kennung aus data/kennungen.json (AniList-Kennung?)', meldung(eintrag('x', 223)))
  pruefe('Meldung ohne Titel im Bestand', meldung(eintrag('x', 500)) === 'x: Link t=500 trifft keinen Titel im Bestand', meldung(eintrag('x', 500)))
}

function auswahl(): void {
  const roh = linkEintrag('a', { text: 'Neu', untertitel: 'bei Dragon Ball', link: '#/datenbank?t=193', linkGrund: 'g', highlight: true })
  pruefe('linkEintrag: Text und Untertitel, Link und Grund', roh.text === 'Neu | bei Dragon Ball' && roh.link === '#/datenbank?t=193' && roh.linkGrund === 'g' && roh.name === 'a', roh)
  const leer = linkEintrag('b', { link: 5 })
  pruefe('linkEintrag: fehlende und fremde Feldtypen', leer.text === ' | ' && leer.link === undefined && leer.linkGrund === undefined, leer)
  const befunde = linkBefunde([eintrag('x', 223, 'falsch-alt'), eintrag('x', 193, 'titel-alt'), eintrag('x', 193, 'titel-neu'), eintrag('x', 500, 'bestand-alt')], TITEL, KENNUNGEN)
  const { rot, warnung } = teileBefunde(befunde, new Set(['titel-neu']))
  pruefe('Rot: falsche Kennung immer, Titel nur bei neuem Eintrag', rot.map((b) => b.name).join() === 'falsch-alt,titel-neu', rot)
  pruefe('Warnung: der Rest der Bestandsbefunde', warnung.map((b) => b.name).join() === 'titel-alt,bestand-alt', warnung)
}

kennungen()
namen()
raender()
auswahl()
if (fehler > 0) process.exit(1)
