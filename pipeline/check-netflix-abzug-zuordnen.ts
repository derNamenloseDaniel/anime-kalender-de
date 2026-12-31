/**
 * Zusicherungen zum Zuordner der Netflix-Abzüge (`lib/netflix-abzug-zuordnen.ts`, `-bestand.ts`, `-ertrag.ts`; Issue 8582) an nachgebauten
 * Abzügen (`fixtures/netflix-abzug.ts`): Pettersson und Findus, Miraculous mit geteilten Staffeln, gleich lange Staffeln, gleiche Folgentitel,
 * fehlende Überschrift, widersprüchliche Zeichen. Eine falsche Staffel ist schlimmer als eine offene: Jeder Fall nennt auch, was offen bleibt.
 *
 * Aufruf: `npx tsx pipeline/check-netflix-abzug-zuordnen.ts` (Teil von `npm run check:logic`)
 */
import { abzugMangel, abzugVollstaendig, gleicherAbzug, mischeAbzug, ohneBeiwerk, passendGemacht, type NetflixAbzug } from '../shared/netflix-abzug.ts'
import { abzug, DEUTSCH, MIRACULOUS, MIRACULOUS_UNSERE, PETTERSSON, PETTERSSON_CARTOON, staffel, unsere } from './fixtures/netflix-abzug.ts'
import { leseBeschriftung, ordneAbzugZu, ordneFolgen, type StaffelUrteil, type UnsereStaffel } from './lib/netflix-abzug-zuordnen.ts'
import { baueStaffelsuche, type AbzugBestand } from './lib/netflix-abzug-bestand.ts'
import { abzugText, ersetzeAbzugEintraege, listenMaengel, verschiebeAbgewiesene, werteAbzuegeAus } from './lib/netflix-abzug-ertrag.ts'

let verletzt = 0
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  const [i, s] = [JSON.stringify(ist), JSON.stringify(soll)]
  if (i !== s) verletzt++
  console.log(i === s ? `  ✓ ${was}` : `  ✖ ${was}: ${i} statt ${s}`)
}
/** Je `seasonId` „Titel/Staffel“ oder „offen“. */
const kurz = (urteile: StaffelUrteil[]) => Object.fromEntries(urteile.map((u) => [u.seasonId, u.art === 'offen' ? 'offen' : `${u.titelId}/${u.staffel}`]))
const nummern = (urteile: StaffelUrteil[], seasonId: string) => urteile.flatMap((u) => (u.art === 'zugeordnet' && u.seasonId === seasonId ? [u.folgen.map((f) => f.unsere.join('+') || '-').join(' ')] : []))[0]
const zeichen = (urteile: StaffelUrteil[], seasonId: string) => urteile.flatMap((u) => (u.art === 'zugeordnet' && u.seasonId === seasonId ? [u.zeichen.join('+')] : []))[0]
const grund = (urteile: StaffelUrteil[], seasonId: string) => urteile.flatMap((u) => (u.art === 'offen' && u.seasonId === seasonId ? [u.grund] : []))[0] ?? ''
const unsereStaffelnZu = (a: NetflixAbzug, b: AbzugBestand) => baueStaffelsuche(b)(a)
const LEER: AbzugBestand = { titles: [], cartoons: [], reihen: {}, folgenVon: () => [], cartoonFolgen: {} }

console.log('Die Form des Abzugs')
{
  const a = { ...PETTERSSON(), titelId: 7, version: '1', am: '2026-12-28T10:00:00Z' }
  gleich('kein Mangel', abzugMangel(a), null)
  const spaeter = { ...a, version: '2', am: '2026-12-29T10:00:00Z', staffeln: a.staffeln.map((s) => ({ ...s, am: '2026-12-29T10:00:00Z' })) }
  gleich('Zeitpunkt und Version zählen nicht, alles andere schon', [gleicherAbzug(a, spaeter), gleicherAbzug(a, { ...a, titelId: 8 }), gleicherAbzug(a, { ...a, menueLaenge: 3 })], [true, false, false])
  const gemischt = mischeAbzug(a, { ...a, titelId: null, staffeln: [] }, 'jetzt')
  gleich('unsere Kennung bleibt, wo die neue Meldung keine nennt', [gemischt.titelId, gemischt.staffel, gemischt.am, gemischt.staffeln.length], [7, null, 'jetzt', 2])
  const bytes = new TextEncoder().encode(JSON.stringify(a)).length
  gleich('gekürzt wird erst über der Grenze', [passendGemacht(a, bytes) === a, passendGemacht(a, bytes - 1).gekuerzt], [true, true])
  const f = { ...a.staffeln[0]!.folgen[0]!, vorhanden: 'nein' as const }
  gleich('ohne Beiwerk: Kennung, Nummer, Titel, Sperre, Ton', ohneBeiwerk({ ...a, staffeln: [{ ...a.staffeln[0]!, folgen: [f] }] }).staffeln[0]!.folgen, [{ id: f.id, nr: 1, titel: f.titel, vorhanden: 'nein', sprachen: DEUTSCH, ton: 'gemessen' }])
}

console.log('Vollständig: erst dann verlässt der Titel die Prüfliste')
{
  const a = PETTERSSON()
  const [eine, andere] = a.staffeln as [NetflixAbzug['staffeln'][number], NetflixAbzug['staffeln'][number]]
  const mitErster = (mehr: Partial<(typeof eine)['folgen'][number]>) => ({ ...a, staffeln: [{ ...eine, folgen: [{ ...eine.folgen[0]!, ...mehr }, ...eine.folgen.slice(1)] }, andere] })
  gleich('beide Staffeln mit Ton', abzugVollstaendig(a), true)
  gleich('eine Staffel oder eine Folge fehlt', [abzugVollstaendig({ ...a, staffeln: [eine] }), abzugVollstaendig({ ...a, staffeln: [eine, { ...andere, folgen: andere.folgen.slice(1) }] })], [false, false])
  gleich('eine Folge ohne Ton; gesperrt zählt sie nicht', [abzugVollstaendig(mitErster({ sprachen: null, ton: null })), abzugVollstaendig(mitErster({ sprachen: null, ton: null, vorhanden: 'nein' }))], [false, true])
  gleich('das Menü ist nur zum Teil gelesen', abzugVollstaendig({ ...a, menueLaenge: 3 }), false)
  gleich('ohne Menü genügt der Ton', abzugVollstaendig({ ...a, menue: [], menueLaenge: 0, staffeln: [eine] }), true)
}

