/**
 * Zusicherungen zum Lückenschluss der Folgennummer einer TV-Sendung (`lueckeSchliessen`, `lib/tv-termine.ts`, aufgerufen in `sendungenAnhaengen`;
 * Mängelart `tv-sichtung-ohne-folge`, Eyeshield 21: „Mit Kampf zum Höllenaufstieg“ gegen ADN „Mit Kampfgeist zum Höllenaufstieg“, Folge 91 zwischen 90 und 92).
 * Erfundene Titel ab 900000, keine echten Dateien; das Soll ist von Hand gerechnet.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-tv-luecke.ts`
 */
import type { Release } from '../shared/types.ts'
import { letzteGesichtete, lueckeSchliessen, sendungenAnhaengen, type WikiListen } from './lib/tv-termine.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const folge = (nr: number, dt: string) => ({ nr, dt })
const T = 900201
const sendung = (folgeTitel: string, std: number) => ({ titleId: T, titel: `Reihe ${T}`, folge: folgeTitel, sender: 'ProSieben MAXX', start: `2026-09-20T${String(std).padStart(2, '0')}:10:00+02:00`, ende: `2026-09-20T${String(std).padStart(2, '0')}:30:00+02:00`, gesehenAm: '2026-09-19' })
const termin = { titleId: T, platform: 'tv', sender: 'ProSieben MAXX', slug: `t-${T}`, schedule: { firstEpisodeDate: '2026-09-01' } } as unknown as Release

/** Die Nummern der Sendungen in Sendereihenfolge, über den echten Aufrufer `sendungenAnhaengen`. */
function nummern(folgen: string[], wiki: WikiListen): (number | undefined)[] {
  const r = { ...termin } as Release
  sendungenAnhaengen([r], folgen.map((f, i) => sendung(f, 6 + i)), '2026-01-01', wiki)
  return folgen.map((f) => r.sendungen?.find((s) => s.folge === f)?.nr)
}
const wiki = (adn: { nr: number; dt: string }[]): WikiListen => ({
  [T]: { seite: 'T', folgen: [folge(1, 'Ein erster Anfang hier'), folge(2, 'Das zweite Ziel erreicht'), folge(4, 'Der vierte Schlussakkord'), folge(5, 'Das fünfte Abenteuer')], adn },
})
const REIHE = ['Das zweite Ziel erreicht', 'Mit Kampf zum Höllenaufstieg', 'Der vierte Schlussakkord']
const ADN3 = [folge(3, 'Mit Kampfgeist zum Höllenaufstieg')]

console.log('\nLückenschluss über den echten Aufrufer')
pruefe('Kernfall: zwischen 2 und 4, ADN-Titel an Nummer 3 ähnlich → Folge 3', nummern(REIHE, wiki(ADN3)).join() === '2,3,4', nummern(REIHE, wiki(ADN3)))
pruefe('ohne Titel an Nummer 3 in irgendeiner Liste bleibt die Sendung ohne Nummer', nummern(REIHE, wiki([])).join() === '2,,4')
pruefe('anderer Titel an Nummer 3 (über 20 % Abstand) → keine Nummer', nummern(REIHE, wiki([folge(3, 'Völlig anderer Titel hier')])).join() === '2,,4')
pruefe('Nachbarn mit Abstand 3 (zwei Folgen dazwischen) → keine Nummer', nummern(['Das zweite Ziel erreicht', 'Mit Kampf zum Höllenaufstieg', 'Das fünfte Abenteuer'], wiki(ADN3)).join() === '2,,5')
pruefe('Sendung am Anfang (kein Vorgänger) → keine Nummer', nummern(['Mit Kampf zum Höllenaufstieg', 'Der vierte Schlussakkord'], wiki(ADN3)).join() === ',4')
pruefe('Sendung am Ende (kein Nachfolger) → keine Nummer', nummern(['Das zweite Ziel erreicht', 'Mit Kampf zum Höllenaufstieg'], wiki(ADN3)).join() === '2,')
pruefe('Vorgänger ohne Nummer → keine Nummer', nummern(['Etwas ganz Unbekanntes', 'Mit Kampf zum Höllenaufstieg', 'Der vierte Schlussakkord'], wiki(ADN3)).join() === ',,4')
pruefe('Eingabe in falscher Reihenfolge: die Nachbarn zählen nach Sendezeit (Lücke wird trotzdem geschlossen)', (() => {
  const r = { ...termin } as Release
  sendungenAnhaengen([r], [...REIHE].reverse().map((f, i) => sendung(f, 9 - i)), '2026-01-01', wiki(ADN3))
  return REIHE.map((f) => r.sendungen?.find((s) => s.folge === f)?.nr).join()
})() === '2,3,4')
pruefe('ohne Liste des Titels bleibt alles wie bisher', (() => { const r = { ...termin } as Release; sendungenAnhaengen([r], REIHE.map((f, i) => sendung(f, 6 + i)), '2026-01-01', {}); return r.sendungen?.every((s) => s.nr === undefined) })() === true)

