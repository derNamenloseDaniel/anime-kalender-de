/**
 * Belegte Geschichte je Titel (Issue 7938): Prüfung je Art und je Regel an Fixtures, nie am Bestand.
 *
 *   npx tsx pipeline/check-titel-geschichte.ts
 */
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { GeschichteEintrag, NewsEintrag, NewsMeldung } from '../shared/types.ts'
import { fehlerAm, fruehereStreams, leseGeschichten, ordneGeschichte, ohneWiderlegteErstmaligkeit, sagtErstmals, fruehererStreamBelegt } from './lib/titel-geschichte.ts'
import { erstmalsTrotzGeschichte } from '../tools/daten-detektiv/regeln-seite-geschichte.ts'
import { felderAenderungen } from './lib/news-felder-fest.ts'
import { uebersetzeDatei } from './lib/ausgabe-kennung.ts'
import { mitGeschichte, type Zeile } from '../web/src/components/detail/neuigkeiten-regeln.ts'
import { ungefaehrText } from '../web/src/components/detail/geschichte-zeile.tsx'
import { NeuigkeitenKarte } from '../web/src/components/detail/neuigkeiten.tsx'
import { artLabel, gruppenLabel, newsSatz } from '../web/src/lib/news-text.ts'
import { gruppeVon } from '../web/src/lib/news-gruppen.ts'
import type { Dataset } from '../web/src/lib/data.ts'
import { newsSatz as mailSatz } from '../worker/src/mail-abschnitte.ts'

let fehler = 0
function pruefe(name: string, ok: boolean): void {
  console.log(`  ${ok ? '✔' : '✖'} ${name}`)
  if (!ok) fehler++
}

const URL_A = 'https://www.anime2you.de/news/1/'
const roh = (art: string, mehr: Record<string, unknown> = {}) => ({ art, am: '2023-02-09', platform: 'primevideo', sources: [URL_A], zitat: 'mit deutscher Synchro', veroeffentlichtAm: '2023-01-25', ...mehr })

console.log('\nLader: je Art, ohne sources kein Eintrag')
const gut: Record<string, Record<string, unknown>> = {
  lief: roh('lief'),
  abgang: roh('abgang'),
  rueckkehr: roh('rueckkehr'),
  disc: { art: 'disc', am: '2023-05-19', ausgabe: 'Blu-ray', sources: [URL_A] },
  messung: { art: 'messung', am: '2026-12-23', platform: 'primevideo', ton: 'Japanisch', gemessenAm: '2026-12-23', widerlegt: '2026-12-21', sources: [URL_A] },
}
for (const [art, e] of Object.entries(gut)) {
  pruefe(`${art}: vollständig ist in Ordnung`, fehlerAm(e).length === 0)
  pruefe(`${art}: ohne sources ein Fehler`, fehlerAm({ ...e, sources: [] }).some((f) => f.startsWith('sources')))
}
pruefe('unbekannte Art', fehlerAm(roh('neu')).join() === 'unbekannte art neu')
pruefe('kein Tag', fehlerAm(roh('lief', { am: '2023-02' })).length === 1)
pruefe('unbekannte Plattform', fehlerAm(roh('lief', { platform: 'xy' })).join() === 'unbekannte platform xy')
pruefe('ohne platform', fehlerAm(roh('lief', { platform: undefined })).length === 1)
pruefe('disc ohne ausgabe', fehlerAm({ ...gut.disc, ausgabe: undefined }).length === 1)
pruefe('Magazin ohne Zitat', fehlerAm(roh('abgang', { zitat: undefined })).length === 1)
pruefe('Magazin ohne Veröffentlichungstag', fehlerAm(roh('rueckkehr', { veroeffentlichtAm: undefined })).length === 1)
pruefe('Messung ohne ton', fehlerAm({ ...gut.messung, ton: undefined }).length === 1)
pruefe('Messung ohne gemessenAm', fehlerAm({ ...gut.messung, gemessenAm: undefined }).length === 1)
pruefe('widerlegt nur an messung', fehlerAm(roh('lief', { widerlegt: '2026-12-21' })).length === 1)
pruefe('Quelle ohne Adresse', fehlerAm(roh('lief', { sources: ['anime2you'] })).length === 1)
for (const art of ['lief', 'rueckkehr']) {
  pruefe(`${art}: Zitat ohne Ton ist ein Fehler`, fehlerAm(roh(art, { zitat: 'kann bei aniverse gestreamt werden' })).some((f) => f.startsWith('zitat nennt den Ton nicht')))
  pruefe(`${art}: „in Deutschland“ nennt keinen Ton`, fehlerAm(roh(art, { zitat: 'jetzt in Deutschland' })).length === 1)
}
for (const zitat of ['auf Deutsch', 'DRAMAtical Murder (Dub)', 'mit Synchro', 'deutsche Vertonung']) pruefe(`Ton genannt: ${zitat}`, fehlerAm(roh('lief', { zitat })).length === 0)
pruefe('abgang braucht kein Ton-Wort', fehlerAm(roh('abgang', { zitat: 'wird entfernt' })).length === 0)
const ungefaehr = { zitat: 'noch 30 Tage mit deutscher Vertonung', etwa: true }
pruefe('etwa am Abgang ist in Ordnung', fehlerAm(roh('abgang', ungefaehr)).length === 0)
pruefe('etwa nur am Abgang', fehlerAm(roh('lief', ungefaehr)).some((f) => f.startsWith('etwa nur')))
pruefe('etwa nicht zusammen mit spaetestens', fehlerAm(roh('abgang', { ...ungefaehr, spaetestens: true })).length === 1)
pruefe('etwa sagt „auf Deutsch“: Zitat muss den Ton nennen', fehlerAm(roh('abgang', { etwa: true, zitat: 'noch 30 Tage' })).length === 1)

