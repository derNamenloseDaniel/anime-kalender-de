/**
 * Meldungen, deren Name auf mehrere Titel oder nur ungefähr passt (02.01.2027), durch den echten Abholer `fetch-pruefungen.ts`, als Prozess
 * gegen eine Wegwerf-Wurzel (`AK_ROOT`) und die Attrappe `tools/anbieterstaffeln-mock.mjs`. Namen und Folgenzahlen sind die der echten
 * Fälle, die Kennungen Testkennungen. Die Regeln für sich prüft `check-titel-unter-mehreren.ts`.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { MIRACULOUS_ZEILEN } from './fixtures/miraculous-teile.ts'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')
const mock = pathToFileURL(join(wurzel, 'tools/anbieterstaffeln-mock.mjs')).href
const LISTE = 'daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md'
const fehler: string[] = []
const gleich = (was: string, ist: unknown, soll: unknown): void => {
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${was}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const prime = (kennung: string) => `https://www.amazon.de/dp/${kennung}`
type Glied = [id: number, name: string, folgen: number, start: string, format?: string, englisch?: string]
const REIHEN: Glied[][] = [
  [[900101, 'Oshi no Ko: Mein Star', 11, '2023-04-12'], [900102, 'Oshi no Ko: Mein Star', 13, '2024-07-03'], [900103, 'Oshi no Ko: Mein Star', 11, '2026-01-14']],
  [[900111, 'Demon Slave: The Chained Soldier', 12, '2024-01-04'], [900112, 'Demon Slave: Staffel 2', 12, '2026-01-08']],
  [[900121, 'Rilakkuma und Kaoru', 13, '2019-04-19', 'ONA'], [900122, 'Rilakkumas Abenteuer im Vergnügungspark', 8, '2022-08-25', 'ONA', "Rilakkuma's Theme Park Adventure"]],
  [[900131, 'Super Kickers 2006', 52, '2001-10-07'], [900132, 'Captain Tsubasa', 52, '2018-04-03', 'TV', 'Captain Tsubasa (2018)'], [900133, 'Captain Tsubasa: Staffel 2 - Die Junioren', 39, '2023-10-01']],
  [[900141, 'Fairy Tail', 175, '2009-10-12'], [900142, 'Fairy Tail', 102, '2014-04-05']],
  [
    [900151, 'Miraculous: Geschichten von Ladybug und Cat Noir', 26, '2015-09-01'],
    [900152, 'Miraculous: Eine böse Weihnachtsüberraschung', 1, '2017-02-22', 'SPECIAL'],
    [900153, 'Miraculous: Geschichten von Ladybug und Cat Noir Staffel 2', 25, '2018-04-02'],
    [900154, 'Miraculous: Geschichten von Ladybug und Cat Noir Staffel 3', 26, '2019-09-05'],
    [900155, 'Miraculous World: New York, United Heroez', 1, '2021-02-11', 'SPECIAL'],
    [900156, 'Miraculous: Geschichten von Ladybug und Cat Noir Staffel 4', 26, '2022-12-26'],
  ],
]
const wege: Record<number, string> = { 900151: 'B0B6HHFR44' }
const titel = REIHEN.flatMap((r) => r.map(([id, titleDe, episodes, jpStart, format = 'TV', titleEn]) => ({ id, titleDe, titleEn, format, episodes, jpYear: Number(jpStart.slice(0, 4)), franchiseId: r[0]![0], streams: wege[id] ? [{ platform: 'primevideo', url: prime(wege[id]) }] : [] })))
const reihen = Object.fromEntries(REIHEN.map((r) => [r[0]![0], r.map(([id, name, episodes, jpStart, format = 'TV']) => ({ id, name, episodes, jpStart, format }))]))

let naechste = 950000
const meldung = (dazu: object) => ({ id: ++naechste, plattform: 'primevideo', sprachen: '["Deutsch"]', befund: 'dub', titel: '', serientitel: null, folgen: null, folge_nr: null, staffel: null, staffeln: null, notiz: '', teil_von: null, teil_bis: null, gemeldet_am: '2026-11-01T10:00:00Z', seiten_kennung: null, titel_id: null, folge: null, ...dazu })
const NETFLIX = 'https://www.netflix.com/title/900100'
const ADN = 'https://animationdigitalnetwork.com/de/video/'
const reiheVon = (n: number) => Array.from({ length: n }, (_, i) => i + 1)
const oshi = reiheVon(24).map((n) => meldung({ plattform: 'netflix', url: NETFLIX, serientitel: 'Oshi no Ko: Mein Star', befund: n <= 11 ? 'dub' : 'kein_dub', folge_nr: n, staffel: n <= 11 ? 1 : 2, staffeln: '[{"seq":1,"name":"St. 1","folgen":11,"erste":1},{"seq":2,"name":"St. 2","folgen":13,"erste":12}]' }))
const adn = (seite: string, name: string, staffel: number, n: number) => meldung({ plattform: 'adn', url: `${ADN}${seite}`, serientitel: name, befund: 'kein_dub', sprachen: '["Japanisch"]', folge_nr: n, staffel, seiten_kennung: 'EPS' })
const sklave = [1, 2].flatMap((s) => reiheVon(12).map((n) => adn('1125-demon-slave', 'Demon Slave', s, n)))
const rilakkuma = reiheVon(31).map((n) => adn('1381-rilakkuma', 'Rilakkuma', 1, n))
const KANAL = 'Amazon-Seite B0GC9MPBHQ: nur 40 von 91 Folgen geladen — Rest ungeprüft, Abos: crunchyrollde — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg'
const tsubasa = reiheVon(40).map((i) => meldung({ url: prime('B0GC9MPBHQ'), titel: 'Captain Tsubasa (2018)', befund: i === 1 ? 'kein_dub' : 'dub', folgen: 1, folge_nr: 51 + i, staffel: 1, seiten_kennung: 'B0GC9MPBHQ', notiz: KANAL }))
const fairy = reiheVon(24).map((n) => meldung({ url: prime('B0CHBX8CM2'), titel: 'Fairy Tail', folgen: 1, folge_nr: n, staffel: 1, seiten_kennung: 'B0CHBX8CM2', notiz: 'Amazon-Seite B0CHBX8CM2: alle 24 Folgen geprüft' }))
/* Je Teil eine Meldung; Teil 1 ist längst abgehakt und hieß nach dem Auftrag. */
const groessen = new Map<string, { nr: number; folgen: number }>()
for (const [teil, nr] of MIRACULOUS_ZEILEN) groessen.set(teil, { nr, folgen: (groessen.get(teil)?.folgen ?? 0) + 1 })
const teile = [...groessen].map(([teil, { nr, folgen }]) => meldung({ url: prime(teil), titel: 'Miraculous', folgen, staffel: nr, seiten_kennung: teil, notiz: `Amazon-Seite ${teil}: alle ${folgen} Folgen geprüft, laut Adresse Staffel ${nr}` }))
const erster = { ...teile[0]!, titel: 'Miraculous: Geschichten von Ladybug und Cat Noir', url: 'https://www.amazon.de/s?k=Miraculous&i=instant-video' }
const offeneTeile = teile.slice(1)

