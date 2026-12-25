/**
 * Zusicherung: **Jeder verlorene Weg bekommt genau eine Klasse, und ohne Beleg zu genau diesem Weg bleibt er rot** (24.12.2026).
 *
 * Anlass: Am 22.12.2026 meldete die Delta-Wache „joyn: 2 weniger“ bei 12 verlorenen Joyn-Wegen (12 andere kamen dazu), am 21.12. zog sie
 * einen fremden Protokolleintrag von K-On ab. Titel und Adressen der Fälle K-On, Grisaia, Joyn und Lodoss wörtlich aus diesen Bauten.
 * Je Klasse ein erklärter und ein knapp daneben liegender roter Fall; erklärte Klassen nennen Zahl und Weg.
 */
import { derselbeWeg, staffelParameter, wegKern } from './lib/bestand-betroffen.ts'
import { neueBelege, type Kennzahlen } from './lib/bestand-delta.ts'
import { betroffeneZeilen, klassifiziereVerluste, verlorenAus, verlustBefunde, wiederDa, type Bestand, type ProtokollEintrag, type Quellen } from './lib/bestand-verluste.ts'

const fehler: string[] = []
let faelle = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  faelle++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

type Weg = NonNullable<Bestand['streams']>[number]
const weg = (platform: string, url: string, rest: Partial<Weg> = {}) => ({ platform, url, dub: true, dubBeleg: 'katalog@2026-11-30', ...rest }) as Weg
const titel = (id: number, titleDe: string, ...streams: Weg[]) => ({ id, titleDe, streams }) as Bestand
const quellen = (rest: Partial<Quellen> = {}): Quellen => ({
  handNein: () => undefined,
  entzogen: () => undefined,
  linkTot: () => undefined,
  kanal: new Set(),
  protokoll: [],
  seit: '2026-12-20',
  ohneSynchro: () => new Set(),
  umgeleitet: () => new Set(),
  ...rest,
})
const lauf = (vorher: Bestand[], jetzt: Bestand[], rest: Partial<Quellen> = {}) => {
  const v = klassifiziereVerluste(vorher, jetzt, quellen(rest))
  const b = verlustBefunde(v)
  return { v, klassen: v.wege.map((w) => `${w.id} ${w.klasse}`), rot: [...b.kopf.auffaellig, ...b.je.auffaellig], erklaert: [...b.kopf.erklaert, ...b.je.erklaert] }
}
const CR = 'https://www.crunchyroll.com'
const AMZ = 'https://www.amazon.de/gp/video/detail/'
const JOYN = 'https://www.joyn.de/serien/'

console.log('Echte Verluste aus den Bauten bleiben rot')
const kon = titel(5680, 'K-On!', weg('crunchyroll', `${CR}/de/series/GXJHM3N2E/k-on`))
const extra = titel(6862, 'K-On! Extrafolge: Livemusik-Klub!', weg('crunchyroll', `${CR}/k-on/episode-14-807608?ssid=394401`))
const kon2 = titel(7791, 'K-On!!', weg('crunchyroll', `${CR}/k-on`))
/* Am 21.12. war das Crunchyroll-Protokoll um einen Eintrag gewachsen (681 auf 682), der zu keinem verlorenen Weg gehörte und trotzdem einen Verlust deckte. */
const fremdesProtokoll: ProtokollEintrag[] = [900001, 900002].map((titleId) => ({ titleId, plattform: 'crunchyroll', url: `${CR}/series/G${titleId}`, grund: 'nicht mehr verfügbar', geprueftAm: '2026-12-21', entferntAm: '2026-12-21' }))
const k = lauf([kon, extra, kon2], [titel(5680, 'K-On!'), titel(6862, 'K-On! Extrafolge: Livemusik-Klub!'), titel(7791, 'K-On!!')], { protokoll: fremdesProtokoll })
erwarte('K-On 21.12.: drei Wege weg, fremde Einträge erklären nichts', k.rot, ['3 Titel ohne Synchro-Beleg', 'crunchyroll: 3 Synchro-Belege verloren'])
erwarte('K-On 21.12.: nichts erklärt', k.erklaert, [])
erwarte('K-On 21.12.: Schlüssel für die Zeile', verlorenAus(k.v), ['5680|crunchyroll|crunchyroll.com/series/gxjhm3n2e/k-on|', '6862|crunchyroll|crunchyroll.com/k-on/episode-14-807608|ssid=394401', '7791|crunchyroll|crunchyroll.com/k-on|'])
const grisaia = titel(120892, 'Grisaia: Phantom Trigger THE ANIMATION - Stargazer')
const neuling = titel(900003, 'Neu im Bestand')
const g = lauf([grisaia, kon], [kon, neuling])
erwarte('Grisaia 22.12.: Titel weg, ein anderer neu: rot', g.rot, ['1 Titel weniger'])
erwarte('Grisaia 22.12.: Schlüssel', verlorenAus(g.v), ['120892|titel'])

