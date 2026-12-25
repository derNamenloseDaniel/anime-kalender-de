/**
 * Zusicherung: **Ein leerer Originalblock nimmt einer Serie nicht ihr Deutsch, solange die Staffelliste den deutschen Block noch führt** (21.12.2026).
 *
 * Fixture: Haikyu!! (GY8VM8MWY) aus dem Rohabruf vom 21.12.2026, gekürzt auf zwei Staffeln: Originalblock GRZX4P4XY mit 0 Folgen, deutscher Block G63VC232D;
 * dazu „TO THE TOP“ mit 1 Folge im Originalblock (vorher 25). Demon Slayer Staffel 1 (GRW4JP20Y) führt keine deutsche Fassung mehr: Das Nein bleibt.
 * Die Folgen des deutschen Blocks sind nachgestellt (nie abgerufen), in der Form der übrigen Folgen. Verdrahtung über `bearbeiteAdresse`. Läuft in `check:logic`.
 */
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import type { CrQuelle } from './lib/crunchyroll-api.ts'
import { bearbeiteAdresse, vorherDeutsch, type AdressKontext } from './lib/cr-dub-adresse.ts'
import { serieLesen, summeDeutsch } from './lib/crunchyroll-lesen.ts'

const fehler: string[] = []
let pruefungen = 0
const gleich = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const SERIE = 'GY8VM8MWY'
const URL_ = 'https://www.crunchyroll.com/de/haikyu'
const fassungen = (jp: string, de?: string) => [{ audio_locale: 'ja-JP', guid: jp, original: true }, ...(de ? [{ audio_locale: 'de-DE', guid: de, original: false }] : [])]
const block = (id: string, titel: string, jp: string, de?: string) => ({ id, title: titel, audio_locale: id === jp ? 'ja-JP' : 'de-DE', versions: fassungen(jp, de) })
/** Folge des Originalblocks: eigene Kennung japanisch, `versions` nennt die deutsche. */
const original = (nr: number, praefix: string, deutsch = true) => ({ id: `${praefix}J${nr}`, episode_number: nr, versions: fassungen(`${praefix}J${nr}`, deutsch ? `${praefix}D${nr}` : undefined) })
/** Dieselbe Folge im deutschen Block: eigene Kennung ist die deutsche. */
const deutsch = (nr: number, praefix: string) => ({ ...original(nr, praefix), id: `${praefix}D${nr}` })
const reihe = <T>(n: number, f: (nr: number) => T): T[] => Array.from({ length: n }, (_, i) => f(i + 1))

const S1 = [block('GRZX4P4XY', 'HAIKYU!!', 'GRZX4P4XY', 'G63VC232D'), block('G63VC232D', 'HAIKYU!!', 'GRZX4P4XY', 'G63VC232D')]
const TOP = [block('GYVD55XXY', 'HAIKYU!! TO THE TOP', 'GYVD55XXY', 'GY8VCPWPM'), block('GY8VCPWPM', 'HAIKYU!! TO THE TOP', 'GYVD55XXY', 'GY8VCPWPM')]

function quelle(staffeln: object[], folgen: Record<string, object[] | undefined>) {
  const gefragt: string[] = []
  const huelle = <T>(data: T[]) => ({ roh: JSON.stringify({ items: data }), data })
  const q = {
    katalog: 'de',
    ausArchiv: true,
    staffeln: async () => huelle(staffeln),
    folgen: async (id: string) => (gefragt.push(id), folgen[id] ? huelle(folgen[id]!) : undefined),
    objekte: async () => huelle([]),
  } as unknown as CrQuelle
  return { q, gefragt }
}
const zahlen = (s: CrSerie) => s.staffeln?.map((x) => `${x.name} ${x.deutsch}/${x.folgen}`)
const lies = (q: CrQuelle, vorher?: number) => serieLesen(q, URL_, SERIE, undefined, vorher)

