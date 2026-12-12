/**
 * Zusicherungen zum Lückenschluss der Folgennummer einer TV-Sendung (`lueckeSchliessen`, `lib/tv-termine.ts`, aufgerufen in `sendungenAnhaengen`;
 * Mängelart `tv-sichtung-ohne-folge`, Eyeshield 21: „Mit Kampf zum Höllenaufstieg“ gegen ADN „Mit Kampfgeist zum Höllenaufstieg“, Folge 91 zwischen 90 und 92).
 * Erfundene Titel ab 900000, keine echten Dateien; das Soll ist von Hand gerechnet.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-tv-luecke.ts`
 */
import type { Release } from '../shared/types.ts'
import { lueckeSchliessen, sendungenAnhaengen, type WikiListen } from './lib/tv-termine.ts'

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

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nalle Zusicherungen erfüllt')