console.log('\nlueckeSchliessen: Grenzen')
const basis = 'abcdefghijklmnopqrst'
const nr = (n: number | undefined, f: string) => ({ folge: f, ...(n === undefined ? {} : { nr: n }) })
const um = (f: string, zeichen: number) => 'x'.repeat(zeichen) + f.slice(zeichen)
const lang = (sendungTitel: string, dt = basis, n = 3): (number | undefined)[] =>
  lueckeSchliessen([nr(2, 'Zwei'), nr(undefined, sendungTitel), nr(4, 'Vier')], { seite: 'T', folgen: [], adn: [folge(n, dt)] }).map((s) => s.nr)
pruefe('Grenze: genau 20 % des längeren Kerns (4 von 20) gelten', lang(um(basis, 4)).join() === '2,3,4', lang(um(basis, 4)))
pruefe('Grenze: knapp darüber (5 von 20) gilt nicht', lang(um(basis, 5)).join() === '2,,4', lang(um(basis, 5)))
pruefe('Grenze bemisst sich am längeren Kern: 5 Zeichen mehr bei 25 Zeichen (20 %) gelten', lang('xxxxx' + basis).join() === '2,3,4', lang('xxxxx' + basis))
pruefe('Grenze am längeren Kern: 6 Zeichen mehr bei 26 Zeichen (23 % > 20 %) gelten nicht', lang('xxxxxx' + basis).join() === '2,,4', lang('xxxxxx' + basis))
pruefe('Grenze am längeren Kern, Titel der Liste länger: 5 Zeichen mehr bei 25 Zeichen gelten', lang(basis, 'xxxxx' + basis).join() === '2,3,4', lang(basis, 'xxxxx' + basis))
pruefe('Titel der Liste länger, 6 Zeichen mehr bei 26 Zeichen gelten nicht', lang(basis, 'xxxxxx' + basis).join() === '2,,4')
pruefe('Kern unter 10 Zeichen gilt nicht, auch bei einem Zeichen Abstand', lang('abcdefghx', 'abcdefghi').join() === '2,,4')
pruefe('Kern der Sendung 9, der der Liste 10 Zeichen: der kürzere entscheidet, keine Nummer', lang('abcdefghi', 'abcdefghij').join() === '2,,4')
pruefe('Kern der Sendung 10, der der Liste 9 Zeichen: der kürzere entscheidet, keine Nummer', lang('abcdefghij', 'abcdefghi').join() === '2,,4')
pruefe('Sendung mit eigener Nummer behält sie, auch wenn die Lücke passt', lueckeSchliessen([nr(2, 'Zwei'), nr(9, basis), nr(4, 'Vier')], { seite: 'T', folgen: [], adn: [folge(3, basis)] }).map((s) => s.nr).join() === '2,9,4')
pruefe('Sendung ohne Folgentitel bleibt ohne Nummer', lueckeSchliessen<{ folge?: string; nr?: number }>([nr(2, 'Zwei'), {}, nr(4, 'Vier')], { seite: 'T', folgen: [], adn: [folge(3, basis)] }).map((s) => s.nr).join() === '2,,4')
pruefe('Liste mit Adresse (RTL+) zählt nicht relativ: Nummer 3 steht dort als 3', lueckeSchliessen([nr(2, 'Zwei'), nr(undefined, basis), nr(4, 'Vier')], { seite: 'T', url: 'u', folgen: [folge(3, basis), folge(5, 'Ein ganz anderer langer Titel')] }).map((s) => s.nr).join() === '2,3,4')
pruefe('Kern ab 10 Zeichen gilt bei einem Zeichen Abstand', lang('abcdefghix', 'abcdefghij').join() === '2,3,4')
pruefe('anderes Zählwort am Ende („Teil 1“ gegen „Teil 2“) gilt nicht', lang('Der lange Weg Teil 1', 'Der lange Weg Teil 2').join() === '2,,4')
pruefe('Nummer 3 doppelt in der Liste gilt nicht (nicht eindeutig)', lueckeSchliessen([nr(2, 'Zwei'), nr(undefined, basis), nr(4, 'Vier')], { seite: 'T', folgen: [], adn: [folge(3, basis), folge(3, basis)] }).map((s) => s.nr).join() === '2,,4')
pruefe('Nummer 3 schon an einer anderen Folge vergeben: keine zweite Folge 3', lueckeSchliessen([nr(2, 'Zwei'), nr(undefined, basis), nr(4, 'Vier'), nr(3, 'Eine andere Folge')], { seite: 'T', folgen: [], adn: [folge(3, basis)] }).map((s) => s.nr).join() === '2,,4,3')
pruefe('Ersatzliste statt ADN trägt die Lücke ebenso', lueckeSchliessen([nr(2, 'Zwei'), nr(undefined, basis), nr(4, 'Vier')], { seite: 'T', folgen: [], ersatz: [folge(3, basis)] }).map((s) => s.nr).join() === '2,3,4')
pruefe('führende Liste trägt die Lücke (Wikipedia zählt relativ: erste Folge 11 ist Nummer 1)', lueckeSchliessen([nr(2, 'Zwei'), nr(undefined, basis), nr(4, 'Vier')], { seite: 'T', folgen: [folge(11, 'Eins'), folge(13, basis)] }).map((s) => s.nr).join() === '2,3,4')
pruefe('ohne Liste: Eingabe unverändert', lueckeSchliessen([nr(undefined, basis)], undefined).length === 1)