const zwoelf = (von: number) => Array.from({ length: 12 }, (_, i) => titel(von + i, `Joyn ${von + i}`, weg('joyn', `${JOYN}serie-${von + i}`, { dubBeleg: undefined })))
const ohneWege = (t: Bestand[]) => t.map((x) => titel(x.id, x.titleDe!))
const j = lauf([...zwoelf(910000), ...ohneWege(zwoelf(920000))], [...ohneWege(zwoelf(910000)), ...zwoelf(920000)])
erwarte('Joyn 22.12.: 12 weg, 12 andere neu: 12 rot, nicht null', j.rot, ['12 Titel ohne Synchro-Beleg', 'joyn: 12 Synchro-Belege verloren'])
erwarte('gleicher Stand: keine Zeile', lauf([kon, extra], [kon, extra]).rot.concat(lauf([kon], [kon]).erklaert), [])
const leer = lauf([], [kon])
erwarte('leerer Vergleichsstand: nichts behauptet', [leer.rot, leer.erklaert], [[], []])

console.log('Tausch')
const alt = weg('primevideo', `${AMZ}B088TL37GH`)
const neu = weg('primevideo', `${AMZ}B088TJTM33`)
const saber = (...s: Weg[]) => titel(2361, 'Saber Rider und die Star Sheriffs', ...s)
const t1 = lauf([saber(alt)], [saber(neu)])
erwarte('neue belegte Adresse: getauscht, nicht rot', [t1.klassen, t1.rot], [['2361 tausch'], []])
erwarte('Tausch nennt Zahl, Titel, alte und neue Adresse', t1.erklaert, [`1 Synchro-Wege: Adresse getauscht – primevideo Saber Rider und die Star Sheriffs (2361): ${alt.url} (neu ${neu.url})`])
erwarte('vorhandener zweiter Ja-Weg ist kein Tausch', lauf([saber(neu, alt)], [saber(neu)]).klassen, ['2361 unbelegt'])
const zweiAlt = weg('primevideo', `${AMZ}B000000009`)
erwarte('1:1: eine neue Adresse deckt nur einen Verlust', lauf([saber(alt, zweiAlt)], [saber(neu)]).klassen, ['2361 tausch', '2361 unbelegt'])
erwarte('zwei neue Adressen decken zwei', lauf([saber(alt, zweiAlt)], [saber(neu, weg('primevideo', `${AMZ}B000000010`))]).klassen, ['2361 tausch', '2361 tausch'])
erwarte('anderer Anbieter tauscht nicht', lauf([saber(alt)], [saber(weg('netflix', 'https://www.netflix.com/title/900010'))]).klassen, ['2361 unbelegt'])
erwarte('anderer Titel tauscht nicht', lauf([saber(alt), neuling], [saber(), titel(900003, 'Neu im Bestand', neu)]).klassen, ['2361 unbelegt'])
for (const dubBeleg of [undefined, 'anderswo', 'netflix-eigen']) erwarte(`neue Adresse ohne Beleg (${dubBeleg}): rot`, lauf([saber(alt)], [saber({ ...neu, dubBeleg })]).klassen, ['2361 unbelegt'])
erwarte('neue Adresse mit offenem Urteil: rot', lauf([saber(alt)], [saber({ ...neu, dub: undefined })]).klassen, ['2361 unbelegt'])