{
  const { q, gefragt } = quelle(S1, { GRZX4P4XY: [], G63VC232D: reihe(25, (n) => deutsch(n, 'A')) })
  gleich('leerer Originalblock: der deutsche Block zählt', zahlen(await lies(q)), ['HAIKYU!! 25/25'])
  gleich('leerer Originalblock: beide Blöcke gefragt', gefragt, ['GRZX4P4XY', 'G63VC232D'])
}
{
  const { q } = quelle(S1, { GRZX4P4XY: reihe(3, (n) => original(n, 'A', false)), G63VC232D: [deutsch(1, 'A'), deutsch(2, 'A')] })
  gleich('Originalblock ohne Deutsch: „2 von 3“ bleibt ablesbar', zahlen(await lies(q)), ['HAIKYU!! 2/3'])
}
{
  const folgen = { GYVD55XXY: [original(25, 'T')], GY8VCPWPM: reihe(25, (n) => deutsch(n, 'T')) }
  const geschrumpft = quelle(TOP, folgen)
  const s = await lies(geschrumpft.q, 25)
  gleich('weniger Deutsch als vorher: nachgefragt, keine Folge doppelt', [zahlen(s), s.staffeln?.[0]?.kacheln, s.staffeln?.[0]?.deutscheFolgen?.length], [['HAIKYU!! TO THE TOP 25/25'], 25, 25])
  const gleichViel = quelle(TOP, folgen)
  await lies(gleichViel.q, 1)
  gleich('genau so viel Deutsch wie vorher: kein zweiter Abruf', gleichViel.gefragt, ['GYVD55XXY'])
  const neu = quelle(TOP, folgen)
  await lies(neu.q)
  gleich('Serie ohne früheren Stand, Deutsch vorhanden: kein zweiter Abruf', neu.gefragt, ['GYVD55XXY'])
}
{
  const { q, gefragt } = quelle([block('GRW4JP20Y', 'Unwavering Resolve Arc', 'GRW4JP20Y')], { GRW4JP20Y: reihe(26, (n) => original(n, 'K', false)) })
  gleich('Crunchyroll führt keine deutsche Fassung mehr: das Nein gilt', [zahlen(await lies(q, 24)), gefragt], [['Unwavering Resolve Arc 0/26'], ['GRW4JP20Y']])
}
{
  const nurKennung = quelle([S1[0]!], { GRZX4P4XY: [], G63VC232D: [deutsch(1, 'A')] })
  gleich('deutsche Kennung ohne Block in der Liste: nicht gefragt', [zahlen(await lies(nurKennung.q, 25)), nurKennung.gefragt], [['HAIKYU!! 0/0'], ['GRZX4P4XY']])
  const nurDeutsch = quelle([S1[1]!], { G63VC232D: [] })
  await lies(nurDeutsch.q, 25)
  gleich('nur der deutsche Block in der Liste: einmal gefragt', nurDeutsch.gefragt, ['G63VC232D'])
  const beideLeer = quelle(S1, { GRZX4P4XY: [], G63VC232D: [] })
  gleich('beide Blöcke leer: 0 von 0', zahlen(await lies(beideLeer.q, 25)), ['HAIKYU!! 0/0'])
  const stumm = await lies(quelle(S1, { GRZX4P4XY: [] }).q, 25)
  gleich('deutscher Block antwortet nicht: Nichtauskunft statt Nein', [stumm.fehler, stumm.staffeln], ['mindestens eine Staffel hat keine Folgenliste geliefert', undefined])
}

/* Verdrahtung: der Adressweg reicht den bisherigen Stand durch, auch den einer anderen Adresse derselben Serie. */
const eintrag = (url: string, seriesId: string, ...deutscheZahl: number[]): CrSerie => ({ url, seriesId, geprueftAm: '2026-11-16', staffeln: deutscheZahl.map((d) => ({ name: 'x', folgen: d, kacheln: d, deutsch: d, fremd: 0 })) })
const bestand = new Map([eintrag('u1', SERIE, 1, 2), eintrag('u2', SERIE, 20, 5), eintrag('u3', SERIE, 4), eintrag('u4', 'GANDERE', 99)].map((s) => [s.url, s]))
gleich('summeDeutsch: über alle Staffeln, fehlende Zahl zählt 0', [summeDeutsch([{ deutsch: 2 }, {}, { deutsch: 5 }]), summeDeutsch([])], [7, 0])
gleich('vorherDeutsch: Summe der Staffeln, größter Eintrag der Serie', vorherDeutsch(bestand, SERIE), 25)
gleich('vorherDeutsch: Serie ohne Eintrag', vorherDeutsch(bestand, 'GNEU'), 0)
{
  const { q, gefragt } = quelle(TOP, { GYVD55XXY: [original(25, 'T')], GY8VCPWPM: reihe(25, (n) => deutsch(n, 'T')) })
  const nichts = () => {}
  await bearbeiteAdresse(0, URL_, {
    quelle: q,
    bestand,
    kennungen: { adressen: { [URL_]: { seriesId: SERIE, geprueftAm: '2026-08-21' } } },
    jeSerie: new Map(),
    neuFolgen: new Map(),
    spaeteste: {},
    seitenHolen: () => Promise.reject(new Error('kein Seitenaufruf')),
    nurFehler: false,
    fehlerGrenze: '2026-12-01',
    melden: nichts,
    melde: nichts,
    sichern: nichts,
    kennungenSichern: nichts,
  } as unknown as AdressKontext)
  gleich('Adressweg: Stand der Schwesteradresse löst die Nachfrage aus', [zahlen(bestand.get(URL_)!), gefragt], [['HAIKYU!! TO THE TOP 25/25'], ['GYVD55XXY', 'GY8VCPWPM']])
}

if (fehler.length) {
  for (const f of fehler) console.error(`  ✖ ${f}`)
  process.exit(1)
}
console.log(`check-cr-deutscher-block: ${pruefungen} Prüfungen ok`)