const YAML = `- anilistId: 7
  eintraege:
    - { art: lief, am: '2023-02-09', platform: primevideo, kanal: Aniverse, sources: ['${URL_A}'], zitat: auf Deutsch, veroeffentlichtAm: '2023-01-25' }
    - { art: messung, am: '2026-12-23', platform: primevideo, ton: Japanisch, gemessenAm: '2026-12-23', widerlegt: '2026-12-21', sources: ['https://www.amazon.de/x'] }
    - { art: disc, am: '2023-05-19', ausgabe: Blu-ray, sources: ['https://www.anisearch.de/article/1'] }
    - { art: rueckkehr, am: '2026-12-21', platform: primevideo, sources: ['https://www.anime2you.de/news/2/'], zitat: Dub, veroeffentlichtAm: '2026-12-21' }
`
const geschichten = leseGeschichten(YAML)
const liste = geschichten[7]!
pruefe('Reihenfolge: neuestes zuerst, Messung unter ihrem Eintrag', liste.map((g) => g.art).join() === 'rueckkehr,messung,disc,lief')
pruefe('Beleg trägt Adresse, Name, Veröffentlichung', liste[3]!.beleg.url === URL_A && liste[3]!.beleg.name === 'anime2you.de' && liste[3]!.beleg.veroeffentlichtAm === '2023-01-25')
pruefe('ordneGeschichte ordnet jede Eingabefolge gleich', ordneGeschichte([...liste].reverse()).map((g) => g.art).join() === 'rueckkehr,messung,disc,lief')
pruefe('fruehereStreams: nur vor dem Tag, ohne Disc', fruehereStreams(geschichten, 7, '2023-02-10').length === 1 && fruehereStreams(geschichten, 7, '2023-02-09').length === 0)
const abbruch = (yaml: string): string => {
  try {
    return `gelesen: ${JSON.stringify(leseGeschichten(yaml))}`
  } catch (e) {
    return (e as Error).message
  }
}
pruefe('ein Eintrag ohne sources bricht ab und nennt Titel, Tag und Mangel', abbruch("- anilistId: 7\n  eintraege:\n    - { art: lief, am: '2023-02-09', platform: primevideo }\n") === 'data/titel-geschichte.yaml: 7 2023-02-09: sources fehlt; 7 2023-02-09: zitat oder veroeffentlichtAm fehlt')
pruefe('ein Titel ohne anilistId bricht ab, gekürzt genannt', abbruch(`- titel: ${'x'.repeat(100)}\n`) === `data/titel-geschichte.yaml: anilistId fehlt: {"titel":"${'x'.repeat(70)}`)
pruefe('ein Tag ohne Anführungszeichen bleibt Text', leseGeschichten(`- anilistId: 7\n  eintraege:\n    - { art: disc, am: 2023-05-19, ausgabe: DVD, sources: ['${URL_A}'] }\n`)[7]![0]!.am === '2023-05-19')
pruefe('Kennung wird in die Ausgabe-Kennung übersetzt', Object.keys(uebersetzeDatei('geschichte.json', { 7: [] }, (id) => id + 1000) as object).join() === '1007')
const ausYaml = leseGeschichten(`- anilistId: 7\n  eintraege:\n    - { art: abgang, am: '2026-03-03', etwa: true, platform: primevideo, sources: ['${URL_A}'], zitat: auf Deutsch, veroeffentlichtAm: '2026-02-01' }\n`)[7]!
pruefe('etwa kommt in der Ausgabe an', ausYaml[0]!.etwa === true && liste.every((g) => g.etwa === undefined))
const bemerkt = leseGeschichten(`- anilistId: 7\n  eintraege:\n    - { art: abgang, am: '2026-09-20', spaetestens: true, platform: netflix, sources: ['${URL_A}'], zitat: weg, veroeffentlichtAm: '2026-09-20' }\n`)[7]!
pruefe('spaetestens kommt in der Ausgabe an', bemerkt[0]!.spaetestens === true && liste.every((g) => g.spaetestens === undefined))
pruefe('der Messtag steht nur am Beleg der Messung', liste.map((g) => g.beleg.gemessenAm ?? '-').join() === '-,2026-12-23,-,-')