console.log('Beschriftung lesen')
for (const [text, nr, teil] of [
  ['Pettersson und Findus, Staffel 1  (13 Folgen)', 1, null],
  ['Staffel 2: Teil 1', 2, 1],
  ['Staffel 5 Part 2', 5, 2],
  ['Teil 3  (8 Folgen)', 3, null],
  ['Unicorn Academy: Kapitel 12', 12, null],
  ['St. 3', 3, null],
  ['Season 4', 4, null],
  ['PHASE 2–3  (11 Folgen)', null, null],
  ['Staffel 1 und Staffel 2', null, null],
  ['PHASE 2–3, Phase 4', null, null],
  ['Golden Wind', null, null],
  ['Golden Wind (39 Folgen)', null, null],
  ['Bestaffel 7', null, null],
  [null, null, null],
] as const) gleich(`„${text}“`, leseBeschriftung(text), { nr, teil })

console.log('Pettersson und Findus: zwei Staffeln zu 13 Folgen, von uns nur die Folgenzahlen')
{
  const bestand = { ...LEER, cartoons: [{ ...PETTERSSON_CARTOON, id: -1, streams: [] }, PETTERSSON_CARTOON, { ...PETTERSSON_CARTOON, id: -2, streams: [{ url: 'https://www.netflix.com/title/802277' }] }] }
  const wir = unsereStaffelnZu(PETTERSSON(), bestand)
  gleich('unsere Staffeln: durchgezählt aus den Folgenzahlen', wir.map((u) => [u.titelId, u.nr, u.anzahl, u.folgen[0]?.nr, u.folgen.at(-1)?.nr]), [[-65740, 1, 13, 1, 13], [-65740, 2, 13, 14, 26], [-65740, 3, 26, 27, 52]])
  const u = ordneAbzugZu(PETTERSSON(), wir)
  gleich('beide Staffeln über die Überschrift, trotz verkehrter Ladereihenfolge', kurz(u), { 1: '-65740/1', 2: '-65740/2' })
  gleich('Staffel 2 beginnt bei unserer 14', nummern(u, '2'), '14 15 16 17 18 19 20 21 22 23 24 25 26')
  const ohne = ordneAbzugZu(PETTERSSON(false), wir)
  gleich('ohne Überschrift bleiben beide offen', kurz(ohne), { 1: 'offen', 2: 'offen' })
  gleich('mit Grund', grund(ohne, '1'), 'keine Folgentitel von uns, keine Überschrift')
}

console.log('Miraculous: geteilte Staffeln')
{
  const u = ordneAbzugZu(MIRACULOUS(), MIRACULOUS_UNSERE)
  gleich('jeder Teil an seiner Staffel, Staffel 5 offen', kurz(u), { 11: '10011124/1', 22: '10013153/2', 23: '10013153/2', 31: '10014481/3', 32: '10014481/3', 41: '10016892/4', 51: 'offen', 52: 'offen' })
  gleich('Teil 2 zählt bei uns weiter, die umbenannte Folge füllt die Lücke', [nummern(u, '22'), nummern(u, '23')], ['1 2 3', '4 5 6'])
  gleich('Teil 2, der bei Netflix weiterzählt', nummern(u, '32'), '3 4 5')
  gleich('andere Reihenfolge: nur Titeltreffer, keine geratene Nummer', nummern(u, '41'), '2 1 - 4')
  gleich('Staffel 5 führen wir nicht', grund(u, '51'), 'zu wenige eindeutige Folgentitel, „Staffel 5 Part 1“ führen wir nicht')
  const ohneTitel = MIRACULOUS()
  for (const s of ohneTitel.staffeln) for (const f of s.folgen) f.titel = null
  gleich('ohne Folgentitel: Staffel 1 über die Beschriftung, Staffeln ohne Weg an der Adresse bleiben offen', kurz(ordneAbzugZu(ohneTitel, MIRACULOUS_UNSERE)), { 11: '10011124/1', 22: 'offen', 23: 'offen', 31: 'offen', 32: 'offen', 41: 'offen', 51: 'offen', 52: 'offen' })
  const amOrt = ordneAbzugZu(ohneTitel, MIRACULOUS_UNSERE.map((x) => ({ ...x, nurReihe: undefined })))
  gleich('stehen sie an der Adresse, setzt die Beschriftung die Teile zusammen', [kurz(amOrt)[22], kurz(amOrt)[23], nummern(amOrt, '22'), nummern(amOrt, '23')], ['10013153/2', '10013153/2', '1 2 3', '4 5 6'])
}

console.log('Zwei Staffeln gleicher Länge')
const zwoelf = (vor: string) => Array.from({ length: 12 }, (_, i) => `${vor} ${'abcdefghijkl'[i]}`)
const MENUE2: [string, number][] = [['Staffel 1 (12 Folgen)', 12], ['Staffel 2 (12 Folgen)', 12]]
{
  const wir = [unsere(900001, 1, zwoelf('Aufbruch')), unsere(900002, 2, zwoelf('Heimkehr'))]
  const mitTitel = (a: string | null, b: string | null) => abzug('900', MENUE2, [staffel('8', a, zwoelf('Heimkehr')), staffel('7', b, zwoelf('Aufbruch'))])
  gleich('die Folgentitel trennen sie, auch ohne Überschrift', kurz(ordneAbzugZu(mitTitel(null, null), wir)), { 7: '900001/1', 8: '900002/2' })
  gleich('alle drei Zeichen einig', zeichen(ordneAbzugZu(mitTitel('Staffel 2', 'Staffel 1'), wir), '8'), 'folgentitel+beschriftung+position')
  const vertauscht = ordneAbzugZu(mitTitel('Staffel 1', 'Staffel 2'), wir)
  gleich('widersprechen sich Titel und Überschrift, bleiben beide offen', kurz(vertauscht), { 7: 'offen', 8: 'offen' })
  gleich('der Grund nennt beide Zeichen', grund(vertauscht, '8'), 'Widerspruch: folgentitel sagt 900002 Staffel 2, beschriftung sagt 900001 Staffel 1, position sagt 900001 Staffel 1')
  const stumm = (s: string | null) => abzug('900', MENUE2, [staffel('7', s, zwoelf('Unbekannt')), staffel('8', null, zwoelf('Fremd'))])
  gleich('nur eine Überschrift: die andere Staffel wird nicht über den Rest geraten', kurz(ordneAbzugZu(stumm('Staffel 2'), wir)), { 7: '900002/2', 8: 'offen' })
  gleich('Titel, die wir anders führen, ändern daran nichts: Folgen der Reihe nach', nummern(ordneAbzugZu(stumm('Staffel 2'), wir), '7'), '1 2 3 4 5 6 7 8 9 10 11 12')
}