console.log('Was als verloren zählt')
erwarte('offen: rot, mit Restzustand', lauf([saber(alt)], [saber({ ...alt, dub: undefined })]).v.wege.map((w) => [w.klasse, w.jetzt]), [['unbelegt', 'offen']])
erwarte('Nein: rot, mit Restzustand', lauf([saber(alt)], [saber({ ...alt, dub: false })]).v.wege.map((w) => [w.klasse, w.jetzt]), [['unbelegt', 'Nein']])
erwarte('Weg ohne Ja zählt nicht', lauf([saber({ ...alt, dub: undefined })], [saber()]).klassen, [])
erwarte('andere Schreibweise derselben Seite ist kein Verlust', lauf([saber(alt)], [saber({ ...alt, url: 'https://www.amazon.de/dp/B088TL37GH' })]).klassen, [])
const ADN = 'https://animationdigitalnetwork.com/de/video/427-sailor-moon'
erwarte('ADN-Staffel im Parameter: ?s=3 fehlt, ?s=1 bleibt', lauf([titel(532, 'Sailor Moon S', weg('adn', `${ADN}?s=1`), weg('adn', `${ADN}?s=3`))], [titel(532, 'Sailor Moon S', weg('adn', `${ADN}?s=1`))]).v.wege.map((w) => w.url), [`${ADN}?s=3`])
const parade = (url: string, rest: Partial<Weg> = {}) => titel(20931, 'Death Parade', weg('adn', url, rest))
const DP = 'https://animationdigitalnetwork.com/de/video/347-death-parade'
erwarte('Death Parade 24.12.: ?s=1 fällt weg, dieselbe Seite trägt Ja: kein Verlust', lauf([parade(`${DP}?s=1`)], [parade(DP, { dubBeleg: undefined })]).klassen, [])
erwarte('umgekehrt: die Staffel kommt dazu: kein Verlust, kein Tausch', lauf([parade(DP)], [parade(`${DP}?s=1`)]).v.wege, [])
erwarte('andere Seite desselben Anbieters ohne Parameter: Verlust', lauf([parade(`${DP}?s=1`)], [parade(`${DP}-zwei`, { dubBeleg: undefined })]).klassen, ['20931 unbelegt'])
erwarte('Golden Wind 24.12.: dieselbe Seite nur noch mit offener Staffel: Verlust, Rest offen', lauf([parade(DP)], [parade(`${DP}?s=4`, { dub: undefined })]).v.wege.map((w) => w.jetzt), ['offen'])
const kern = (rest: string, anbieter = 'adn') => wegKern(anbieter, `${DP}${rest}`)
erwarte('derselbeWeg: gleich, einer ohne, beide ohne, andere Staffel, anderer Anbieter', [[kern('?s=1'), kern('?s=1')], [kern(''), kern('?s=1')], [kern(''), kern('')], [kern('?s=1'), kern('?s=2')], [kern(''), kern('', 'joyn')]].map(([a, b]) => [derselbeWeg(a!, b!), derselbeWeg(b!, a!)]), [[true, true], [true, true], [true, true], [false, false], [false, false]])
erwarte('staffelParameter: nur die Staffelnummer', ['?s=3', '?a=1&S=12', '?ssid=394401', '?gas=2', ''].map((r) => staffelParameter(`${DP}${r}`)), ['3', '12', '', '', ''])
erwarte('neueBelege: nur was die vorige Zeile nicht kannte; ohne Feld nichts', [neueBelege({ entfernteBelege: ['a', 'b'] } as Kennzahlen, { entfernteBelege: ['a'] } as Kennzahlen), neueBelege({ entfernteBelege: ['a'] } as Kennzahlen, {} as Kennzahlen)], [['b'], []])
erwarte('derselbe Weg doppelt am Titel zählt einmal', lauf([saber(alt, alt)], [saber()]).klassen, ['2361 unbelegt'])
const nein = lauf([saber({ ...alt, dub: false }, { ...neu, dub: false })], [saber({ ...alt, dub: undefined })])
erwarte('Nein jetzt offen: rot; Nein-Weg ganz weg: kein Befund', nein.rot, [`1 Nein-Urteile jetzt offen: primevideo Saber Rider und die Star Sheriffs (2361): ${alt.url}`])
erwarte('Nein jetzt offen bleibt gemeldet, wenn eine andere Seite Ja trägt', lauf([saber({ ...alt, dub: false }, neu)], [saber({ ...alt, dub: undefined }, neu)]).v.neinOffen.length, 1)
erwarte('Nein wird Ja oder bleibt Nein: kein Befund', lauf([saber({ ...alt, dub: false }, { ...neu, dub: false })], [saber(alt, { ...neu, dub: false })]).rot, [])