console.log('\nMeldungen: „erstmals“ und „Nach N Jahren“ entfallen')
const meldung = (m: Partial<NewsMeldung>): NewsMeldung => ({ art: 'angekuendigt', platform: 'primevideo', datum: '2026-12-21', ...m })
const eintrag = (m: NewsMeldung, titelId = 7, am = '2026-12-21'): NewsEintrag => ({ am, titelId, titel: 'T', slug: 't', meldungen: [m] })
const nach = (m: NewsMeldung, g = geschichten, titelId = 7, am?: string): NewsMeldung => ohneWiderlegteErstmaligkeit([eintrag(m, titelId, am)], g)[0]!.meldungen[0]!

const mitJahren = meldung({ jahre: 12, discSeitText: '3 Jahren', weiterer: true })
pruefe('„Nach N Jahren“ und Disc-Dauer weg, weiterer bleibt', nach(mitJahren).jahre === undefined && nach(mitJahren).discSeitText === undefined && nach(mitJahren).weiterer === true)
pruefe('der Satz sagt kein „endlich“ mehr', !newsSatz(nach(mitJahren)).includes('endlich') && newsSatz(mitJahren).includes('endlich'))
pruefe('anderer Titel bleibt', nach(mitJahren, geschichten, 8).jahre === 12)
const teil = { ...mitJahren, teilId: 7 }
pruefe('die Staffel der Meldung zählt, nicht der Titel des Eintrags', nach(teil, geschichten, 8).jahre === undefined && nach({ ...mitJahren, teilId: 8 }).jahre === 12)
const berichtigt = ohneWiderlegteErstmaligkeit([eintrag(mitJahren)], geschichten)[0]!
pruefe('der Eintrag selbst bleibt', berichtigt.titelId === 7 && berichtigt.am === '2026-12-21' && berichtigt.slug === 't')
const belegt = fruehererStreamBelegt(geschichten)
pruefe('Urteil: Ankündigung nach ihrem Termin, neu nach dem Tag des Eintrags', !belegt(eintrag(mitJahren), meldung({ datum: '2023-02-09' })) && belegt(eintrag(mitJahren), meldung({ art: 'neu', datum: '2023-02-09' })) && !belegt(eintrag(mitJahren, 7, '2023-02-09'), meldung({ art: 'neu' })))
pruefe('Stream erst nach dem Tag: bleibt', nach(meldung({ jahre: 12, datum: '2023-02-09' })).jahre === 12)
const nurDisc = { 7: liste.filter((g) => g.art === 'disc') }
pruefe('eine Disc ist kein früherer Stream', nach(mitJahren, nurDisc).jahre === 12)
const nurAbgang = { 7: [{ ...liste[3]!, art: 'abgang' as const }] }
pruefe('ein Abgang belegt den früheren Stream', nach(mitJahren, nurAbgang).jahre === undefined)
const neu = meldung({ art: 'neu', datum: undefined })
pruefe('neu beim selben Anbieter: „wieder“', nach(neu).frueher === 'gleich' && newsSatz(nach(neu)).startsWith('Wieder'))
pruefe('neu bei anderem Anbieter: nicht „erstmals“, nicht „wieder“', nach({ ...neu, platform: 'crunchyroll' }).frueher === 'anderer' && newsSatz(nach({ ...neu, platform: 'crunchyroll' })).startsWith('Jetzt mit'))
pruefe('der Newsletter sagt denselben Satz wie die Seite', [neu, nach(neu), nach({ ...neu, platform: 'crunchyroll' }), nach({ ...neu, weiterer: true })].every((m) => mailSatz(m) === newsSatz(m)) && mailSatz(nach(neu)) === 'Wieder mit deutscher Synchro bei Prime Video' && mailSatz(nach({ ...neu, platform: 'crunchyroll' })) === 'Jetzt mit deutscher Synchro bei Crunchyroll')
pruefe('Art-Marke sagt nicht mehr „Neu“', artLabel(nach(neu)) === 'Wieder auf Deutsch' && artLabel(neu) === 'Neu auf Deutsch')
pruefe('Art-Marke der Ankündigung bleibt', artLabel(meldung({})) === 'Angekündigt' && artLabel(meldung({ weiterer: true })) === 'Angekündigt')
pruefe('Weiterer Anbieter: die Pille nennt ihn statt „Neu auf Deutsch“ (Durarara!! bei ADN, 27.12.2026)', artLabel({ ...neu, platform: 'adn', anbieter: undefined, weiterer: true }) === 'Neu bei ADN')
pruefe('Zwei Meldungen bei einem Anbieter: ein Name; bei zweien die Zahl', gruppenLabel('neuBei', [{ ...neu, platform: 'adn', weiterer: true }, { ...neu, platform: 'adn', weiterer: true }]) === 'Neu bei ADN' && gruppenLabel('neuBei', [{ ...neu, platform: 'adn', weiterer: true }, { ...neu, platform: 'netflix', weiterer: true }]) === 'Neu bei 2 Anbietern')
pruefe('Erste deutsche Fassung und weiterer Anbieter sind getrennte Filter', gruppeVon({ art: 'neu' }) === 'neu' && gruppeVon({ art: 'neu', weiterer: true }) === 'neuBei' && gruppeVon({ art: 'angekuendigt', weiterer: true }) === 'angekuendigt')
pruefe('neu zählt nach dem Tag des Eintrags', nach({ ...neu, datum: '2030-01-01' }, geschichten, 7, '2023-01-01').frueher === undefined)
pruefe('„auch bei“ bleibt „auch bei“', nach({ ...neu, weiterer: true }).frueher === undefined)
pruefe('„auch bei“ mit Jahren: Jahre weg, kein „wieder“', nach({ ...neu, weiterer: true, jahre: 9 }).jahre === undefined && nach({ ...neu, weiterer: true, jahre: 9 }).frueher === undefined)
pruefe('sagtErstmals: Jahre, Disc-Dauer, erstes neu', sagtErstmals(meldung({ jahre: 5 })) && sagtErstmals(meldung({ discSeitText: 'x' })) && sagtErstmals(neu))
pruefe('sagtErstmals: Ankündigung ohne Jahre und „auch bei“ nicht', !sagtErstmals(meldung({})) && !sagtErstmals({ ...neu, weiterer: true }) && !sagtErstmals({ ...neu, frueher: 'gleich' }))
const vorher = [eintrag(meldung({ jahre: 12 }))]
const jetzt = [eintrag(meldung({}))]
pruefe('Wächter: belegtes Wegfallen ist kein Fehler', felderAenderungen(vorher, jetzt, fruehererStreamBelegt(geschichten)).length === 0)
pruefe('Wächter: ohne Geschichte rot', felderAenderungen(vorher, jetzt).length === 1)
pruefe('Wächter: auch die Disc-Dauer darf wegfallen, „auch bei“ nicht', felderAenderungen([eintrag(meldung({ discSeitText: '3 Jahren' }))], jetzt, belegt).length === 0 && felderAenderungen([eintrag(meldung({ weiterer: true }))], jetzt, belegt).length === 1)
pruefe('Wächter: die Staffel der Meldung zählt', felderAenderungen([eintrag(teil, 8)], [eintrag({ ...teil, jahre: undefined, discSeitText: undefined }, 8)], belegt).length === 0)
pruefe('Wächter: andere Zahl bleibt rot', felderAenderungen(vorher, [eintrag(meldung({ jahre: 11 }))], fruehererStreamBelegt(geschichten)).length === 1)