console.log('Gleiche Folgentitel in zwei Staffeln')
{
  const teile = ['Teil 1', 'Teil 2', 'Teil 3']
  const menue: [string, number][] = [['Staffel 1 (3 Folgen)', 3], ['Staffel 2 (3 Folgen)', 3]]
  const a = abzug('901', menue, [staffel('1', null, teile), staffel('2', null, teile)])
  gleich('bei uns in beiden Listen: offen', kurz(ordneAbzugZu(a, [unsere(900001, 1, teile), unsere(900002, 2, teile)])), { 1: 'offen', 2: 'offen' })
  gleich('bei uns nur in einer Liste: ebenfalls offen, nicht zweimal Staffel 1', kurz(ordneAbzugZu(a, [unsere(900001, 1, teile), unsere(900002, 2, [null, null, null])])), { 1: 'offen', 2: 'offen' })
  const benannt = abzug('901', menue, [staffel('1', 'Staffel 1', teile), staffel('2', 'Staffel 2', teile)])
  const u = ordneAbzugZu(benannt, [unsere(900001, 1, teile), unsere(900002, 2, teile)])
  gleich('mit Überschrift: jede an ihrer Staffel, Folgen über den Titel', [kurz(u), nummern(u, '2')], [{ 1: '900001/1', 2: '900002/2' }, '1 2 3'])
}

console.log('Ohne Überschrift: Folgenzahl nur zusammen mit dem Menü')
{
  const wir = [unsere(900001, 1, [null, null, null]), unsere(900002, 2, [null, null])]
  const menue: [string, number][] = [['Staffel 1 (3 Folgen)', 3], ['Staffel 2 (2 Folgen)', 2]]
  const lang = staffel('1', null, [null, null, null])
  gleich('jede Länge kommt einmal vor', kurz(ordneAbzugZu(abzug('902', menue, [staffel('2', null, [null, null]), lang]), wir)), { 1: '900001/1', 2: '900002/2' })
  const drei = [...wir, unsere(900003, 3, [null, null, null, null])]
  const menue3 = abzug('902', [...menue, ['Staffel 3 (4 Folgen)', 4]], [staffel('3', null, [null, null, null, null]), staffel('2', null, [null, null]), lang])
  gleich('auch bei drei Staffeln', kurz(ordneAbzugZu(menue3, drei)), { 1: '900001/1', 2: '900002/2', 3: '900003/3' })
  gleich('eine Staffel nicht geladen: nicht über die Folgenzahl', kurz(ordneAbzugZu(abzug('902', menue, [lang]), wir)), { 1: 'offen' })
  gleich('Menü unvollständig gelesen: nicht über die Beschriftung', kurz(ordneAbzugZu(abzug('902', menue, [staffel('1', 'Staffel 1', [null, null, null])], { menueLaenge: 3 }), wir)), { 1: 'offen' })
  gleich('zwei gleich lange geladen, das Menü nennt die Länge einmal: keine von beiden', kurz(ordneAbzugZu(abzug('902', menue, [lang, staffel('2', null, [null, null, null])]), wir)), { 1: 'offen', 2: 'offen' })
  gleich('ohne Menü, aber mit Überschrift: sie zählt', kurz(ordneAbzugZu(abzug('902', [], [staffel('1', 'Staffel 2', [null, null])]), wir)), { 1: '900002/2' })
  gleich('… aber nur mit unserer Folgenzahl', kurz(ordneAbzugZu(abzug('902', [], [staffel('1', 'Staffel 1', [null, null])]), wir)), { 1: 'offen' })
  gleich('zwei Staffeln ohne Menü: ihre Überschriften sind nicht vergleichbar', kurz(ordneAbzugZu(abzug('902', [], [staffel('1', 'Staffel 1', [null, null, null]), staffel('2', 'Staffel 2', [null, null])]), wir)), { 1: 'offen', 2: 'offen' })
  gleich('ein einziger Menüeintrag und ein Special an der Adresse: die Folgenzahl entscheidet nicht', kurz(ordneAbzugZu(abzug('902', [['Die Serie', 3]], [staffel('1', 'Die Serie', [null, null, null])]), [wir[0]!, unsere(900009, null, [null], { beiwerk: true })])), { 1: 'offen' })
  gleich('ohne Menü und mit zwei Staffeln von uns: die Folgenzahl entscheidet nicht', kurz(ordneAbzugZu(abzug('902', [], [lang]), wir)), { 1: 'offen' })
}

console.log('Überschrift und Menü mit verschiedenem Wortlaut')
{
  const wir = [unsere(900001, 1, [null, null]), unsere(900002, 2, [null, null, null, null])]
  const menue: [string, number][] = [['Serie, Staffel 2, Teil 2', 2], ['Serie, Staffel 2, Teil 1', 2], ['Serie, Staffel 1', 2]]
  const u = ordneAbzugZu(abzug('910', menue, [staffel('22', 'Staffel 2: Teil 2', [null, null]), staffel('21', 'Staffel 2: Teil 1', [null, null]), staffel('1', 'Staffel 1', [null, null])]), wir)
  gleich('Nummer und Teil verbinden sie', kurz(u), { 1: '900001/1', 21: '900002/2', 22: '900002/2' })
  gleich('Teil 1 zuerst, auch wenn das Menü rückwärts läuft', [nummern(u, '21'), nummern(u, '22')], ['1 2', '3 4'])
  const doppelt = abzug('910', [['Serie, Staffel 1', 2], ['Bonus, Staffel 1', 2]], [staffel('1', 'Staffel 1', [null, null])])
  gleich('zwei Einträge mit derselben Nummer: keiner', kurz(ordneAbzugZu(doppelt, [unsere(900001, 1, Array(4).fill(null)), wir[1]!])), { 1: 'offen' })
}