console.log('Verschoben, Handbeleg, Entzug, Link')
const haikyu = weg('crunchyroll', `${CR}/de/haikyu`)
const land = (...s: Weg[]) => titel(111790, 'Haikyu!! An Land vs. In der Luft', ...s)
const serie = (...s: Weg[]) => titel(20464, 'Haikyu!!', ...s)
const v1 = lauf([land(haikyu), serie(haikyu)], [land({ ...haikyu, dub: undefined }), serie(haikyu)])
erwarte('Weg mit Ja an anderem Titel: verschoben, mit altem Besitzer und Rest', [v1.klassen, v1.v.wege[0]!.grund], [['111790 verschoben'], 'jetzt bei Haikyu!! (20464), führte ihn schon vorher, hier offen'])
const film = (...s: Weg[]) => titel(900020, 'Haikyu!! Film', ...s)
erwarte('verschoben: neuer Besitzer ohne Zusatz', lauf([land(haikyu), serie()], [land(), serie(haikyu)]).v.wege[0]!.grund, 'jetzt bei Haikyu!! (20464)')
erwarte('verschoben: von mehreren Besitzern der erste im Bestand, mit seinem eigenen Vorleben', lauf([land(haikyu), serie(), film(haikyu)], [land(), serie(haikyu), film(haikyu)]).v.wege.map((w) => w.grund), ['jetzt bei Haikyu!! (20464)'])
erwarte('verschoben: Zahl und Weg stehen da', v1.erklaert, ['1 Titel ohne Synchro-Beleg, jeder Weg erklärt', `1 Synchro-Wege: an einen anderen Titel verschoben – crunchyroll Haikyu!! An Land vs. In der Luft (111790): ${haikyu.url} (jetzt bei Haikyu!! (20464), führte ihn schon vorher, hier offen)`])
erwarte('anderer Titel hält ihn offen: rot', lauf([land(haikyu), serie()], [land(), serie({ ...haikyu, dub: undefined })]).klassen, ['111790 unbelegt'])
const nur = (url: string, grund: string) => (_id: number, a: string, b?: string) => ((b ?? a) === url ? grund : undefined)
const zwei = [saber(alt, zweiAlt)]
for (const [klasse, rest, text] of [
  ['hand-nein', { handNein: nur(alt.url, 'Grund H') }, `Handbeleg Nein – primevideo Saber Rider und die Star Sheriffs (2361): ${alt.url} (Grund H)`],
  ['entzogen', { entzogen: nur(alt.url, 'Grund E') }, `gewollt entfernt – primevideo Saber Rider und die Star Sheriffs (2361): ${alt.url} (Grund E)`],
  ['link-tot', { linkTot: nur(alt.url, 'Grund L') }, `Link tot – primevideo Saber Rider und die Star Sheriffs (2361): ${alt.url} (Grund L)`],
] as const) {
  const l = lauf(zwei, [saber()], rest)
  erwarte(`${klasse}: genau dieser Weg erklärt, der andere rot`, [l.klassen, l.rot], [[`2361 ${klasse}`, '2361 unbelegt'], ['1 Titel ohne Synchro-Beleg', 'primevideo: 1 Synchro-Belege verloren (1 weitere erklärt)']])
  erwarte(`${klasse}: Zahl, Weg und Grund stehen da`, l.erklaert, [`1 Synchro-Wege: ${text}`])
}

console.log('Kanal-Titel')
const kanal = new Set(['2361|primevideo'])
const kn = lauf([saber(alt)], [saber({ ...alt, dub: undefined })], { kanal })
erwarte('Kanal-Titel verliert sein Ja am selben Weg: erklärt', [kn.klassen, kn.erklaert.length], [['2361 kanal'], 2])
erwarte('neue Adresse ohne Ja (JustWatch tauscht sie): erklärt', lauf([saber(alt)], [saber({ ...neu, dub: undefined })], { kanal }).klassen, ['2361 kanal'])
erwarte('Weg ganz weg: der Kanal-Beleg erklärt nichts', lauf([saber(alt)], [saber()], { kanal }).klassen, ['2361 unbelegt'])
erwarte('schon vorher offener Weg erklärt nichts', lauf([saber(alt, { ...neu, dub: undefined })], [saber({ ...neu, dub: undefined })], { kanal }).klassen, ['2361 unbelegt'])
erwarte('neuer offener Weg eines anderen Anbieters erklärt nichts', lauf([saber(alt)], [saber({ ...weg('netflix', 'https://www.netflix.com/title/900010'), dub: undefined })], { kanal }).klassen, ['2361 unbelegt'])
erwarte('Kanal-Beleg eines anderen Anbieters erklärt nichts', lauf([saber(alt)], [saber({ ...alt, dub: undefined })], { kanal: new Set(['2361|netflix']) }).klassen, ['2361 unbelegt'])