console.log('\nPanel')
const zeile = (am: string, quelle: string): Zeile => ({ am, teilId: 7, m: { art: 'folgen', platform: 'primevideo', von: 1, quelle } })
const posten = mitGeschichte([zeile('2027-01-01', 'https://x.de/neu'), zeile('2026-12-21', 'https://www.anime2you.de/news/2/'), zeile('2024-01-01', 'https://x.de/alt'), zeile('2020-01-01', 'https://x.de/uralt')], liste)
pruefe('Meldung und Geschichte nach Tag, gleiche Quelle einmal', posten.map((p) => p.eintrag?.art ?? p.am).join() === '2027-01-01,rueckkehr,messung,2024-01-01,disc,lief,2020-01-01')
pruefe('jeder Posten trägt seinen Tag und seine Meldung', posten.every((p) => p.am === (p.eintrag ?? p.meldung)?.am))
pruefe('am selben Tag steht die Geschichte vor der Meldung', mitGeschichte([zeile('2023-05-19', 'https://x.de/tag')], liste).map((p) => p.eintrag?.art ?? 'meldung').join() === 'rueckkehr,messung,disc,meldung,lief')
pruefe('gleiche Adresse im Beleg zählt auch', mitGeschichte([{ ...zeile('2026-12-21', ''), m: { art: 'folgen', belege: [{ url: URL_A, name: 'a' }] } }], liste).length === liste.length)
const allein = mitGeschichte([zeile('2026-12-22', 'https://x.de/n')], liste.filter((g) => g.art === 'messung'))
pruefe('die Messung steht am Platz des widerlegten Tags, auch ohne ihn', allein[0]!.meldung?.am === '2026-12-22' && allein[1]!.eintrag?.art === 'messung')