console.log('Netflix zählt anders als wir')
{
  const cry = [unsere(1726, 1, Array(4).fill(null)), unsere(900020, 2, Array(3).fill(null), { beginn: '2025' }), unsere(900021, 2, Array(3).fill(null), { beginn: '2026' })]
  const a = abzug('81506915', [['Staffel 1', 3], ['Staffel 2', 3]], [staffel('1', 'Staffel 1', [null, null, null]), staffel('2', 'Staffel 2', [null, null, null])])
  gleich('Devil May Cry [4, 3, 3] gegen [3, 3]: offen', kurz(ordneAbzugZu(a, cry)), { 1: 'offen', 2: 'offen' })
  const vierDrei = abzug('81506915', [['Staffel 1', 4], ['Staffel 2', 3]], [staffel('2', 'Staffel 2', [null, null, null])])
  gleich('zwei Serien von uns heißen Staffel 2 und passen beide: offen', kurz(ordneAbzugZu(vierDrei, cry)), { 2: 'offen' })
  gleich('auch mit nur einer Staffel 2:Staffel 1 passt nicht, also zählt keine Nummer', kurz(ordneAbzugZu(a, cry.slice(0, 2))), { 1: 'offen', 2: 'offen' })
  const wir = [unsere(900001, 1, ['Morgenrot', 'Mittagssonne', 'Abendstern']), unsere(900002, 2, ['Nachtwind', 'Frühnebel', 'Hagelkorn'])]
  const anders = abzug('903', [['Staffel 1', 1], ['Staffel 2', 3], ['Staffel 3', 3]], [staffel('2', 'Staffel 2', ['Morgenrot', 'Mittagssonne', 'Abendstern'])])
  gleich('dann sagt die Beschriftung nichts, die Folgentitel gelten', [kurz(ordneAbzugZu(anders, wir)), zeichen(ordneAbzugZu(anders, wir), '2')], [{ 2: '900001/1' }, 'folgentitel'])
  const ohneZahl = abzug('903', [['Staffel 1', null], ['Staffel 2', 3]], [staffel('2', 'Staffel 2', [null, null, null])])
  gleich('ein Menüeintrag ohne Folgenzahl: nicht vergleichbar', kurz(ordneAbzugZu(ohneZahl, wir)), { 2: 'offen' })
  const namen = abzug('904', [['Phantom Blood (3 Folgen)', 3], ['Golden Wind  (2 Folgen)', 2]], [staffel('9', 'Golden Wind', [null, null])])
  const jojo = [unsere(900002, null, [null, null], { beginn: '2018' }), unsere(900001, null, [null, null, null], { beginn: '2012' })]
  gleich('benannte Staffeln: Position mit der Folgenzahl des ganzen Menüs', [kurz(ordneAbzugZu(namen, jojo)), zeichen(ordneAbzugZu(namen, jojo), '9')], [{ 9: '900002/null' }, 'position'])
  gleich('eine Überschrift, die in keinem Eintrag steht, wählt nicht den einzigen ohne Nummer', grund(ordneAbzugZu(abzug('904', [['Staffel 1', 3], ['Golden Wind', 2]], [staffel('9', 'Diamond', [null, null])]), jojo), '9'), 'keine Folgentitel von uns, „Diamond“ passt nicht sicher zu unserer Zählung')
  gleich('eine Folgenzahl weicht ab: offen', kurz(ordneAbzugZu(namen, [jojo[0]!, { ...jojo[1]!, anzahl: 4 }])), { 9: 'offen' })
  gleich('Erstausstrahlung unbekannt oder doppelt: offen', [null, '2018'].map((beginn) => kurz(ordneAbzugZu(namen, [jojo[0]!, { ...jojo[1]!, beginn }]))[9]), ['offen', 'offen'])
}

console.log('Eine Netflix-Staffel, bei uns zwei Titel (Sword Art Online 81110939: 23 = 12 + 11)')
{
  const eins = unsere(900001, null, ['Morgenrot', 'Mittagssonne', 'Abendstern'], { beginn: '2019-10-13' })
  const zwei = unsere(900002, null, ['Raureif', 'Hagelkorn'], { beginn: '2020-07-12' })
  const TITEL = ['Morgenrot', null, 'Abendstern', 'Raureif', 'Hagelkorn']
  const lauf = (wir: UnsereStaffel[], titel: (string | null)[] = TITEL, ab = 1, mehr: NetflixAbzug['staffeln'] = []) => ordneAbzugZu(abzug('907', [], [staffel('1', null, titel, ab), ...mehr]), wir)
  const je = (u: StaffelUrteil[]) => u.map((x) => (x.art === 'offen' ? 'offen' : `${x.titelId}: ${x.folgen.map((f) => f.unsere.join('+')).join(' ')}`))
  gleich('geteilt, jede Folge mit unserer Nummer', je(lauf([eins, zwei])), ['900001: 1 2 3', '900002: 1 2'])
  gleich('die Reihenfolge kommt aus der Erstausstrahlung, nicht aus unserer Liste', je(lauf([zwei, eins])), ['900001: 1 2 3', '900002: 1 2'])
  gleich('das Zeichen heißt Aufteilung', zeichen(lauf([eins, zwei]), '1'), 'aufteilung')
  gleich('Netflix lädt die Folgen in anderer Reihenfolge: gleiches Ergebnis', je(ordneAbzugZu({ ...abzug('907', [], [staffel('1', null, TITEL)]), staffeln: [{ ...staffel('1', null, TITEL), folgen: staffel('1', null, TITEL).folgen.reverse() }] }, [eins, zwei])), ['900001: 1 2 3', '900002: 1 2'])
  gleich('die Summe stimmt nicht: offen', [je(lauf([eins, { ...zwei, anzahl: 3 }])), je(lauf([{ ...eins, anzahl: null }, zwei]))], [['offen'], ['offen']])
  const ohneZahl = unsere(900005, null, ['Nebelbank', 'Sturmflut'], { beginn: '2020-01-01', anzahl: null })
  const vier = unsere(900002, null, [null, null, 'Raureif', 'Hagelkorn'], { beginn: '2020-07-12' })
  gleich('ein Titel ohne Folgenzahl dazwischen, die übrigen ergeben die Summe: offen', je(lauf([eins, ohneZahl, vier], ['Morgenrot', null, 'Abendstern', 'Nebelbank', 'Sturmflut', 'Raureif', 'Hagelkorn'])), ['offen'])
  gleich('ein Treffer sitzt an anderer Stelle: offen', je(lauf([eins, zwei], ['Morgenrot', null, 'Abendstern', 'Hagelkorn', 'Raureif'])), ['offen'])
  gleich('nur ein Treffer im zweiten Titel: offen', je(lauf([eins, zwei], ['Morgenrot', null, 'Abendstern', 'Raureif', null])), ['offen'])
  gleich('Netflix zählt nicht ab 1: offen', je(lauf([eins, zwei], TITEL, 2)), ['offen'])
  gleich('Erstausstrahlung unbekannt: offen', je(lauf([eins, { ...zwei, beginn: null }])), ['offen'])
  const film = unsere(900004, null, ['Der große Film'], { beginn: '2020-01-01', beiwerk: true })
  gleich('auch ein Film ist getroffen: offen', je(lauf([eins, zwei, film], ['Morgenrot', 'Der große Film', 'Abendstern', 'Raureif', 'Hagelkorn'])), ['offen'])
  const ohneNr = staffel('1', null, TITEL)
  gleich('eine Folge ohne Nummer: offen', je(ordneAbzugZu(abzug('907', [], [{ ...ohneNr, folgen: ohneNr.folgen.map((f, i) => (i === 1 ? { ...f, nr: null } : f)) }]), [eins, zwei])), ['offen'])
  gleich('eine weitere Netflix-Staffel mit eigenem Titel stört nicht', je(lauf([eins, zwei, unsere(900003, null, ['Wetterleuchten', 'Nachtwind'], { beginn: '2021' })], ['Morgenrot', null, 'Abendstern', 'Raureif', 'Hagelkorn'], 1, [staffel('2', null, ['Wetterleuchten', 'Nachtwind'])])), ['900001: 1 2 3', '900002: 1 2', '900003: 1 2'])
  const doppelt = [unsere(900001, 1, ['Morgenrot', 'Mittagssonne', 'Abendstern', 'Nachtwind', 'Windstille']), unsere(900002, 2, ['Raureif', 'Hagelkorn'])]
  const beide = ordneAbzugZu(abzug('907', [['Staffel 1', 5], ['Staffel 2', 2]], [staffel('1', null, ['Morgenrot', 'Mittagssonne', 'Abendstern', 'Nachtwind', 'Windstille', 'Raureif', 'Hagelkorn']), staffel('2', 'Staffel 2', [null, null])]), doppelt)
  gleich('gehört einer der Titel schon zu einer anderen Netflix-Staffel: offen', kurz(beide), { 1: 'offen', 2: '900002/2' })
  const b: AbzugBestand = {
    ...LEER,
    titles: [eins, zwei].map((x) => ({ id: x.titelId, format: 'TV', episodes: x.anzahl, jpStart: x.beginn!, streams: [{ url: 'https://www.netflix.com/title/80000907' }] })),
    folgenVon: (id) => (id === 900001 ? eins : zwei).folgen.map((f): [number, string] => [f.nr, f.titel ?? '']),
  }
  const abz = { 80000907: abzug('80000907', [], [staffel('1', null, TITEL)]) }
  const { liste, eintraege } = werteAbzuegeAus(abz, b)
  gleich('die Liste nennt je Titel seine Folgen und gilt als vollständig', [liste.zugeordnet.map((z) => [z.titelId, z.folgen]), listenMaengel(abz, liste)], [[[900001, 3], [900002, 2]], []])
  gleich('fehlt ein Teil, fällt es auf', listenMaengel(abz, { ...liste, zugeordnet: liste.zugeordnet.slice(1) }), ['Netflix 80000907, Staffel 1: 1-mal in der Liste'])
  gleich('je Titel ein Beleg mit seinen Folgen', Object.values(eintraege).map((e) => [e.titleId, e.folgen.map((f) => f.unsere)]), [[900001, [1, 2, 3]], [900002, [1, 2]]])
}