console.log('Protokoll')
const lodoss = titel(207, 'Record of Lodoss War', weg('crunchyroll', `${CR}/de/record-of-lodoss-war`))
const eintrag = (rest: Partial<ProtokollEintrag> = {}): ProtokollEintrag => ({ titleId: 207, plattform: 'crunchyroll', url: `${CR}/de/record-of-lodoss-war`, grund: 'keine Staffel im Katalog', geprueftAm: '2026-12-23', entferntAm: '2026-12-23', ...rest })
const p = (...protokoll: ProtokollEintrag[]) => lauf([lodoss], [titel(207, 'Record of Lodoss War')], { protokoll })
erwarte('frischer Eintrag zu genau diesem Weg: erklärt', p(eintrag()).klassen, ['207 protokolliert'])
erwarte('Prüfung 30 Tage vor der Entfernung: erklärt', p(eintrag({ geprueftAm: '2026-11-23' })).klassen, ['207 protokolliert'])
const alter = p(eintrag({ geprueftAm: '2026-11-22' }))
erwarte('Prüfung 31 Tage davor: rot', alter.klassen, ['207 unbelegt'])
erwarte('und der verworfene Eintrag wird genannt', alter.v.wege[0]!.grund, 'Protokoll „keine Staffel im Katalog“ zählt nicht: Prüfung vom 2026-11-22 älter als 30 Tage')
erwarte('Lodoss 23.12. (Katalog vom 22.08.): rot', p(eintrag({ geprueftAm: '2026-08-22' })).rot, ['1 Titel ohne Synchro-Beleg', 'crunchyroll: 1 Synchro-Belege verloren'])
erwarte('ohne Prüfdatum: rot, mit Grund', p(eintrag({ geprueftAm: null })).v.wege.map((w) => [w.klasse, w.grund]), [['unbelegt', 'Protokoll „keine Staffel im Katalog“ zählt nicht: ohne Prüfdatum']])
erwarte('Eintrag von vor der vorigen Zeile: rot', p(eintrag({ geprueftAm: '2026-12-19', entferntAm: '2026-12-19' })).klassen, ['207 unbelegt'])
erwarte('Eintrag vom Tag der vorigen Zeile: erklärt', p(eintrag({ geprueftAm: '2026-12-20', entferntAm: '2026-12-20' })).klassen, ['207 protokolliert'])
erwarte('Eintrag eines anderen Titels beim selben Anbieter: rot', p(eintrag({ titleId: 208 })).klassen, ['207 unbelegt'])
erwarte('Eintrag zu einer anderen Adresse desselben Titels: rot', p(eintrag({ url: `${CR}/de/lodoss-ova` })).klassen, ['207 unbelegt'])
erwarte('Eintrag eines anderen Anbieters: rot', p(eintrag({ plattform: 'netflix' })).klassen, ['207 unbelegt'])
erwarte('ein alter und ein frischer Eintrag: der frische zählt, in jeder Reihenfolge', [p(eintrag({ geprueftAm: '2026-08-22' }), eintrag()), p(eintrag(), eintrag({ geprueftAm: '2026-08-22' }))].map((l) => l.klassen[0]), ['207 protokolliert', '207 protokolliert'])

console.log('Titelabgang')
const drama = titel(109002, 'Code Geass Picture Drama', weg('crunchyroll', `${CR}/de/series/GY2P9ED0Y/code-geass`))
const o = lauf([drama, lodoss], [lodoss], { ohneSynchro: () => new Set([109002]) })
erwarte('nach ohne-synchro: Titel erklärt, sein Ja-Weg trotzdem rot', [o.rot, o.erklaert], [['1 Titel ohne Synchro-Beleg', 'crunchyroll: 1 Synchro-Belege verloren'], ['1 Titel verschoben nach ohne-synchro: Code Geass Picture Drama']])
const z = lauf([drama, grisaia, neuling, lodoss], [lodoss], { ohneSynchro: () => new Set([109002]), umgeleitet: () => new Set([109002, 900003]) })
erwarte('drei Titel weg: ohne-synchro, zuAk und einer ohne Grund', z.v.titel.map((t) => `${t.id} ${t.art}`), ['109002 ohne-synchro', '120892 weg', '900003 zuAk'])
erwarte('nur der ohne Grund ist „weniger“', [z.rot[0], z.erklaert.at(-1)], ['1 Titel weniger', '1 Titel zusammengelegt (zuAk): Neu im Bestand'])
const je2 = lauf([titel(1, 'A'), titel(2, 'B'), titel(3, 'C'), titel(4, 'D')], [], { ohneSynchro: () => new Set([1, 2]), umgeleitet: () => new Set([3, 4]) })
erwarte('je zwei Titel: alle Namen stehen da', je2.erklaert, ['2 Titel verschoben nach ohne-synchro: A, B', '2 Titel zusammengelegt (zuAk): C, D'])
const ganz = lauf([lodoss], [])
erwarte('Titel mit Ja ganz weg: Titel und Weg rot, nicht zusätzlich „ohne Synchro-Beleg“', ganz.rot, ['1 Titel weniger', 'crunchyroll: 1 Synchro-Belege verloren'])
erwarte('zweites Ja bleibt: kein Titel ohne Beleg', lauf([saber(alt, neu)], [saber(neu)]).rot, ['primevideo: 1 Synchro-Belege verloren'])