console.log('\nAnschluss am Listenende (13.12.2026, Beyblade X: RTL+ bis 127, am 12.12. eine Woche nach 127 ein Titel, den keine Liste kennt)')
const NAMEN = ['Der Anfang vom Ende', 'Zwei Wege zum Ziel', 'Drittes Rad am Wagen', 'Vierter Gang voraus', 'Fünfte Kolonne marschiert', 'Sechstes Gefühl erwacht']
const folgenListe = (bis: number) => NAMEN.slice(0, bis).map((dt, k) => folge(k + 1, dt))
const UNBEKANNT = 'Ein Titel ohne jede Liste'
const UNBEKANNT_2 = 'Noch ein Titel ohne Liste'
const rtl = (bis: number): WikiListen => ({ [T]: { seite: 'T', url: 'u', folgen: folgenListe(bis) } })
/** Nummern der Sendungen am Tag `tag` (je Stunde eine), über den echten Aufrufer; `observed` ist die Sichtung des Termins vor dem Fenster. */
function anschluss(titel: string[], wikiListe: WikiListen, observed?: Record<number, string>, tage: string | string[] = '2026-09-20'): (number | undefined)[] {
  const r = { ...termin, schedule: { firstEpisodeDate: '2026-09-01', ...(observed ? { observed } : {}) } } as unknown as Release
  const sd = titel.map((f, i) => ({ ...sendung(f, 6 + i), start: `${[tage].flat()[i] ?? [tage].flat()[0]}T${String(6 + i).padStart(2, '0')}:10:00+02:00`, ende: `${[tage].flat()[i] ?? [tage].flat()[0]}T${String(6 + i).padStart(2, '0')}:30:00+02:00` }))
  sendungenAnhaengen([r], sd, '2026-01-01', wikiListe)
  return titel.map((f) => r.sendungen?.find((s) => s.folge === f)?.nr)
}
const L5 = [NAMEN[2]!, NAMEN[3]!, NAMEN[4]!]
pruefe('Kernfall: nach 3, 4, 5 ein unbekannter Titel, alle Listen enden bei 5 → Folge 6', anschluss([...L5, UNBEKANNT], rtl(5)).join() === '3,4,5,6', anschluss([...L5, UNBEKANNT], rtl(5)))
pruefe('Liste reicht über den Vorgänger hinaus (6 Folgen, 5 gesichtet): keine Nummer', anschluss([...L5, UNBEKANNT], rtl(6)).join() === '3,4,5,')
pruefe('nur zwei aufsteigende Vorgänger: keine Nummer', anschluss([NAMEN[3]!, NAMEN[4]!, UNBEKANNT], rtl(5)).join() === '4,5,')
pruefe('Vorgänger mit Lücke (2, 4, 5): keine Nummer', anschluss([NAMEN[1]!, NAMEN[3]!, NAMEN[4]!, UNBEKANNT], rtl(5)).join() === '2,4,5,')
pruefe('Vorgänger absteigend (5, 4, 3): keine Nummer', anschluss([NAMEN[4]!, NAMEN[3]!, NAMEN[2]!, UNBEKANNT], rtl(5)).join() === '5,4,3,')
pruefe('zweiter unbekannter Titel in Folge bleibt ohne Nummer', anschluss([...L5, UNBEKANNT, UNBEKANNT_2], rtl(5)).join() === '3,4,5,6,')
pruefe('Wikipedia-Liste zählt relativ (erste Folge 11): Ende bei 15 ist Nummer 5', anschluss([...L5, UNBEKANNT], { [T]: { seite: 'T', folgen: folgenListe(5).map((f) => folge(f.nr + 10, f.dt)) } }).join() === '3,4,5,6')
pruefe('aniSearch-Ersatz reicht weiter (7): schaltet die Regel ab', anschluss([...L5, UNBEKANNT], { [T]: { seite: 'T', url: 'u', folgen: folgenListe(5), ersatz: [folge(7, 'Siebter Himmel der Listen')] } }).join() === '3,4,5,')
pruefe('ADN-Liste reicht weiter (7): schaltet die Regel ab', anschluss([...L5, UNBEKANNT], { [T]: { seite: 'T', url: 'u', folgen: folgenListe(5), adn: [folge(7, 'Siebter Himmel der Listen')] } }).join() === '3,4,5,')
pruefe('Ersatzliste, die bei 5 endet, schaltet nicht ab', anschluss([...L5, UNBEKANNT], { [T]: { seite: 'T', url: 'u', folgen: folgenListe(5), ersatz: [folge(5, 'Anderer Titel für Fünf')] } }).join() === '3,4,5,6')
const SICHT = { 3: '2026-09-10', 4: '2026-09-11', 5: '2026-09-12' }
pruefe('Fenster: einzige Sendung, drei gesichtete Folgen davor (observed) → Folge 6', anschluss([UNBEKANNT], rtl(5), SICHT).join() === '6', anschluss([UNBEKANNT], rtl(5), SICHT))
pruefe('Fenster: Sichtung mit Lücke (3, 4, 6) → keine Nummer', anschluss([UNBEKANNT], rtl(6), { 3: '2026-09-10', 4: '2026-09-11', 6: '2026-09-12' }).join() === '')
pruefe('Fenster: Folge 5 am Tag der Sendung gilt nicht als davor (nur 3, 4 davor)', anschluss([UNBEKANNT], rtl(5), { ...SICHT, 5: '2026-09-20' }).join() === '')
pruefe('Fenster: Folge 5 einen Tag vor der Sendung zählt', anschluss([UNBEKANNT], rtl(5), { ...SICHT, 5: '2026-09-19' }).join() === '6')
pruefe('Fenster: nur zwei gesichtete Folgen davor → keine Nummer', anschluss([UNBEKANNT], rtl(5), { 4: '2026-09-11', 5: '2026-09-12' }).join() === '')
pruefe('Fenster: Sichtung nach Tag geordnet, nicht nach Nummer (3 am 12.09., 4 am 11.09., 5 am 10.09.) → keine Nummer', anschluss([UNBEKANNT], rtl(5), { 3: '2026-09-12', 4: '2026-09-11', 5: '2026-09-10' }).join() === '')
pruefe('Fenster: Sichtungen vom selben Tag nach Nummer geordnet (3, 4, 5 alle am 12.09.) → Folge 6', anschluss([UNBEKANNT], rtl(5), { 5: '2026-09-12', 3: '2026-09-12', 4: '2026-09-12' }).join() === '6')
pruefe('Fenster: mit zwei Vorgängern im Fenster zählt der dritte aus der Sichtung (2 und 3 vorher, 4 und 5 im Fenster, dann unbekannt)', anschluss([NAMEN[3]!, NAMEN[4]!, UNBEKANNT], rtl(5), { 2: '2026-09-10', 3: '2026-09-11' }).join() === '4,5,6')
pruefe('Nummer 6 schon an einer anderen Sendung vergeben: keine zweite 6', lueckeSchliessen([nr(6, 'Frühere Sendung'), nr(3, 'a'), nr(4, 'b'), nr(5, 'c'), nr(undefined, basis)], { seite: 'T', url: 'u', folgen: folgenListe(5) }).map((s) => s.nr).join() === '6,3,4,5,')
pruefe('Sendung ohne Folgentitel bekommt keinen Anschluss', lueckeSchliessen<{ folge?: string; nr?: number }>([nr(3, 'a'), nr(4, 'b'), nr(5, 'c'), {}], { seite: 'T', url: 'u', folgen: folgenListe(5) }).map((s) => s.nr).join() === '3,4,5,')
pruefe('Liste fehlt (undefined): Anschluss gilt nicht', lueckeSchliessen([nr(3, 'a'), nr(4, 'b'), nr(5, 'c'), nr(undefined, basis)], undefined).map((s) => s.nr).join() === '3,4,5,')
pruefe('lückenhafte Liste mit Titeln auch bei 3 (kein Nachfolger): bestehende Regel bleibt, hier kein Anschluss', anschluss(['Das zweite Ziel erreicht', 'Mit Kampf zum Höllenaufstieg'], wiki(ADN3)).join() === '2,')
pruefe('Fenster: Liste endet bei 4, gesichtet ist 3, 4, 5 (Liste hinkt hinter der Sichtung): keine Nummer', anschluss([UNBEKANNT], rtl(4), SICHT).join() === '')
pruefe('Fenster: mehr als drei gesichtete Folgen (1 bis 5): die letzten drei zählen → Folge 6', anschluss([UNBEKANNT], rtl(5), { 1: '2026-09-08', 2: '2026-09-09', ...SICHT }).join() === '6')
pruefe('Fenster: der erste Sendetag des Fensters entscheidet, nicht der letzte (5 am 20.09., Sendungen am 19. und 21.09.)', anschluss([UNBEKANNT, 'Und noch ein Titel ohne Liste'], rtl(5), { 3: '2026-09-10', 4: '2026-09-11', 5: '2026-09-20' }, ['2026-09-19', '2026-09-21']).join() === ',')
pruefe('letzteGesichtete: leer ohne Tag und ohne Sichtung', letzteGesichtete(undefined, '2026-09-20').length === 0 && letzteGesichtete(SICHT, undefined).length === 0)

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nalle Zusicherungen erfüllt')