console.log('Folgentitel: wie viele es braucht')
{
  const wir = [unsere(900001, 1, ['Morgenrot', 'Mittagssonne', 'Abendstern', 'Nachtwind', 'Wetterleuchten']), unsere(900002, 2, ['Frühnebel', 'Hagelkorn', 'Raureif'])]
  const mit = (...titel: string[]) => kurz(ordneAbzugZu(abzug('905', [], [staffel('1', null, titel)]), wir))[1]
  gleich('ein Treffer entscheidet nicht, zwei schon', [mit('Morgenrot', 'Etwas anderes'), mit('Morgenrot', 'Mittagssonne', 'Etwas anderes')], ['offen', '900001/1'])
  gleich('vier von fünf Treffern genügen, drei von vier nicht', [mit('Morgenrot', 'Mittagssonne', 'Abendstern', 'Nachtwind', 'Raureif'), mit('Morgenrot', 'Mittagssonne', 'Abendstern', 'Raureif')], ['900001/1', 'offen'])
  gleich('je ein Treffer in zwei Staffeln: offen mit Zahl je Staffel', grund(ordneAbzugZu(abzug('905', [], [staffel('1', null, ['Morgenrot', 'Raureif'])]), wir), '1'), 'Folgentitel zeigen auf mehrere unserer Staffeln (900001 Staffel 1: 1, 900002 Staffel 2: 1)')
  gleich('„Folge 3“ und kurze Titel tragen nichts', mit('Folge 1', 'Folge 2', 'Ei'), 'offen')
  const zuletzt = kurz(ordneAbzugZu(abzug('905', [], [staffel('1', null, ['Raureif', 'Morgenrot', 'Mittagssonne', 'Abendstern', 'Nachtwind'])]), wir))[1]
  gleich('die Reihenfolge der Treffer ist gleich', zuletzt, '900001/1')
  const zweimal = [unsere(900001, 1, ['Rückblick', 'Morgenrot', 'Rückblick']), wir[1]!]
  gleich('ein Titel, der in derselben Staffel zweimal steht, zählt für sie, aber nicht für eine Folge', [mit('x'), kurz(ordneAbzugZu(abzug('905', [], [staffel('1', null, ['Rückblick', 'Morgenrot'])]), zweimal))[1], nummern(ordneAbzugZu(abzug('905', [], [staffel('1', null, ['Rückblick', 'Morgenrot'])]), zweimal), '1')], ['offen', '900001/1', '1 2'])
  const platz = [unsere(900001, 1, ['Folge 1', 'Folge 2', 'Folge 3']), wir[1]!]
  gleich('auch nicht, wo wir sie so führen', kurz(ordneAbzugZu(abzug('905', [], [staffel('1', null, ['Folge 1', 'Folge 2', 'Folge 3'])]), platz))[1], 'offen')
}