function lauf(offen: unknown[], alle: unknown[]) {
  const tmp = mkdtempSync(join(tmpdir(), 'titel-unter-mehreren-'))
  try {
    for (const ordner of ['data/curated', 'public/data', 'extension', 'daniel-zum-abarbeiten/listen']) mkdirSync(join(tmp, ordner), { recursive: true })
    writeFileSync(join(tmp, 'public/data/titles.json'), JSON.stringify(titel))
    writeFileSync(join(tmp, 'public/data/franchises.json'), JSON.stringify(reihen))
    for (const datei of ['cartoons', 'ohne-synchro']) writeFileSync(join(tmp, `public/data/${datei}.json`), '[]')
    writeFileSync(join(tmp, 'public/data/ohne-synchro-namen.json'), JSON.stringify([{ id: 900123, titleEn: 'RILAKKUMA' }]))
    /* Die Kanal-Seite steht wie im echten Bestand schon an der ersten der beiden Staffeln; die zweite ist dort ein bekannter Altfall. */
    writeFileSync(join(tmp, 'data/prime-zugeordnet.json'), JSON.stringify({ [prime('B0GC9MPBHQ')]: { titleId: 900132, plattform: 'primevideo', seite: 'B0GC9MPBHQ' } }))
    writeFileSync(join(tmp, 'data/adn-staffelzuordnung.yaml'), '900111: 1\n900112: 2\n')
    writeFileSync(join(tmp, 'data/dub-confirmed.yaml'), '# leer\n')
    writeFileSync(join(tmp, 'meldungen.json'), JSON.stringify({ offen, alle }))
    const r = spawnSync(process.execPath, [tsx, '--import', mock, join(wurzel, 'pipeline/fetch-pruefungen.ts')], {
      cwd: wurzel,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp, AK_MELDUNGEN: join(tmp, 'meldungen.json'), AK_NOTIZSEITE_ALTFAELLE: '["900133@B0GC9MPBHQ"]' },
    })
    const ausgabe = `${r.stdout}\n${r.stderr}`
    if (r.status !== 0 || !ausgabe.includes('Prüfungen abgeholt')) fehler.push(`Lauf endete mit ${r.status}: ${ausgabe.slice(-800)}`)
    const lies = (datei: string): string => (existsSync(join(tmp, datei)) ? readFileSync(join(tmp, datei), 'utf8') : '')
    return {
      ausgabe,
      belege: lies('data/dub-confirmed.yaml').split('\n- ').slice(1),
      erledigt: new Set(JSON.parse(lies('data/cache/quittung-offen/pruefungen-abhaken.json') || '[]') as number[]),
      liegen: JSON.parse(lies('data/meldungen-liegen.json') || '{"liegt":{},"verworfen":[]}') as { liegt: Record<string, number[]>; verworfen: { id: number; url: string; plattform: string; grund: string; am: string }[] },
      liste: lies(LISTE),
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const offen = [...oshi, ...sklave, ...rilakkuma, ...tsubasa, ...fairy, ...offeneTeile]
const erg = lauf(offen, [erster, ...offen.filter((m) => m.plattform === 'primevideo')])
const zahl = (menge: { id: number }[]) => menge.filter((m) => erg.erledigt.has(m.id)).length
/** Je Beleg des Titels: Ende der Adresse, Urteil, Bereiche. */
const belegt = (id: number) =>
  erg.belege
    .filter((b) => b.startsWith(`anilistId: ${id}\n`))
    .map((b) => [/url: \S*\/(\S+)/.exec(b)?.[1], /\n {2}dub: (\w+)/.exec(b)?.[1] ?? 'offen', ...[...b.matchAll(/from: (\d+)\s+to: (\d+)/g)].map((m) => `${m[1]}-${m[2]}`)].join(' '))
const grund = (m: { id: number }) => Object.entries(erg.liegen.liegt).find(([, ids]) => ids.includes(m.id))?.[0]

gleich('Oshi no Ko: alle 24 abgehakt', zahl(oshi), 24)
gleich('Oshi no Ko: Staffel 1 deutsch, 2 nicht, 3 führt Netflix nicht', [900101, 900102, 900103].map(belegt), [['900100 true'], ['900100 false'], []])
gleich('Demon Slave: beide Staffeln ohne Deutsch', [zahl(sklave), belegt(900111), belegt(900112)], [24, ['1125-demon-slave false'], ['1125-demon-slave false']])
gleich('Rilakkuma: meint das Werk ohne Synchro, mit Grund abgehakt', [zahl(rilakkuma), belegt(900121), belegt(900122), erg.liegen.verworfen.length, erg.liegen.verworfen[0]?.grund], [31, [], [], 31, '„kein Deutsch“ zu einer Adresse, die bei uns nirgends steht'])
gleich('Rilakkuma: der Vermerk nennt Seite, Anbieter und Tag', [erg.liegen.verworfen[0]?.url, erg.liegen.verworfen[0]?.plattform, /^\d{4}-\d\d-\d\d$/.test(erg.liegen.verworfen[0]?.am ?? '')], [`${ADN}1381-rilakkuma`, 'adn', true])
gleich('Captain Tsubasa: 53–91 sind Staffel 2, das Nein einer Kanal-Seite ist kein Urteil', [zahl(tsubasa), belegt(900131), belegt(900132), belegt(900133)], [40, [], ['B0GC9MPBHQ offen'], ['B0GC9MPBHQ true']])
gleich('Fairy Tail: unberührt', [zahl(fairy), belegt(900141), belegt(900142), grund(fairy[0]!)], [0, [], [], 'Mehrere Titel passen zu „Fairy Tail“: Folgen vergleichen'])
gleich('Miraculous: 17 Teile zugeordnet', zahl(offeneTeile), 17)
gleich('Miraculous Staffel 1: Teil 2 bis 4', belegt(900151), ['B07CP3QFQF true 9-14', 'B07CNY45W9 true 15-20', 'B07CNZFKW2 true 21-26'])
gleich('Miraculous: der Teil mit einer Folge ist das Special', belegt(900152), ['B07KPQMTB2 true'])
gleich('Miraculous Staffel 2: Teil 6 bis 9', belegt(900153), ['B07YSXN8BT true 1-6', 'B07YSY5HNZ true 7-12', 'B07YSY1JBW true 13-18', 'B07YSY2FRC true 19-25'])
gleich('Miraculous Staffel 3: Teil 10 bis 14', belegt(900154), ['B08FJFLTFX true 1-6', 'B08FJFQXJV true 7-12', 'B08FJGWHKZ true 13-13', 'B08FJFBG23 true 14-19', 'B08FJFTKVG true 20-26'])
gleich('Miraculous Staffel 4: Teil 15 bis 18', belegt(900156), ['B09QFK7MJJ true 1-7', 'B09TYDQLM7 true 8-14', 'B0B8NHND1X true 15-20', 'B0B8K6M735 true 21-26'])
gleich('Miraculous: ein anderes Special bekommt nichts', belegt(900155), [])
const dahinter = offeneTeile.filter((m) => !erg.erledigt.has(m.id))
gleich('Miraculous: die Teile nach Staffel 4 bleiben offen, mit Grund', [...new Set(dahinter.slice(0, 6).map(grund))], ['Teil einer Staffel, die wir nicht führen: Staffel anlegen'])
gleich('Miraculous: der Grund steht in der Arbeitsliste', erg.liste.split('\n').filter((z) => z.includes('| Miraculous |') && z.includes('Staffel anlegen')).length, 6)

gleich('Das Protokoll nennt Titel und offene Teile', [erg.ausgabe.includes(`„Miraculous“ (${prime('B07YSXN8BT')}, Staffel 6): titel 900153`), erg.ausgabe.includes(`„Miraculous“ (${prime('B0CB1VTN1K')}, Staffel 19): Teil einer Staffel, die wir nicht führen`), erg.ausgabe.includes('Staffel 1): titel 900101, 900102')], [true, true, true])

/* Gegenproben mit denselben Seiten: je Lauf fehlt das Merkmal, das oben entschieden hat. */
const ohneErsten = lauf(offeneTeile, offeneTeile)
gleich('Miraculous ohne Teil 1: nichts zugeordnet', [ohneErsten.erledigt.size, ohneErsten.belege.length], [0, 0])
const halb = [...sklave.slice(0, 23), ...rilakkuma.slice(0, 21), ...oshi.map((m) => ({ ...m, staffeln: '[{"seq":1,"name":"St. 1","folgen":11,"erste":1},{"seq":2,"name":"St. 2","folgen":12,"erste":12}]' }))]
const unpassend = lauf(halb, [])
gleich('Andere Folgenzahl: Demon Slave, Rilakkuma und Oshi no Ko bleiben offen', [unpassend.erledigt.size, unpassend.belege.length, unpassend.liegen.verworfen.length], [0, 0, 0])
const deutsch = lauf(rilakkuma.map((m) => ({ ...m, befund: 'dub', sprachen: '["Deutsch"]' })), [])
gleich('Rilakkuma mit deutschem Ton: bleibt offen und nennt das Werk', [deutsch.erledigt.size, Object.keys(deutsch.liegen.liegt)], [0, ['Titel steht im Katalog ohne Synchro: Seite als Verweis und Synchro-Beleg eintragen']])
gleich('Rilakkuma zählt nicht als Seite aus dem Kasten', deutsch.ausgabe.includes('Unbekannte Prime-Seiten'), false)
const mitWeg = lauf(tsubasa.map((m, i) => (i ? m : { ...m, befund: 'weg' })), [])
gleich('Captain Tsubasa mit einem „nicht verfügbar“: bleibt offen', [mitWeg.erledigt.size, mitWeg.belege.length], [0, 0])
const kanalJa = meldung({ url: prime('B0B6HHFR44'), titel: 'Miraculous: Geschichten von Ladybug und Cat Noir', folgen: 8, seiten_kennung: 'B0B6HHFR44', notiz: 'Amazon-Seite B0B6HHFR44: alle 8 Folgen geprüft — ACHTUNG: Kanal-Titel' })
const gekennzeichnet = lauf([...tsubasa.map((m) => ({ ...m, notiz: `${m.notiz}, unbekannt=1` })), kanalJa], [])
gleich('Seite aus dem Kasten „Nicht auf der Prüfliste“: eigener Weg, bleibt offen', tsubasa.filter((m) => gekennzeichnet.erledigt.has(m.id)).length, 0)
gleich('Ein Ja ohne Folgenbereiche auf einer Kanal-Seite bleibt ein Ja', [gekennzeichnet.belege.length, gekennzeichnet.belege[0]?.includes('kanalMessung: ja')], [1, true])

if (fehler.length) {
  console.error(fehler.join('\n'))
  process.exit(1)
}
console.log('Titel unter mehreren, Lauf: alle Fälle grün')