const data = { releaseBySlug: new Map(), releases: [], titleById: new Map() } as unknown as Dataset
const erst = { id: 7, deErstausgabe: { von: '2023-05-19', synchro: true, publisher: 'Verlag X' } } as never
const html = (g: GeschichteEintrag[]) => renderToStaticMarkup(h(NeuigkeitenKarte, { data, zeilen: [], erst, geschichte: g }))
const voll = html(liste)
const saetze = ['Laut anime2you.de zurück bei Prime Video, auf Deutsch', 'Prime Video führt nur Japanisch', 'Auf Blu-ray erschienen', 'Laut anime2you.de auf Deutsch bei Prime Video (Aniverse)']
pruefe('alle vier stehen offen, in Reihenfolge', saetze.every((s, i) => voll.indexOf(s) > (i ? voll.indexOf(saetze[i - 1]!) : 0)))
pruefe('Marken je Art', ['Rückkehr', 'Nachgeprüft', 'Disc', 'Start'].every((m) => voll.includes(`>${m}</span>`)))
const FARBEN = { lief: 'gut', abgang: 'leise', rueckkehr: 'info', disc: 'favorit', messung: 'warnung' }
const abgang: GeschichteEintrag = { art: 'abgang', am: '2026-09-20', platform: 'netflix', beleg: { url: URL_A, name: 'anime2you.de' } }
/* Ohne Erstausgabe: ihre Zeile trägt dieselbe Farbe wie `lief`. */
const nurEintrag = (g: GeschichteEintrag) => renderToStaticMarkup(h(NeuigkeitenKarte, { data, zeilen: [], geschichte: [g] }))
for (const g of [...liste, abgang]) pruefe(`Farbe je Art: ${g.art}`, new RegExp(`<span[^>]*rounded-full[^>]*bg-ak-${FARBEN[g.art]}[" -]`).test(nurEintrag(g)) && new RegExp(`<span[^>]*font-semibold[^>]*text-ak-${FARBEN[g.art]}[" -]`).test(nurEintrag(g)))
pruefe('Marke Abgang', nurEintrag(abgang).includes('>Abgang</span>'))
const ohneDisc = liste.filter((g) => g.art !== 'disc')
const zaehler = (seite: string): string | undefined => /tabular-nums[^>]*>([0-9]+)</.exec(seite)?.[1]
pruefe('Überschrift und Zähler: vier Einträge; ohne Disc drei und die Erstausgabe', voll.includes('Neuigkeiten') && zaehler(voll) === '4' && zaehler(html(ohneDisc)) === '4')
const fuenf = html([...ohneDisc, abgang, { ...abgang, am: '2021-01-01' }])
pruefe('genau fünf: kein Knopf, keine sechste Zeile', !fuenf.includes('Alle 5 Meldungen') && !fuenf.includes('Verlag X') && zaehler(fuenf) === '6')
pruefe('Erstausgabe nicht doppelt', !voll.includes('Verlag X'))
pruefe('Erstausgabe auch bei kurzer Geschichte nicht doppelt', !html(liste.filter((g) => g.art === 'disc')).includes('Verlag X'))
pruefe('ohne Disc in der Geschichte bleibt die Erstausgabe', html(liste.filter((g) => g.art !== 'disc')).includes('Verlag X'))
pruefe('Abgang mit Tag', html([abgang]).includes('Laut anime2you.de nicht mehr bei Netflix'))
pruefe('Abgang ohne genauen Tag', html([{ ...abgang, spaetestens: true }]).includes('Seit spätestens 20.09.2026 nicht mehr bei Netflix'))
const sechs = html([...liste, { ...abgang, am: '2021-01-01' }, { ...abgang, am: '2020-01-01', platform: 'disneyplus' }])
pruefe('fünf stehen offen, der sechste hinter „mehr“', sechs.includes('nicht mehr bei Netflix') && !sechs.includes('nicht mehr bei Disney+') && sechs.includes('Alle 6 Meldungen'))
const frist: GeschichteEintrag = { art: 'abgang', am: '2026-03-03', etwa: true, platform: 'primevideo', beleg: { url: URL_A, name: 'anime2you.de' } }
pruefe('ungefährer Abgang: kein genauer Tag, Prime ohne Aufpreis', html([frist]).includes('Laut anime2you.de bis etwa Anfang März 2026 in Prime enthalten, auf Deutsch') && html([frist]).includes('>≈ 03.2026<') && !html([frist]).includes('03.03.2026'))
pruefe('ungefährer Abgang im Kanal nennt den Kanal', html([{ ...frist, kanal: 'Aniverse' }]).includes('bei Prime Video (Aniverse), auf Deutsch'))
pruefe('ungefährer Abgang bei anderem Anbieter', html([{ ...frist, platform: 'netflix' }]).includes('bis etwa Anfang März 2026 bei Netflix, auf Deutsch'))
pruefe('Anfang, Mitte, Ende', ['2026-03-10', '2026-03-11', '2026-03-20', '2026-03-21'].map(ungefaehrText).join() === 'Anfang März 2026,Mitte März 2026,Mitte März 2026,Ende März 2026')