console.log('Genau eine Staffel von uns, und zu viele Folgen')
{
  const eins = [unsere(900021, 1, ['Morgenrot', 'Mittagssonne', 'Abendstern', 'Nachtwind', 'Frühnebel', 'Hagelkorn'])]
  const menue: [string, number][] = [['Staffel 1', 2], ['Staffel 2', 3]]
  const reihe = (zweite: (string | null)[]) => abzug('906', menue, [staffel('1', 'Staffel 1', ['Morgenrot', null]), staffel('2', 'Staffel 2', zweite, 3)])
  const u = ordneAbzugZu(reihe(['Abendstern', null, null]), eins)
  gleich('mehrere Netflix-Staffeln in einem Titel (One Piece)', [kurz(u), nummern(u, '1'), nummern(u, '2')], [{ 1: '900021/1', 2: '900021/1' }, '1 2', '3 - -'])
  const fremd = abzug('906', menue, [staffel('1', 'Staffel 1', [null, null]), staffel('2', 'Staffel 2', [null, null, null])])
  gleich('weniger Folgen und kein Titeltreffer: offen', kurz(ordneAbzugZu(fremd, eins)), { 1: 'offen', 2: 'offen' })
  gleich('dieselbe Folgenzahl mit einem Titeltreffer', kurz(ordneAbzugZu(reihe(['Abendstern', null, null]), [unsere(900021, 1, ['Morgenrot', null, null, null, null])])), { 1: '900021/1', 2: '900021/1' })
  gleich('unsere Folgenzahl unbekannt: nur mit Titeltreffer', [reihe(['Abendstern', null, null]), fremd].map((x) => kurz(ordneAbzugZu(x, [unsere(900021, 1, ['Morgenrot'], { anzahl: null })]))[1]), ['900021/1', 'offen'])
  const halb = (menueZahl: number | null, anzahl: number) => kurz(ordneAbzugZu(abzug('906', [['Auftakt', menueZahl], ['Finale', menueZahl && 3], ['Bonus', menueZahl && 0]], [staffel('1', 'Auftakt', [null, null])]), [unsere(900021, 1, Array(anzahl).fill(null))]))[1]
  gleich('nicht geladene Staffeln zählen über das Menü mit; ohne Folgenzahl im Menü zählen die geladenen', [halb(2, 5), halb(2, 2), halb(null, 2)], ['900021/1', 'offen', '900021/1'])
  gleich('Folgen der Reihe nach über die Menüposition und Netflix\u2019 Nummer', (() => { const x = ordneAbzugZu(abzug('906', menue, [{ ...fremd.staffeln[1]!, folgen: [...fremd.staffeln[1]!.folgen].reverse() }, fremd.staffeln[0]!]), [unsere(900021, 1, Array(5).fill(null))]); return [nummern(x, '1'), nummern(x, '2')] })(), ['1 2', '5 4 3'])
  gleich('dieselbe Folgenzahl genügt', kurz(ordneAbzugZu(fremd, [unsere(900021, 1, Array(5).fill(null))])), { 1: '900021/1', 2: '900021/1' })
  gleich('mehr Folgen, als wir führen: offen', kurz(ordneAbzugZu(fremd, [unsere(900021, 1, Array(4).fill(null))])), { 1: 'offen', 2: 'offen' })
  const zuLang = (n: number) => ordneAbzugZu(abzug('907', [], [staffel('1', null, ['Frühnebel', 'Hagelkorn', ...Array<null>(n).fill(null)])]), [unsere(900001, 1, ['Morgenrot']), unsere(900002, 2, ['Frühnebel', 'Hagelkorn', 'Raureif'])])
  gleich('drei Folgen mehr sind Beiwerk, vier eine andere Staffel', [kurz(zuLang(4))[1], kurz(zuLang(5))[1], grund(zuLang(5), '1')], ['900002/2', 'offen', 'mehr Folgen als 900002 Staffel 2 hat (3)'])
  const falsch = abzug('908', [['Staffel 1 (2 Folgen)', 2]], [staffel('1', 'Staffel 1', ['Morgenrot', 'Mittagssonne', 'Abendstern'])])
  gleich('mehr geladen, als der Menüeintrag nennt', grund(ordneAbzugZu(falsch, eins), '1'), 'Überschrift „Staffel 1“ nennt 2 Folgen, geladen sind 3')
  gleich('kein Titel von uns', grund(ordneAbzugZu(fremd, []), '1'), 'kein Titel von uns zu dieser Adresse')
}

console.log('Folgen einer Staffel')
{
  const ziel = unsere(900001, 1, ['Der Mond-Wahnsinn', 'Zugfahrt', 'Eulennacht', 'Regentag'])
  const nr = (...titel: (string | null)[]) => ordneFolgen(staffel('1', null, titel).folgen, ziel).map((f) => f.unsere.join('+') || '-').join(' ')
  gleich('Doppeltitel „A / B“: beide Folgen', nr('Der Mond-Wahnsinn / Zugfahrt', 'Eulennacht / Regentag'), '1+2 3+4')
  gleich('Lücke gleicher Größe zwischen zwei Treffern', nr('Der Mond-Wahnsinn', 'x', 'y', 'Regentag'), '1 2 3 4')
  gleich('Lücke anderer Größe bleibt offen', nr('Der Mond-Wahnsinn', 'x', 'Regentag'), '1 - 4')
  gleich('derselbe Titel zweimal im Abzug: keine von beiden', nr('Zugfahrt', 'Eulennacht', 'Zugfahrt', 'Regentag', 'z'), '- 3 - 4 -')
  gleich('zwei Netflix-Folgen treffen dieselbe Folge von uns: beide nennen sie', ordneFolgen(staffel('1', null, ['Eulennacht', 'Owl Night', 'x']).folgen, { ...ziel, folgen: [{ nr: 7, titel: 'Eulennacht', auch: 'Owl Night' }, { nr: 8, titel: null }] }).map((f) => f.unsere), [[7], [7], []])
  gleich('zweiter Name derselben Folge', ordneFolgen(staffel('1', null, ['Owl Night']).folgen, { ...ziel, folgen: [{ nr: 7, titel: 'Eulennacht', auch: 'Owl Night' }, { nr: 8, titel: null }] }).map((f) => f.unsere), [[7]])
}

