/**
 * Rückfall auf die Folgennummer (24.12.2026, As a Reincarnated Aristocrat Staffel 3): Der echte Zuordner `fetch-rohfolgen.ts`
 * läuft gegen eine Wegwerf-Wurzel (`AK_ROOT`) mit dem Anlassfall (zehn gemeldete Folgen, aniSearch kennt nur nackte Nummern);
 * die Gegenfälle gehen direkt an `bearbeiteGruppe`: Lücke, zu viele Folgen, widersprechender Titel oder Tag, zwei Seiten,
 * fremde Staffel oder Kennung bleiben offen. Läuft in `check:logic`.
 */
import { spawnSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { bearbeiteGruppe, type ZuordnerKontext } from './lib/rohfolgen-ordnen.ts'
import { mitNummernRueckfall, nummernLageAus, zuordnungNachNummer, type NummernLage } from './lib/rohfolgen-nummern.ts'
import { anbieterFolgeAus } from './lib/folgen-datum.ts'
import { sammleAnker } from '../shared/folgen-anker.ts'
import type { AsFolgeRoh } from '../shared/folgen-zuordnung.ts'
import type { Rohfolge } from './lib/rohfolgen-zeile.ts'
import type { Title } from '../shared/types.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER: ${name} — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}

const URL_S3 = 'https://www.amazon.de/gp/video/detail/B0HJ82WR5Z'
const NAMEN = ['Distriktoberhaupt', 'Canarre in Gefahr', 'Zatt und Braham', 'Kriegsende', 'Basamarks Ende', 'Fujimiya, Zur Rettung von Ars', 'Was ein König braucht', 'Ein lang gehegter Wunsch', 'Zwei Ausnahmetalente', 'Folge 10']
const DE = '["Deutsch","日本語"]'
const JA = '["日本語"]'

const zeile = (nr: number, extra: Partial<Rohfolge> = {}): Rohfolge => ({
  id: 7000 + nr,
  url: URL_S3,
  asin: `B0ASIN${nr}`,
  gti: null,
  nummer: nr,
  titel: NAMEN[nr - 1] ?? `Folge ${nr}`,
  erschienen: null,
  dauer_sek: 1440,
  sprachen: nr <= 7 ? DE : JA,
  untertitel: null,
  staffel_text: null,
  staffel_nr: 3,
  gemeldet_am: '2026-12-04T13:38:26Z',
  titel_id: 185756,
  plattform: 'primevideo',
  seiten_kennung: 'B0HJ82WR5Z',
  ...extra,
})
const zehn = (extra: (nr: number) => Partial<Rohfolge> = () => ({})) => Array.from({ length: 10 }, (_, i) => zeile(i + 1, extra(i + 1)))

const reihe = (id: number, n: number, jahr: number) => ({ id, name: n === 1 ? 'Aristokrat' : `Aristokrat: Staffel ${n}`, format: 'TV', jpYear: jahr, episodes: 12, jpStart: `${jahr}-10-01`, ...(n > 1 && { staffelQuelle: n }) })
const REIHEN = { 164702: [reihe(164702, 1, 2024), reihe(178434, 2, 2025), reihe(185756, 3, 2026)] }
const titel = (id: number, n: number) => ({ id, franchiseId: 164702, titleDe: reihe(id, n, 2023 + n).name, episodes: 12, jpYear: 2023 + n, format: 'TV', streams: [] }) as unknown as Title
const TITEL = [titel(164702, 1), titel(178434, 2), titel(185756, 3)]
const NACKT: AsFolgeRoh[] = Array.from({ length: 12 }, (_, i) => ({ nr: i + 1 }))

/* ---------- Anlassfall durch den echten Zuordner ---------- */
const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const tsx = createRequire(join(wurzel, 'package.json')).resolve('tsx/cli')

function lauf(zeilen: Rohfolge[]) {
  const tmp = mkdtempSync(join(tmpdir(), 'rohfolgen-nummern-'))
  try {
    for (const o of ['data', 'public/data']) mkdirSync(join(tmp, o), { recursive: true })
    const schreibe = (datei: string, wert: unknown) => writeFileSync(join(tmp, datei), JSON.stringify(wert))
    schreibe('public/data/titles.json', TITEL)
    schreibe('public/data/franchises.json', REIHEN)
    for (const d of ['cartoons', 'ohne-synchro', 'ohne-synchro-namen']) schreibe(`public/data/${d}.json`, [])
    schreibe('data/anisearch.json', { 185756: { anisearchId: 19993 } })
    schreibe('data/anisearch-folgen.json', { 19993: { folgen: NACKT } })
    writeFileSync(join(tmp, 'data/dub-confirmed.yaml'), '[]')
    writeFileSync(join(tmp, 'mock.mjs'), `globalThis.fetch = async () => new Response(${JSON.stringify(JSON.stringify({ folgen: zeilen, weiter: null }))})`)
    const r = spawnSync(process.execPath, [tsx, '--import', pathToFileURL(join(tmp, 'mock.mjs')).href, join(wurzel, 'pipeline/fetch-rohfolgen.ts')], {
      cwd: wurzel,
      encoding: 'utf8',
      windowsHide: true,
      timeout: 120_000,
      env: { ...process.env, LAUF_TOKEN: 'test', AK_ROOT: tmp },
    })
    if (r.status !== 0) gleich('Lauf endet ohne Fehler', `${r.status}: ${r.stderr.slice(-600)}`, 0)
    const lese = (datei: string) => JSON.parse(readFileSync(join(tmp, datei), 'utf8'))
    return { zugeordnet: lese('data/prime-zugeordnet.json'), offen: lese('data/prime-unzugeordnet.json') }
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

const anlass = lauf(zehn())
gleich('Anlassfall: nichts bleibt offen', anlass.offen, [])
gleich('Anlassfall: Titel 185756', anlass.zugeordnet[URL_S3]?.titleId, 185756)
gleich(
  'Anlassfall: Folgen 1–10, 1–7 deutsch',
  anlass.zugeordnet[URL_S3]?.folgen.map((f: { unsere: number; sprachen: string[] }) => `${f.unsere}:${f.sprachen.includes('Deutsch')}`),
  Array.from({ length: 10 }, (_, i) => `${i + 1}:${i < 7}`),
)

/* ---------- Gegenfälle ---------- */
function bearbeite(zeilen: Rohfolge[], as: AsFolgeRoh[] = NACKT, alle: Rohfolge[] = zeilen, titles = TITEL, reihen = REIHEN) {
  const ctx: ZuordnerKontext = {
    titles,
    suchZuTitel: new Map(),
    karten: { jeTitel: new Map(), nurAniSearch: new Map() },
    listenFuer: (t) => sammleAnker(t.id === 185756 ? as : undefined, undefined, t),
    nummernLage: nummernLageAus(alle, reihen),
  }
  const log = console.log
  console.log = () => {}
  try {
    return bearbeiteGruppe(URL_S3, zeilen, ctx)
  } finally {
    console.log = log
  }
}
const nummern = (e: ReturnType<typeof bearbeite>) => e.zugeordnet?.folgen.map((f) => f.unsere) ?? null
const OFFEN = null

gleich('Grundfall direkt', nummern(bearbeite(zehn())), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
gleich('Reihenfolge der Meldung ist egal', nummern(bearbeite(zehn().reverse())), [10, 9, 8, 7, 6, 5, 4, 3, 2, 1])
gleich('zwölf von zwölf', nummern(bearbeite(Array.from({ length: 12 }, (_, i) => zeile(i + 1))))?.length, 12)
gleich('Lücke (Folge 4 fehlt)', nummern(bearbeite(zehn().filter((z) => z.nummer !== 4))), OFFEN)
gleich('Nummern beginnen bei 2', nummern(bearbeite(zehn((n) => ({ nummer: n + 1 })))), OFFEN)
gleich('doppelte Nummer', nummern(bearbeite(zehn((n) => (n === 10 ? { nummer: 9 } : {})))), OFFEN)
gleich('ohne Nummer', nummern(bearbeite(zehn((n) => (n === 10 ? { nummer: null } : {})))), OFFEN)
gleich('mehr Folgen als der Titel hat', nummern(bearbeite(Array.from({ length: 13 }, (_, i) => zeile(i + 1)))), OFFEN)
gleich('Folgenzahl des Titels unbekannt', nummern(bearbeite(zehn(), NACKT, zehn(), TITEL.map((t) => ({ ...t, episodes: undefined }) as Title))), OFFEN)
gleich('widersprechender Folgentitel', nummern(bearbeite(zehn(), NACKT.map((f) => (f.nr === 3 ? { ...f, de: 'Ein ganz anderer Titel' } : f)))), OFFEN)
gleich('englischer Folgentitel unserer Quelle, anders', nummern(bearbeite(zehn(), NACKT.map((f) => (f.nr === 1 ? { ...f, en: 'District Head' } : f)))), OFFEN)
gleich('Platzhalter als Folgentitel widerspricht nicht', nummern(bearbeite(zehn(), NACKT.map((f) => ({ ...f, de: `Folge ${f.nr}` }))))?.length, 10)
gleich('Titel einer noch nicht gemeldeten Folge stört nicht', nummern(bearbeite(zehn(), NACKT.map((f) => (f.nr === 12 ? { ...f, de: 'Das große Finale' } : f))))?.length, 10)
gleich('widersprechender Tag', nummern(bearbeite(zehn((n) => (n === 2 ? { erschienen: '5. Okt. 2026' } : {})), NACKT.map((f) => (f.nr === 2 ? { ...f, datum: '2026-10-11' } : f)))), OFFEN)
gleich('zwei Seiten zur Kennung', nummern(bearbeite(zehn(), NACKT, [...zehn(), zeile(1, { id: 1, url: 'https://www.amazon.de/gp/video/detail/B0ZWEITE', seiten_kennung: 'B0ZWEITE' })])), OFFEN)
gleich('eine Seite, zweite Adresse ohne Kennung zählt mit', nummern(bearbeite(zehn(), NACKT, [...zehn(), zeile(1, { id: 1, url: 'https://www.amazon.de/dp/B0ANDERE', seiten_kennung: null })])), OFFEN)
gleich('Seite eines anderen Titels zählt nicht', nummern(bearbeite(zehn(), NACKT, [...zehn(), zeile(1, { id: 1, titel_id: 178434, seiten_kennung: 'B0ZWEITE' })]))?.length, 10)
gleich('gemeldete Staffel passt nicht', nummern(bearbeite(zehn(() => ({ staffel_nr: 2 })))), OFFEN)
gleich('eine Zeile mit anderer Staffel', nummern(bearbeite(zehn((n) => (n === 5 ? { staffel_nr: 2 } : {})))), OFFEN)
gleich('ohne Staffel in der Meldung und Reihe ohne Nummern', nummern(bearbeite(zehn(() => ({ staffel_nr: null })), NACKT, zehn(), TITEL, {} as typeof REIHEN)), OFFEN)
gleich('eine Zeile ohne Kennung', nummern(bearbeite(zehn((n) => (n === 5 ? { titel_id: null } : {})))), OFFEN)
gleich('gar keine Folgenliste: die Nummer trägt ebenso', nummern(bearbeite(zehn(), []))?.length, 10)

gleich('zweite Seite unter derselben Adresse', nummern(bearbeite(zehn(), NACKT, [...zehn(), zeile(1, { id: 1, seiten_kennung: 'B0ZWEITE' })])), OFFEN)
gleich('zwei Adressen ohne Seitenkennung', nummern(bearbeite(zehn(() => ({ seiten_kennung: null })), NACKT, [...zehn(() => ({ seiten_kennung: null })), zeile(1, { id: 1, url: 'https://www.amazon.de/dp/B0ANDERE', seiten_kennung: null })])), OFFEN)
gleich('eine Adresse ohne Seitenkennung', nummern(bearbeite(zehn(() => ({ seiten_kennung: null }))))?.length, 10)
gleich('Reihe ohne Nummern, Meldung nennt Staffel 3', nummern(bearbeite(zehn(), NACKT, zehn(), TITEL, {} as typeof REIHEN)), OFFEN)
gleich('Tag nur bei unserer Quelle', nummern(bearbeite(zehn(), NACKT.map((f) => ({ ...f, datum: '2026-10-11' }))))?.length, 10)
gleich('Tag nur beim Anbieter', nummern(bearbeite(zehn(() => ({ erschienen: '5. Okt. 2026' }))))?.length, 10)
gleich('einheitliche Sprache: es bleibt beim Beleg für den Titel', nummern(bearbeite(zehn(() => ({ sprachen: DE })))), [null])

/* Ohne Verdrahtung (`nummernLage` fehlt) oder bei anderer Seitenzahl bleibt der Rückfall aus. */
const direkt = (lage: NummernLage) => zuordnungNachNummer(zehn(), zehn().map(anbieterFolgeAus), TITEL[2]!, [], lage)
gleich('Lage passt', direkt({ staffel: 3, seiten: 1 })?.length, 10)
gleich('keine Seite bekannt', direkt({ staffel: 3, seiten: 0 }), OFFEN)
gleich('Staffel unbekannt', zuordnungNachNummer(zehn(() => ({ staffel_nr: undefined as never })), zehn().map(anbieterFolgeAus), TITEL[2]!, [], { staffel: undefined, seiten: 1 }), OFFEN)


/* Der Rückfall ersetzt nur ein „offen“; jeder andere Entscheid bleibt, wie er ist. */
const gruppe = { liste: zehn(), anbieter: zehn().map(anbieterFolgeAus), titel: TITEL[2]!, ak: { listen: [] } }
const passend = () => ({ staffel: 3, seiten: 1 })
const offen = { art: 'offen' as const, grund: 'x' }
const titelBeleg = { art: 'titel' as const }
gleich('offen wird zu Folgen über die Nummer', mitNummernRueckfall(offen, gruppe, passend).art, 'folgen')
gleich('Titelbeleg bleibt', mitNummernRueckfall(titelBeleg, gruppe, passend), titelBeleg)
gleich('ohne Lage bleibt es offen', mitNummernRueckfall(offen, gruppe, undefined), offen)
gleich('Bedingung verfehlt: bleibt offen', mitNummernRueckfall(offen, gruppe, () => ({ staffel: 3, seiten: 2 })), offen)

if (fehler) process.exit(1)
console.log('check-rohfolgen-nummern: Anlassfall über die Nummer zugeordnet, Gegenfälle bleiben offen.')