console.log('\nSeiten-Detektiv DD-56')
const bestandVon = (m: NewsMeldung, g = geschichten) => ({ titles: [{ id: 7, slug: 't-7', titleDe: 'Sieben' }], news: [eintrag(m)], geschichten: g }) as never
const fund = erstmalsTrotzGeschichte(bestandVon(mitJahren))
pruefe('„Nach N Jahren“ trotz früherem Stream ist ein Fund', fund.id === 'DD-56' && fund.geprueft === 1 && fund.treffer.length === 1 && fund.treffer[0]!.ort === '/t/t-7/' && fund.treffer[0]!.text.startsWith('Sieben'))
pruefe('Fund nennt Schlüssel, Regel und Folge', fund.treffer[0]!.schluessel === '7|2026-12-21|angekuendigt' && fund.name === 'Meldung sagt „neu“ trotz früherem deutschem Stream' && fund.folge === 'Besucher liest „erstmals“ oder „endlich“ zu etwas, das es schon gab')
pruefe('die Staffel der Meldung zählt', erstmalsTrotzGeschichte(bestandVon({ ...mitJahren, teilId: 8 })).treffer.length === 0)
pruefe('ohne Geschichte kein Fund', erstmalsTrotzGeschichte(bestandVon(mitJahren, {})).treffer.length === 0)
pruefe('berichtigte Meldung zählt nicht', erstmalsTrotzGeschichte(bestandVon(nach(mitJahren))).geprueft === 0)

if (fehler) {
  console.error(`\n${fehler} Prüfung(en) rot.`)
  process.exit(1)
}
console.log('\nBelegte Geschichte je Titel: alles grün.')