console.log('Unsere Staffeln aus dem Bestand')
{
  const netflix = (k: string) => [{ url: `https://www.netflix.com/title/${k}` }]
  const titles = [
    { id: 900003, titleDe: 'Reihe: Der Film', format: 'MOVIE', episodes: 1 },
    { id: 900001, titleDe: 'Reihe', format: 'TV', episodes: 3, streams: [] },
    { id: 900002, titleDe: 'Reihe Staffel 2', format: 'TV', episodes: 2, streams: netflix('80000900') },
    { id: 900004, titleDe: 'Andere', format: 'TV', episodes: 3, streams: netflix('80000901') },
  ]
  const reihe = [{ id: 900001, name: 'Reihe', format: 'TV', jpStart: '2015-01-01' }, { id: 900002, name: 'Reihe Staffel 2', format: 'TV', jpStart: '2017-01-01' }, { id: 900003, name: 'Reihe: Der Film', format: 'MOVIE', jpStart: '2016-01-01' }]
  const bestand: AbzugBestand = { ...LEER, titles, reihen: { 900001: reihe }, folgenVon: (id) => (id === 900002 ? [[1, 'Frühnebel']] : []) }
  const fuer = (mehr: Partial<NetflixAbzug>) => unsereStaffelnZu({ ...abzug('80000900', [], []), ...mehr }, bestand)
  gleich('die ganze Reihe, auch die Staffel ohne Netflix-Weg; der Film nicht', fuer({}), [
    { titelId: 900001, nr: 1, beginn: '2015-01-01', nurReihe: true, anzahl: 3, folgen: [] },
    { titelId: 900002, nr: 2, beginn: '2017-01-01', anzahl: 2, folgen: [{ nr: 1, titel: 'Frühnebel' }] },
  ])
  const ids = (mehr: Partial<NetflixAbzug>) => fuer(mehr).map((u) => u.titelId)
  gleich('ein Film zählt nur, wo er gemeint ist, und dann nicht als Staffel', fuer({ reihe: '1', titelId: 900003 }).map((u) => [u.titelId, u.nr, u.beginn, !!u.beiwerk]), [[900003, null, null, true], [900001, 1, '2015-01-01', false], [900002, 2, '2017-01-01', false]])
  gleich('ohne Adresse über den genauen Namen', [ids({ reihe: '1', serientitel: 'REIHE' }), ids({ reihe: '1', serientitel: 'Reih' }), ids({ reihe: '1' }), ids({ reihe: '1', serientitel: '…' })], [[900001, 900002], [], [], []])
  gleich('steht ein Titel an der Adresse, zählt der Name nicht', ids({ serientitel: 'Andere' }), [900001, 900002])
  const zeichentrick = { ...LEER, cartoons: [{ id: -5, streams: netflix('80000900') }], cartoonFolgen: { '-5': { folgen: [{ s: 2, e: 1, en: 'Owl Night' }, { s: 0, e: 1, de: 'Extra' }, { s: 1, e: 1, de: 'Zugfahrt', en: 'Train' }] } } }
  gleich('Cartoon mit Folgenliste: je Staffel, durchgezählt, ohne Extras', unsereStaffelnZu(abzug('80000900', [], []), zeichentrick), [
    { titelId: -5, nr: 1, beginn: '0001', anzahl: 1, folgen: [{ nr: 1, titel: 'Zugfahrt', auch: 'Train' }] },
    { titelId: -5, nr: 2, beginn: '0002', anzahl: 1, folgen: [{ nr: 2, titel: 'Owl Night', auch: 'Owl Night' }] },
  ])
  const luecke = { ...LEER, cartoons: [{ id: -5, streams: netflix('80000900'), staffeln: [{ nr: 2, folgen: null }, { nr: 1, folgen: 2 }, { nr: 3, folgen: 4 }] }] }
  gleich('fehlt eine Folgenzahl, zählt dahinter niemand weiter', unsereStaffelnZu(abzug('80000900', [], []), luecke), [
    { titelId: -5, nr: 1, beginn: '0001', anzahl: 2, folgen: [{ nr: 1, titel: null }, { nr: 2, titel: null }] },
    { titelId: -5, nr: 2, beginn: '0002', anzahl: null, folgen: [] },
    { titelId: -5, nr: 3, beginn: '0003', anzahl: 4, folgen: [] },
  ])
  gleich('Cartoon ohne Staffelliste: ein Eintrag', unsereStaffelnZu(abzug('80000900', [], []), { ...LEER, cartoons: [{ id: -5, episodes: 9, streams: netflix('80000900') }] }), [{ titelId: -5, nr: 1, beginn: '0001', anzahl: 9, folgen: [] }])
  const einzeln = (mehr: object, folgen: [number, string][] = []) => unsereStaffelnZu(abzug('80000900', [], []), { ...LEER, titles: [{ id: 900009, format: 'ONA', streams: netflix('80000900'), ...mehr }], folgenVon: () => folgen }).map((u) => [u.nr, u.beginn, u.anzahl])
  gleich('Titel ohne Reihe: Staffel 1, Beginn aus Tag oder Jahr, Folgenzahl notfalls aus der Liste', [einzeln({ jpStart: '2020-04-01', jpYear: 2020, episodes: 5 }), einzeln({ jpYear: 2020 }, [[1, 'a'], [2, 'b']]), einzeln({})], [[[1, '2020-04-01', 5]], [[1, '2020', 2]], [[1, null, null]]])
  gleich('zwei Titel ohne Nummer: keiner ist Staffel 1', unsereStaffelnZu(abzug('80000900', [], []), { ...LEER, titles: [900008, 900009].map((id) => ({ id, format: 'TV', streams: netflix('80000900') })) }).map((u) => u.nr), [null, null])
}