console.log('Anzeige und Rückkehr')
const viele = Array.from({ length: 23 }, (_, i) => titel(930000 + i, `T${i}`, weg('netflix', `https://www.netflix.com/title/${930000 + i}`)))
const tot = lauf(viele, ohneWege(viele), { linkTot: () => 'link-check 404 am 2026-12-21' })
erwarte('23 erklärte Wege: volle Zahl, Aufzählung gekürzt', [tot.erklaert[1]!.startsWith('23 Synchro-Wege: Link tot – netflix T0 (930000)'), tot.erklaert[1]!.endsWith('; … und 3 weitere')], [true, true])
const anzeige = lauf([grisaia, saber(alt), kon], [saber({ ...alt, dub: undefined }), titel(5680, 'K-On!')], { handNein: nur(alt.url, 'Grund H') })
erwarte('Titelzeilen: Titel und rote Wege mit Adresse und Linkbefund zuerst, erklärte danach', betroffeneZeilen(anzeige.v, (url) => (url.includes('crunchyroll') ? 'link-check: 200' : undefined)), [
  'Grisaia: Phantom Trigger THE ANIMATION - Stargazer (120892) · Titel entfernt',
  `K-On! (5680) · crunchyroll · Synchro-Beleg weg: ${CR}/de/series/GXJHM3N2E/k-on (link-check: 200)`,
  `Saber Rider und die Star Sheriffs (2361) · primevideo · erklärt (hand-nein): ${alt.url} (Grund H)`,
])
const lod = p(eintrag({ geprueftAm: null }))
erwarte('Titelzeile: abgelehntes Protokoll und Linkbefund stehen zusammen, ohne beides keine Klammer', [betroffeneZeilen(lod.v, () => 'link-check: 200')[0], betroffeneZeilen(lauf([saber(alt)], [saber({ ...alt, dub: false })]).v)[0]], [
  `Record of Lodoss War (207) · crunchyroll · Synchro-Beleg weg: ${CR}/de/record-of-lodoss-war (Protokoll „keine Staffel im Katalog“ zählt nicht: ohne Prüfdatum; link-check: 200)`,
  `Saber Rider und die Star Sheriffs (2361) · primevideo · Synchro-Urteil jetzt Nein: ${alt.url}`,
])
const schluessel = [...verlorenAus(k.v), ...verlorenAus(g.v)]
erwarte('Rückkehr nur für Wege mit Ja und vorhandene Titel', wiederDa(schluessel, [kon, titel(7791, 'K-On!!', weg('crunchyroll', `${CR}/k-on`, { dub: undefined })), grisaia]), ['5680|crunchyroll|crunchyroll.com/series/gxjhm3n2e/k-on|', '120892|titel'])
erwarte('Rückkehr: dieselbe Seite ohne Staffel zählt, eine andere Staffel nicht', [DP, `${DP}?s=2`].map((url) => wiederDa(['20931|adn|animationdigitalnetwork.com/de/video/347-death-parade|s=1'], [parade(url)]).length), [1, 0])
erwarte('Rückkehr am fremden Titel zählt nicht', wiederDa(['20932|adn|animationdigitalnetwork.com/de/video/347-death-parade|'], [parade(DP)]), [])

if (fehler.length) {
  console.error(`FEHL check-bestand-verluste:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-bestand-verluste: ${faelle} Fälle ok.`)