console.log('Ertrag und Liste')
{
  const bestand = { ...LEER, cartoons: [PETTERSSON_CARTOON] }
  const { eintraege, liste } = werteAbzuegeAus({ 80227705: PETTERSSON() }, bestand)
  const [schluessel, eintrag] = Object.entries(eintraege)[0]!
  gleich('ein Eintrag für beide Staffeln des Cartoons', [Object.keys(eintraege).length, schluessel, eintrag.titleId, eintrag.plattform, eintrag.folgen.length], [1, 'https://www.netflix.com/title/80227705#abzug--65740', -65740, 'netflix', 26])
  gleich('je Folge unsere Nummer und die Tonspuren', [eintrag.folgen.map((f) => f.unsere).sort((a, b) => a! - b!)[25], eintrag.folgen[0]!.sprachen], [26, DEUTSCH])
  const zeile = (s: number) => ({ reihe: '80227705', seasonId: String(s), ueberschrift: `Pettersson und Findus, Staffel ${s}`, serientitel: 'Pettersson und Findus', folgen: 13 })
  gleich('die Liste nennt beide', liste.zugeordnet, [2, 1].map((s) => ({ ...zeile(s), titelId: -65740, staffel: s, zeichen: ['beschriftung'], ohneNummer: 0 })))
  const offen = werteAbzuegeAus({ 80227705: PETTERSSON(false) }, bestand)
  gleich('offen: kein Beleg, aber zwei Zeilen mit Grund', [Object.keys(offen.eintraege).length, offen.liste.offen.length, offen.liste.offen.every((o) => o.grund)], [0, 2, true])

  const ton = (aendere: (a: NetflixAbzug) => void) => {
    const a = abzug('905', [], [staffel('1', null, ['Morgenrot', 'Mittagssonne', 'Etwas', 'Anderes'])], { titelId: 900001 })
    aendere(a)
    const titles = [{ id: 900001, format: 'TV', episodes: 9 }]
    return werteAbzuegeAus({ 905: a }, { ...LEER, titles, folgenVon: () => [[1, 'Morgenrot'], [2, 'Mittagssonne'], [3, 'Drei'], [4, 'Vier'], [5, 'Fünf']] })
  }
  const folgenVon = (e: ReturnType<typeof ton>) => Object.values(e.eintraege).flatMap((x) => x.folgen.map((f) => f.unsere))
  gleich('Folgen ohne Nummer stehen nicht im Beleg, wo andere eine haben', folgenVon(ton(() => {})), [1, 2])
  gleich('eine gesperrte und eine ungemessene Folge belegen nichts', ton((a) => { a.staffeln[0]!.folgen[0]!.vorhanden = 'nein'; a.staffeln[0]!.folgen[1]!.sprachen = null }).eintraege, { 'https://www.netflix.com/title/905#abzug-900001': { titleId: 900001, plattform: 'netflix', seite: null, asin: null, folgen: [{ unsere: null, sprachen: DEUTSCH }] } })
  gleich('auch eine einzige Folge genügt', folgenVon(ton((a) => { for (const f of a.staffeln[0]!.folgen.slice(0, 3)) f.sprachen = null })), [null])
  const uneins = ton((a) => { a.staffeln[0]!.folgen[0]!.vorhanden = 'nein'; a.staffeln[0]!.folgen[1]!.sprachen = null; a.staffeln[0]!.folgen[2]!.sprachen = ['ja|Japanisch'] })
  gleich('uneinheitlicher Ton ohne Nummer: kein Beleg, die Liste sagt es', [folgenVon(uneins), uneins.liste.zugeordnet[0]!.ohneBeleg], [[], 'Tonspuren uneinheitlich und keine Folge mit unserer Nummer'])
  gleich('gar kein Ton', ton((a) => { for (const f of a.staffeln[0]!.folgen) f.sprachen = null }).liste.zugeordnet[0]!.ohneBeleg, 'kein Ton gemeldet')

  const beide = (reihe: string) => abzug(reihe, [], [staffel('1', null, ['Morgenrot', 'Mittagssonne']), staffel('2', null, ['Raureif', 'Hagelkorn'])], { titelId: 900001 })
  const stumm = beide('905')
  for (const f of stumm.staffeln[0]!.folgen) f.sprachen = null
  const zwei = werteAbzuegeAus({ 905: stumm, 906: beide('906') }, {
    ...LEER,
    titles: [900001, 900002].map((id) => ({ id, format: 'TV', episodes: 2 })),
    reihen: { 900001: [900001, 900002].map((id) => ({ id, name: String(id), format: 'TV', jpStart: `${id}` })) },
    folgenVon: (id) => (id === 900001 ? [[1, 'Morgenrot'], [2, 'Mittagssonne']] : [[1, 'Raureif'], [2, 'Hagelkorn']]),
  })
  gleich('„kein Ton“ steht nur an der Staffel, die keinen hat', zwei.liste.zugeordnet.map((z) => [z.reihe, z.titelId, z.ohneBeleg ?? '']), [['905', 900001, 'kein Ton gemeldet'], ['905', 900002, ''], ['906', 900001, ''], ['906', 900002, '']])

  const zeilen = abzugText({ 90: abzug('90', [], [staffel('1', null, ['a']), staffel('2', null, ['b'])]), 9: abzug('9', [], [staffel('1', null, ['c'])]) }).split('\n')
  gleich('die Datei: nach Kennung geordnet, je Staffel eine Zeile', zeilen.map((z) => z.slice(0, 17)), ['{', ' "9":{"form":1,"r', '  {"seasonId":"1"', ' ]},', ' "90":{"form":1,"', '  {"seasonId":"1"', '  {"seasonId":"2"', ' ]}', '}', ''])

  const vorher = { 'https://www.netflix.com/title/80227705': { alt: 1 }, 'https://www.netflix.com/title/80227705#abzug-7': { alt: 2 }, 'https://www.netflix.com/title/5#0': { alt: 3 } }
  gleich('alte Einträge aus Abzügen gehen, Einträge aus Meldungen bleiben', ersetzeAbzugEintraege<unknown>(vorher, { neu: 1 }), { 'https://www.netflix.com/title/80227705': { alt: 1 }, 'https://www.netflix.com/title/5#0': { alt: 3 }, neu: 1 })
  const abgewiesen = verschiebeAbgewiesene(liste, {}, eintraege, (url) => `fremd: ${url}`)
  gleich('vom Riegel abgewiesen: auf die offene Liste, mit Grund', abgewiesen, { zugeordnet: [], offen: [2, 1].map((s) => ({ ...zeile(s), grund: 'fremd: https://www.netflix.com/title/80227705' })) })
  gleich('nichts abgewiesen: nichts verschoben', verschiebeAbgewiesene(liste, eintraege, eintraege, () => ''), liste)

  gleich('Liste vollständig', listenMaengel({ 80227705: PETTERSSON() }, liste), [])
  gleich('fehlende, doppelte und grundlose Zeilen fallen auf', listenMaengel({ 80227705: PETTERSSON() }, { zugeordnet: [liste.zugeordnet[0]!, liste.zugeordnet[0]!], offen: [] }).concat(listenMaengel({}, { zugeordnet: [], offen: [{ ...liste.zugeordnet[0]!, grund: '' }] })), [
    'Netflix 80227705, Staffel 2: 2-mal in der Liste',
    'Netflix 80227705, Staffel 1: weder zugeordnet noch offen in der Liste',
    'Netflix 80227705, Staffel 2: offen ohne Grund',
  ])
}

const alleUnsere: UnsereStaffel[] = MIRACULOUS_UNSERE
gleich('reine Funktion: Eingaben bleiben unverändert', JSON.stringify([MIRACULOUS(), alleUnsere]), (() => { const [a, w] = [MIRACULOUS(), structuredClone(alleUnsere)]; ordneAbzugZu(a, w); return JSON.stringify([a, w]) })())

if (verletzt) {
  console.error(`FEHL check-netflix-abzug-zuordnen: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-netflix-abzug-zuordnen: alle Zusicherungen halten.')
