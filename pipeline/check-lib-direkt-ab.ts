/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil AB):
 * `schreibePremiereMitMeldung` (premiere), `primeGruppenGleicherGti` (prime-gleiche-gti), `quittiereGemerkte` (spaeter-quittieren),
 * `netzZaehlung` (sprache-netz), `ladeGrenzenDatei` (staffel-versatz), `ladeKatalog` (synchro-beleg-abgabe), `umfeldFuer` (titel-umfeld),
 * `staffelImKatalog` (verpasst-ankuendigung), `ladeVonHandBelegtAm` (verweise-von-hand) und `trenneFremdImBestand` (zuordnung-riegel).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder.
 * Kein Netz, kein `public/data` des Repos: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`), der Abruf von `quittiereGemerkte` ist ein eingespeister Fake.
 */
import { mkdirSync, mkdtempSync, existsSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release, ReleaseEvent, StreamLink, Title } from '../shared/types.ts'
import type { NeueFolge } from './lib/cr-neu-wache.ts'
import type { NetzKontext, OffenerWeg } from './lib/sprache-netz.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

/** Führt `f` ohne Konsolenausgabe aus und gibt die geschriebenen Zeilen (`log` und `warn` des Laufs) mit zurück. */
async function leise<T>(f: () => Promise<T> | T): Promise<{ wert: T | undefined; fehler: string | undefined; zeilen: string[] }> {
  const zeilen: string[] = []
  const alt = { log: console.log, warn: console.warn }
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    return { wert: await f(), fehler: undefined, zeilen }
  } catch (e) {
    return { wert: undefined, fehler: String((e as Error).message), zeilen }
  } finally {
    console.log = alt.log
    console.warn = alt.warn
  }
}

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-ab-'))
const DATEN = 'data'
mkdirSync(join(wurzel, DATEN), { recursive: true })
process.env.AK_ROOT = wurzel
// Die Adresse der Seite kommt aus `SITE_URL`; ohne sie gilt der feste Standard, den die Soll-Werte unten tragen.
delete process.env.SITE_URL
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { schreibePremiereMitMeldung } = await import('./lib/premiere.ts')
const { primeGruppenGleicherGti } = await import('./lib/prime-gleiche-gti.ts')
const { quittiereGemerkte } = await import('./lib/spaeter-quittieren.ts')
const { netzZaehlung } = await import('./lib/sprache-netz.ts')
const { ladeGrenzenDatei } = await import('./lib/staffel-versatz.ts')
const { ladeKatalog } = await import('./lib/synchro-beleg-abgabe.ts')
const { umfeldFuer } = await import('./lib/titel-umfeld.ts')
const { staffelImKatalog } = await import('./lib/verpasst-ankuendigung.ts')
const { ladeVonHandBelegtAm } = await import('./lib/verweise-von-hand.ts')
const { trenneFremdImBestand } = await import('./lib/zuordnung-riegel.ts')

const datei = (...teile: string[]): string => join(wurzel, DATEN, ...teile)

// ---------- premiere: schreibePremiereMitMeldung ----------
const QUELLE = 'https://example.org/belegt'
const release = (slug: string, extra: Partial<Release> = {}): Release =>
  ({
    slug,
    titleId: 1,
    name: slug,
    platform: 'netflix',
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: '2026-11-05' },
    year: 2026,
    sources: [QUELLE],
    ...extra,
  }) as Release
const termin = (slug: string, date: string, extra: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({
    id: `${slug}@${date}`,
    releaseSlug: slug,
    titleId: 1,
    date,
    releaseType: 'weekly',
    platform: 'netflix',
    name: slug,
    ...extra,
  }) as ReleaseEvent
const WARN = '[pipeline] ⚠  '
const LOG = '[pipeline] '

async function pruefeSchreibePremiere(): Promise<void> {
  const keine = new Map<number, Title>()
  const stream = release('s1', { premiere: { weg: 'stream', quelle: QUELLE, vorher: 'disc', vorherDatum: '2023-01-12' } })
  const ev1 = termin('s1', '2026-11-05')
  const ev2 = termin('s1', '2026-11-12')
  const evOhne = termin('andere', '2026-11-05')
  const a = await leise(() => schreibePremiereMitMeldung([ev1, ev2, evOhne], [stream, release('andere')], keine))
  gleich('schreibePremiereMitMeldung: gibt nichts zurück, Meldung mit der Zahl der Termine', [a.wert, a.fehler, a.zeilen], [undefined, undefined, [`${LOG}Premiere laut Handbeleg: 1 Termine`]])
  gleich('schreibePremiereMitMeldung: nur der erste Termin des Streaming-Releases trägt Premiere und Vorher', [ev1.premiere, ev1.premiereVorher, ev2.premiere, ev2.premiereVorher], [true, 'disc', undefined, undefined])
  gleich('schreibePremiereMitMeldung: ein Termin eines Releases ohne Handbeleg bleibt unberührt', [evOhne.premiere, evOhne.premiereVorher], [undefined, undefined])

  const tvRelease = release('t1', { platform: 'tv', premiere: { weg: 'tv', quelle: QUELLE } })
  const tvErst = termin('t1', '2026-11-05', { platform: 'tv', tvPremiere: true })
  const tvWdh = termin('t1', '2026-11-12', { platform: 'tv', tvPremiere: false })
  const tvOhne = termin('t1', '2026-11-19', { platform: 'tv' })
  const b = await leise(() => schreibePremiereMitMeldung([tvErst, tvWdh, tvOhne], [tvRelease], keine))
  gleich(
    'schreibePremiereMitMeldung: Fernsehen — die belegte Wiederholung schlägt den Handbeleg: Warnung mit Slug und Tag, gezählt wird der Premieren-Termin',
    b.zeilen,
    [`${WARN}"t1" 2026-11-12: Handbeleg „Premiere“, aber die Daten belegen eine Wiederholung`, `${LOG}Premiere laut Handbeleg: 1 Termine`],
  )
  gleich('schreibePremiereMitMeldung: Fernsehen setzt das Zeichen nicht selbst (`tvPremiere` trägt die Aussage), Vorher fehlt ohne Beleg', [tvErst.premiere, tvWdh.premiere, tvOhne.premiere, tvErst.premiereVorher], [undefined, undefined, undefined, undefined])

  const nurWdh = await leise(() => schreibePremiereMitMeldung([termin('t1', '2026-11-12', { platform: 'tv', tvPremiere: false })], [tvRelease], keine))
  gleich('schreibePremiereMitMeldung: nur eine Warnung, keine Premiere → keine Zählzeile', nurWdh.zeilen, [`${WARN}"t1" 2026-11-12: Handbeleg „Premiere“, aber die Daten belegen eine Wiederholung`])

  const alt = { id: 1, deErstausgabe: { von: '2026-01-10', synchro: true } } as unknown as Title
  const mitTitel = await leise(() => schreibePremiereMitMeldung([termin('s2', '2026-11-05')], [release('s2', { premiere: { weg: 'stream', quelle: QUELLE } })], new Map([[1, alt]])))
  gleich(
    'schreibePremiereMitMeldung: Handbeleg ohne vorher gegen ältere deutsche Erstausgabe → Warnung des Titels, dann die Zählzeile',
    mitTitel.zeilen,
    [`${WARN}"s2" premiere: ohne vorher, aber die deutsche Erstausgabe des Titels (2026-01-10) liegt vor 2026-11-05`, `${LOG}Premiere laut Handbeleg: 1 Termine`],
  )
  const reihenfolge = await leise(() =>
    schreibePremiereMitMeldung([termin('t1', '2026-11-12', { platform: 'tv', tvPremiere: false }), termin('s2', '2026-11-05')], [tvRelease, release('s2', { premiere: { weg: 'stream', quelle: QUELLE } })], new Map([[1, alt]])),
  )
  gleich(
    'schreibePremiereMitMeldung: erst der Widerspruch des Termins, dann die Warnungen der Titel in Release-Reihenfolge, zuletzt die Zahl',
    reihenfolge.zeilen,
    [
      `${WARN}"t1" 2026-11-12: Handbeleg „Premiere“, aber die Daten belegen eine Wiederholung`,
      `${WARN}"t1" premiere: ohne vorher, aber die deutsche Erstausgabe des Titels (2026-01-10) liegt vor 2026-11-05`,
      `${WARN}"s2" premiere: ohne vorher, aber die deutsche Erstausgabe des Titels (2026-01-10) liegt vor 2026-11-05`,
      `${LOG}Premiere laut Handbeleg: 1 Termine`,
    ],
  )
  const mitVorher = await leise(() =>
    schreibePremiereMitMeldung([termin('s3', '2026-11-05')], [release('s3', { premiere: { weg: 'stream', quelle: QUELLE, vorher: 'kino', vorherDatum: '2026-01-01' } })], new Map([[1, alt]])),
  )
  gleich('schreibePremiereMitMeldung: mit vorher keine Titel-Warnung', mitVorher.zeilen, [`${LOG}Premiere laut Handbeleg: 1 Termine`])
  const leer = await leise(() => schreibePremiereMitMeldung([], [], keine))
  const ohneBeleg = await leise(() => schreibePremiereMitMeldung([termin('x', '2026-11-05')], [release('x')], keine))
  gleich('schreibePremiereMitMeldung: ohne Termine und ohne Handbeleg → keine Zeile', [leer.zeilen, ohneBeleg.zeilen], [[], []])
}

// ---------- prime-gleiche-gti: primeGruppenGleicherGti ----------
const gti = (n: number): string => `amzn1.dv.gti.0a1b2c3d-0000-4000-8000-${String(n).padStart(12, '0')}`
const weg = (platform: string, url: string, extra: Partial<StreamLink> = {}): StreamLink => ({ platform, url, ...extra }) as StreamLink

function pruefePrimeGruppen(): void {
  const a = weg('primevideo', `https://www.amazon.de/gp/video/detail/B0AAAAAAA1?gti=${gti(1)}`)
  const b = weg('primevideo', `https://www.amazon.de/dp/B0BBBBBBB2?gti=${gti(1)}`)
  const c = weg('primevideo', `https://www.amazon.de/dp/B0CCCCCCC3?gti=${gti(2)}`)
  const d = weg('primevideo', `https://www.amazon.de/dp/B0DDDDDDD4?gti=${gti(2)}`)
  const einzeln = weg('primevideo', `https://www.amazon.de/dp/B0EEEEEEE5?gti=${gti(3)}`)
  const ohneGti = weg('primevideo', 'https://www.amazon.de/dp/B0FFFFFFF6')
  const andererAnbieter = weg('netflix', `https://www.netflix.com/title/81000001?gti=${gti(3)}`)
  const entfernt = weg('primevideo', `https://www.amazon.de/dp/B0GGGGGGG7?gti=${gti(3)}`, { entferntAm: '2026-11-01' })
  const gruppen = primeGruppenGleicherGti([a, c, einzeln, b, ohneGti, andererAnbieter, d, entfernt], {})
  gleich('primeGruppenGleicherGti: zwei Gruppen mit je zwei Wegen, in der Reihenfolge des ersten Auftretens', gruppen.map((g) => g.map((s) => s.url.split('?')[0])), [
    ['https://www.amazon.de/gp/video/detail/B0AAAAAAA1', 'https://www.amazon.de/dp/B0BBBBBBB2'],
    ['https://www.amazon.de/dp/B0CCCCCCC3', 'https://www.amazon.de/dp/B0DDDDDDD4'],
  ])
  pruefe('primeGruppenGleicherGti: die Wege sind dieselben Objekte, keine Kopien', gruppen[0]![0] === a && gruppen[0]![1] === b && gruppen[1]![1] === d)
  gleich('primeGruppenGleicherGti: ein einzelner Weg, ein Weg ohne gti, ein fremder Anbieter und ein entfernter Weg bilden keine Gruppe', gruppen.flat().includes(einzeln) || gruppen.flat().includes(ohneGti) || gruppen.flat().includes(andererAnbieter) || gruppen.flat().includes(entfernt), false)

  const belegt = { 'amazon:b0fffffff6': gti(2), 'amazon:b0hhhhhhh8': gti(4) }
  const ueberAsin = primeGruppenGleicherGti([ohneGti, c], belegt)
  gleich('primeGruppenGleicherGti: ein Weg ohne gti in der Adresse kommt über die belegte ASIN in die Gruppe', ueberAsin.map((g) => g.map((s) => s.url.split('?')[0])), [['https://www.amazon.de/dp/B0FFFFFFF6', 'https://www.amazon.de/dp/B0CCCCCCC3']])
  const detail = weg('primevideo', 'https://www.amazon.de/gp/video/detail/B0HHHHHHH8/ref=x')
  const detail2 = weg('primevideo', 'https://www.amazon.de/dp/B0HHHHHHH8?tag=a')
  gleich('primeGruppenGleicherGti: dieselbe belegte ASIN über /detail/ und /dp/ ist eine Gruppe', primeGruppenGleicherGti([detail, detail2], belegt).length, 1)
  gleich('primeGruppenGleicherGti: ohne Beleg der ASIN gibt es keine Gruppe', primeGruppenGleicherGti([detail, detail2], {}), [])
  gleich('primeGruppenGleicherGti: keine Wege → keine Gruppen', primeGruppenGleicherGti([], belegt), [])
  gleich('primeGruppenGleicherGti: nur ein entfernter Zwilling → die Gruppe schrumpft auf einen Weg und fällt weg', primeGruppenGleicherGti([einzeln, entfernt], {}), [])
}

// ---------- spaeter-quittieren: quittiereGemerkte ----------
interface Abruf {
  url: string
  methode: string | undefined
  kopf: unknown
  body: unknown
}

async function pruefeQuittieren(): Promise<void> {
  const frei = join(wurzel, DATEN, 'cache', 'quittung-frei')
  const offen = join(wurzel, DATEN, 'cache', 'quittung-offen')
  mkdirSync(frei, { recursive: true })
  mkdirSync(offen, { recursive: true })
  const echt = globalThis.fetch
  const abrufe: Abruf[] = []
  let antwort: () => { ok: boolean; status: number } = () => ({ ok: true, status: 200 })
  globalThis.fetch = (async (url: string, init?: RequestInit) => {
    abrufe.push({ url, methode: init?.method, kopf: init?.headers, body: init?.body })
    return antwort()
  }) as unknown as typeof fetch
  const lauf = (feld: string, methode: 'POST' | 'DELETE' = 'POST') => leise(() => quittiereGemerkte({ datei: 'x.json', url: 'https://example.org/quittung', methode, feld, token: 'tok' }))
  try {
    const nichts = await lauf('rohfolgen')
    gleich('quittiereGemerkte: weder frei noch offen → 0, „Nichts zu quittieren.“, kein Abruf', [nichts.wert, nichts.zeilen, abrufe.length], [0, [`${LOG}Nichts zu quittieren.`], 0])
    writeFileSync(join(offen, 'x.json'), '[1]')
    const wartet = await lauf('rohfolgen')
    gleich('quittiereGemerkte: nur offen → 0, der Commit steht noch aus, kein Abruf, Datei bleibt', [wartet.wert, wartet.zeilen, abrufe.length, existsSync(join(offen, 'x.json'))], [0, [`${LOG}Nichts freigegeben: der Commit steht noch aus.`], 0, true])

    writeFileSync(join(frei, 'x.json'), '[3,4,5]')
    const ok = await lauf('rohfolgen')
    gleich('quittiereGemerkte: freigegebene Kennungen → Zahl der Kennungen, Meldung, Datei weg', [ok.wert, ok.zeilen, existsSync(join(frei, 'x.json'))], [3, [`${LOG}3 Kennungen quittiert`], false])
    gleich('quittiereGemerkte: genau ein Abruf mit Adresse, Methode, Token im Kopf und Kennungen unter dem Feld', abrufe, [
      { url: 'https://example.org/quittung', methode: 'POST', kopf: { 'Content-Type': 'application/json', 'X-Lauf-Token': 'tok' }, body: '{"rohfolgen":[3,4,5]}' },
    ])

    writeFileSync(join(frei, 'x.json'), '[7]')
    const geloescht = await lauf('vorfaelle', 'DELETE')
    gleich('quittiereGemerkte: Methode und Feld kommen vom Aufrufer', [geloescht.wert, abrufe[1]?.methode, abrufe[1]?.body], [1, 'DELETE', '{"vorfaelle":[7]}'])

    writeFileSync(join(frei, 'x.json'), '[8,9]')
    antwort = () => ({ ok: false, status: 503 })
    const abgelehnt = await lauf('rohfolgen')
    gleich('quittiereGemerkte: HTTP-Fehler → null, Warnung mit Status, die Datei bleibt für den nächsten Lauf', [abgelehnt.wert, abgelehnt.zeilen, existsSync(join(frei, 'x.json'))], [
      null,
      [`${WARN}Nicht quittiert: HTTP 503 — die Zeilen kommen beim nächsten Lauf erneut`],
      true,
    ])
    globalThis.fetch = (async () => {
      throw new Error('Netz weg')
    }) as unknown as typeof fetch
    const ausfall = await lauf('rohfolgen')
    gleich('quittiereGemerkte: Ausnahme beim Abruf → null, Warnung mit Meldung, die Datei bleibt', [ausfall.wert, ausfall.zeilen, existsSync(join(frei, 'x.json'))], [null, [`${WARN}Nicht quittiert: Netz weg`], true])
    globalThis.fetch = (async () => ({ ok: true, status: 200 })) as unknown as typeof fetch
    const nachher = await lauf('rohfolgen')
    gleich('quittiereGemerkte: der nächste Lauf holt die liegengebliebene Datei nach', [nachher.wert, existsSync(join(frei, 'x.json'))], [2, false])
    writeFileSync(join(frei, 'x.json'), '[]')
    const leereListe = await lauf('rohfolgen')
    gleich('quittiereGemerkte: eine leere Liste → 0 Kennungen, Datei weg', [leereListe.wert, existsSync(join(frei, 'x.json'))], [0, false])
  } finally {
    globalThis.fetch = echt
  }
}

// ---------- sprache-netz: netzZaehlung ----------
const nTitel = (id: number): Title => ({ id }) as unknown as Title
const nWeg = (id: number, platform: string, url?: string): OffenerWeg => ({ t: nTitel(id), s: { platform, ...(url ? { url } : {}) } as StreamLink })
const liste = (schluessel: string[], ids: number[] = []) => ({ schluessel: new Set(schluessel), adressen: new Set<string>(), ids: new Set(ids) })

function pruefeNetzZaehlung(): void {
  const kontext: NetzKontext = {
    listen: { netflix: liste(['111', '112']), primevideo: liste([], [9]) },
    geprueft: new Set(['2|netflix']),
    geprueftSeiten: new Set(['333']),
    wartet: (t) => t.id === 7,
    releasesJeTitel: new Map(),
  }
  const wege = [
    nWeg(1, 'netflix', 'https://www.netflix.com/title/111'),
    nWeg(10, 'netflix', 'https://www.netflix.com/title/112'),
    nWeg(2, 'netflix', 'https://www.netflix.com/title/222'),
    nWeg(3, 'netflix', 'https://www.netflix.com/title/333'),
    nWeg(7, 'netflix', 'https://www.netflix.com/title/777'),
    nWeg(4, 'crunchyroll', 'https://www.crunchyroll.com/series/G1'),
    nWeg(5, 'netflix'),
    nWeg(6, 'netflix', 'https://www.netflix.com/title/666'),
    nWeg(8, 'netflix', 'https://www.netflix.com/title/888'),
    nWeg(9, 'primevideo', 'https://www.amazon.de/dp/B0AAAAAAA1'),
    nWeg(11, 'disneyplus'),
  ]
  gleich('netzZaehlung: jede Klasse je Anbieter, gleiche Klassen werden addiert', [...netzZaehlung(wege, kontext).entries()].sort(([x], [y]) => (x < y ? -1 : 1)), [
    ['geprueft|netflix', 2],
    ['liste|netflix', 2],
    ['liste|primevideo', 1],
    ['luecke|netflix', 2],
    ['ohne-adresse|disneyplus', 1],
    ['ohne-adresse|netflix', 1],
    ['ohne-liste|crunchyroll', 1],
    
    ['wartet|netflix', 1],
  ])
  gleich('netzZaehlung: keine Wege → leere Zählung', [...netzZaehlung([], kontext).entries()], [])
  gleich('netzZaehlung: ein einzelner Weg zählt eins', [...netzZaehlung([wege[7]!], kontext).entries()], [['luecke|netflix', 1]])
  const ohneListen: NetzKontext = { ...kontext, listen: {} }
  gleich('netzZaehlung: ein Anbieter ohne Prüfliste im Kontext → derselbe Weg ist eine Lücke, nicht „liste“', [...netzZaehlung([wege[0]!], ohneListen).entries()], [['luecke|netflix', 1]])
}

// ---------- staffel-versatz: ladeGrenzenDatei ----------
function pruefeGrenzenDatei(): void {
  const pfad = join(wurzel, 'grenzen.yaml')
  gleich('ladeGrenzenDatei: Datei fehlt → keine Grenzen', ladeGrenzenDatei(pfad), [])
  writeFileSync(pfad, ['titel:', '  - anilistId: 100', '    staffeln:', '      - alteKennung: 5', '        von: 3', '  - anilistId: 200', '    staffeln: []', ''].join('\n'))
  gleich('ladeGrenzenDatei: die Liste unter „titel“ unverändert und in Dateireihenfolge', ladeGrenzenDatei(pfad), [
    { anilistId: 100, staffeln: [{ alteKennung: 5, von: 3 }] },
    { anilistId: 200, staffeln: [] },
  ])
  writeFileSync(pfad, 'andere: 1\n')
  gleich('ladeGrenzenDatei: Datei ohne „titel“ → keine Grenzen', ladeGrenzenDatei(pfad), [])
  writeFileSync(pfad, '')
  gleich('ladeGrenzenDatei: leere Datei → keine Grenzen', ladeGrenzenDatei(pfad), [])
  writeFileSync(pfad, '- anilistId: 1\n')
  gleich('ladeGrenzenDatei: eine Liste statt Abbildung hat kein „titel“ → keine Grenzen', ladeGrenzenDatei(pfad), [])
}

// ---------- synchro-beleg-abgabe: ladeKatalog ----------
async function pruefeKatalog(): Promise<void> {
  const eins = join(wurzel, 'katalog-eins.json')
  const zwei = join(wurzel, 'katalog-zwei.json')
  const leerDatei = join(wurzel, 'katalog-leer.json')
  const kaputt = join(wurzel, 'katalog-kaputt.json')
  writeFileSync(eins, JSON.stringify([{ id: 1, titleDe: 'Eins' }, { id: 2, titleEn: 'Two' }]))
  writeFileSync(zwei, JSON.stringify([{ id: 3, titleRomaji: 'San' }]))
  writeFileSync(leerDatei, '[]')
  writeFileSync(kaputt, '{nicht json')
  gleich('ladeKatalog: alle vorhandenen Dateien hintereinander in der Reihenfolge der Liste', ladeKatalog([zwei, eins]), [
    { id: 3, titleRomaji: 'San' },
    { id: 1, titleDe: 'Eins' },
    { id: 2, titleEn: 'Two' },
  ])
  gleich('ladeKatalog: eine fehlende Datei fällt weg, die übrigen bleiben', ladeKatalog([join(wurzel, 'gibt-es-nicht.json'), eins, leerDatei]), [
    { id: 1, titleDe: 'Eins' },
    { id: 2, titleEn: 'Two' },
  ])
  gleich('ladeKatalog: leere Liste und nur fehlende Dateien → leerer Katalog', [ladeKatalog([]), ladeKatalog([join(wurzel, 'gibt-es-nicht.json')])], [[], []])
  const r = await leise(() => ladeKatalog([eins, kaputt]))
  pruefe('ladeKatalog: eine vorhandene, aber kaputte Datei bricht laut ab (kein stilles Weglassen)', r.fehler !== undefined && r.wert === undefined, r)
}

// ---------- titel-umfeld: umfeldFuer ----------
const uTitel = (id: number, extra: Record<string, unknown>): Title => ({ id, slug: `t${id}`, ...extra }) as unknown as Title
const SITE = 'https://anime-kalender.de/'
const STIL = 'color:#7dd3fc;'
const UEBER = 'font-size:1.1rem;margin:0 0 .5rem;color:#fff;'
const nav = (teile: string): string => `<nav aria-label="Brotkrumen" style="margin:0 0 1rem;font-size:.9rem;color:#9aa5bd;">${teile}</nav>`
const aehnlich = (zeilen: string[]): string => `<h2 style="${UEBER}">Ähnliche Titel</h2>\n      <ul style="margin:0 0 1.5rem;padding-left:1.2rem;">\n        ${zeilen.join('\n        ')}\n      </ul>`
const li = (pfad: string, name: string): string => `<li><a href="${SITE}${pfad}" style="${STIL}">${name}</a></li>`

function pruefeUmfeld(): void {
  const t1 = uTitel(1, { titleDe: 'Äpfel & Birnen', genres: ['Fantasy'], keywords: ['Drache', 'Magie'], dubConfidence: 'high' })
  const t2 = uTitel(2, { titleDe: 'Zwei & Co', genres: ['Fantasy'], keywords: ['Drache'], dubConfidence: 'high' })
  const t3 = uTitel(3, { titleEn: 'Three', genres: ['Fantasy'], keywords: ['Magie'], dubConfidence: 'low' })
  const t4 = uTitel(4, { titleDe: 'Vier', genres: ['Sport'], keywords: ['Ball'], dubConfidence: 'high' })
  const rahmen = {
    anime: [t1, t2, t3, t4],
    cartoons: [] as Title[],
    adresseVon: new Map([
      [2, 'zwei'],
      [3, 'drei'],
    ]),
    imVerzeichnis: new Set([1, 2, 3]),
  }
  const u = umfeldFuer(t1, `${SITE}t/eins/`, rahmen)
  gleich('umfeldFuer: Brotkrumen im Verzeichnis — Start, Verzeichnis, Buchstabe (Umlaut ohne Akzent), Titel ohne Link; Name maskiert', u.krumenHtml, nav(
    `<a href="${SITE}" style="${STIL}">Anime-Kalender</a> › <a href="${SITE}titel/" style="${STIL}">Titel von A bis Z</a> › <a href="${SITE}titel/a/" style="${STIL}">A</a> › Äpfel &amp; Birnen`,
  ))
  gleich(
    'umfeldFuer: dieselben vier Krumen als BreadcrumbList mit Position und Adresse',
    u.krumenJsonLd,
    `    <script type="application/ld+json">{"@context":"https://schema.org","@type":"BreadcrumbList","itemListElement":[` +
      `{"@type":"ListItem","position":1,"name":"Anime-Kalender","item":"${SITE}"},` +
      `{"@type":"ListItem","position":2,"name":"Titel von A bis Z","item":"${SITE}titel/"},` +
      `{"@type":"ListItem","position":3,"name":"A","item":"${SITE}titel/a/"},` +
      `{"@type":"ListItem","position":4,"name":"Äpfel & Birnen","item":"${SITE}t/eins/"}]}</script>`,
  )
  gleich('umfeldFuer: Ähnliche Titel — belegte Synchro vor unbelegter, Eigener und Titel ohne Gemeinsames fehlen, Link über die Adresse des Titels', u.aehnlichHtml, aehnlich([li('t/zwei/', 'Zwei &amp; Co'), li('t/drei/', 'Three')]))

  const ohneSeite = umfeldFuer(t1, `${SITE}t/eins/`, { ...rahmen, imVerzeichnis: new Set([1, 2]) })
  gleich('umfeldFuer: ein Vorschlag ohne Eintrag im Verzeichnis fällt weg', ohneSeite.aehnlichHtml, aehnlich([li('t/zwei/', 'Zwei &amp; Co')]))
  const keinTreffer = umfeldFuer(t1, `${SITE}t/eins/`, { ...rahmen, imVerzeichnis: new Set([1, 4]) })
  gleich('umfeldFuer: kein Vorschlag im Verzeichnis → leerer Block, keine Überschrift', keinTreffer.aehnlichHtml, '')

  const ziffer = umfeldFuer(uTitel(5, { titleRomaji: '86 Eighty-Six', keywords: [] }), `${SITE}t/86/`, { ...rahmen, imVerzeichnis: new Set([5]) })
  gleich('umfeldFuer: Titel mit Ziffer vorn → Buchstabenstufe „0–9“; ohne Merkmale keine Ähnlichen', [ziffer.krumenHtml.includes(`<a href="${SITE}titel/0-9/" style="${STIL}">0–9</a> › 86 Eighty-Six</nav>`), ziffer.aehnlichHtml], [true, ''])
  const ausserhalb = umfeldFuer(uTitel(6, { titleDe: 'Cartoon', westlich: true, keywords: ['Zauber'] }), `${SITE}t/cartoon/`, { ...rahmen, imVerzeichnis: new Set<number>() })
  gleich('umfeldFuer: Titel ohne Eintrag im Verzeichnis → nur Start und Titel, zwei Listeneinträge im JSON', [ausserhalb.krumenHtml, (ausserhalb.krumenJsonLd.match(/"@type":"ListItem"/g) ?? []).length], [
    nav(`<a href="${SITE}" style="${STIL}">Anime-Kalender</a> › Cartoon`),
    2,
  ])

  const c1 = uTitel(11, { titleDe: 'Cartoon Eins', westlich: true, keywords: ['Zauber', 'Wald'] })
  const c2 = uTitel(12, { titleDe: 'Cartoon Zwei', westlich: true, keywords: ['Zauber', 'Wald'], streams: [{ platform: 'netflix', dub: true }] })
  const c3 = uTitel(13, { titleDe: 'Cartoon Drei', westlich: true, keywords: ['Anderes'] })
  const w = umfeldFuer(c1, `${SITE}t/c1/`, { anime: [t1, t2], cartoons: [c1, c2, c3], adresseVon: new Map([[12, 'c2']]), imVerzeichnis: new Set([11, 12, 1, 2]) })
  gleich('umfeldFuer: ein westlicher Titel vergleicht nur mit den Cartoons, nie mit den Anime', w.aehnlichHtml, aehnlich([li('t/c2/', 'Cartoon Zwei')]))

  // Sieben gleich ähnliche Titel: höchstens fünf stehen da; die Auswahl aus dem Verzeichnis geschieht vor dem Kürzen auf fünf, aber nach dem Kürzen auf zwanzig.
  const klone = [21, 22, 23, 24, 25, 26, 27].map((id) => uTitel(id, { titleDe: `Klon ${id}`, genres: ['Fantasy'], keywords: ['Drache', 'Magie'], dubConfidence: 'high' }))
  const viele = { anime: [t1, t4, ...klone], cartoons: [] as Title[], adresseVon: new Map(klone.map((k) => [k.id, `k${k.id}`] as [number, string])), imVerzeichnis: new Set([1, ...klone.map((k) => k.id)]) }
  gleich('umfeldFuer: sieben Vorschläge → die ersten fünf, in der Reihenfolge des Bestands', umfeldFuer(t1, `${SITE}t/eins/`, viele).aehnlichHtml, aehnlich([21, 22, 23, 24, 25].map((id) => li(`t/k${id}/`, `Klon ${id}`))))
  const spaet = umfeldFuer(t1, `${SITE}t/eins/`, { ...viele, imVerzeichnis: new Set([1, 26, 27]) })
  gleich('umfeldFuer: nur die hinteren Vorschläge stehen im Verzeichnis → sie rücken nach vorn (zuerst filtern, dann kürzen)', spaet.aehnlichHtml, aehnlich([li('t/k26/', 'Klon 26'), li('t/k27/', 'Klon 27')]))
}

// ---------- verpasst-ankuendigung: staffelImKatalog ----------
const folge = (serieId: string, serie: string, staffel: string | undefined): NeueFolge => ({ serieId, serie, staffel, nummer: 1 }) as NeueFolge

function pruefeStaffelImKatalog(): void {
  const eins = folge('S1', 'Bookworm', 'Bookworm')
  const vier = folge('S1', 'Bookworm', 'Bookworm Staffel 4')
  gleich('staffelImKatalog: Staffelname gleich dem Serienname → Staffel 1', [staffelImKatalog([eins], 'S1', 1), staffelImKatalog([eins], 'S1', 2)], [true, false])
  gleich('staffelImKatalog: „Staffel 4“ im Namen → Staffel 4, nicht 1', [staffelImKatalog([vier], 'S1', 4), staffelImKatalog([vier], 'S1', 1)], [true, false])
  gleich('staffelImKatalog: „Season 2“ englisch, Groß- und Kleinschreibung egal', [staffelImKatalog([folge('S1', 'X', 'X season 2')], 'S1', 2), staffelImKatalog([folge('S1', 'X', 'X SEASON 2')], 'S1', 3)], [true, false])
  gleich('staffelImKatalog: führt der Katalog zwei Staffeln der Serie, ist keine eindeutig', [staffelImKatalog([eins, vier], 'S1', 1), staffelImKatalog([eins, vier], 'S1', 4)], [false, false])
  gleich('staffelImKatalog: Folgen anderer Serien zählen nicht mit', staffelImKatalog([vier, folge('S2', 'Andere', 'Andere Staffel 9')], 'S1', 4), true)
  gleich('staffelImKatalog: Serie nicht im Katalog → false, auch mit leerem Katalog', [staffelImKatalog([vier], 'S3', 4), staffelImKatalog([], 'S1', 1)], [false, false])
  gleich('staffelImKatalog: ohne Serienkennung oder ohne Staffel keine Auskunft', [staffelImKatalog([vier], undefined, 4), staffelImKatalog([vier], 'S1', undefined)], [false, false])
  gleich('staffelImKatalog: Staffelname ohne Zahl → nie gleich, auch nicht mit NaN', [staffelImKatalog([folge('S1', 'X', 'X Finale')], 'S1', 1), staffelImKatalog([folge('S1', 'X', 'X Finale')], 'S1', Number.NaN)], [false, false])
}

// ---------- verweise-von-hand: ladeVonHandBelegtAm ----------
function pruefeVonHand(): void {
  const ziel = datei('verweise-von-hand.yaml')
  gleich('ladeVonHandBelegtAm: Datei fehlt → leer', [...ladeVonHandBelegtAm()], [])
  writeFileSync(ziel, 'kein: liste\n')
  gleich('ladeVonHandBelegtAm: Datei ist keine Liste → leer', [...ladeVonHandBelegtAm()], [])
  writeFileSync(
    ziel,
    [
      '- anilistId: 1',
      '  platform: netflix',
      '  url: https://www.netflix.com/title/81000001',
      "  belegtAm: '2026-11-01'",
      '- anilistId: 2',
      '  platform: primevideo',
      '  url: https://www.amazon.de/dp/B0AAAAAAA1?tag=x',
      "  belegtAm: '2026-11-02'",
      '- anilistId: 3',
      '  platform: netflix',
      '  url: https://www.netflix.com/title/81000003',
      '- anilistId: 4',
      '  platform: netflix',
      "  belegtAm: '2026-11-04'",
      '- platform: netflix',
      '  url: https://www.netflix.com/title/81000005',
      "  belegtAm: '2026-11-05'",
      '- anilistId: 6',
      '  url: https://www.netflix.com/title/81000006',
      "  belegtAm: '2026-11-06'",
      '- anilistId: 7',
      '  platform: netflix',
      '  url: https://netflix.com/title/81000001/',
      "  belegtAm: '2026-11-07'",
      '',
    ].join('\n'),
  )
  gleich('ladeVonHandBelegtAm: Adresskern → Tag; nur vollständige Einträge (Kennung, Plattform, Adresse, Datum); gleicher Kern: der spätere Eintrag gewinnt', [...ladeVonHandBelegtAm()], [
    ['netflix.com/title/81000001', '2026-11-07'],
    ['amazon:b0aaaaaaa1', '2026-11-02'],
  ])
  writeFileSync(ziel, '')
  gleich('ladeVonHandBelegtAm: leere Datei → leer', [...ladeVonHandBelegtAm()], [])
  rmSync(ziel)
}

// ---------- zuordnung-riegel: trenneFremdImBestand ----------
async function pruefeRiegelImBestand(): Promise<void> {
  const oeffentlich = join(wurzel, 'public', DATEN)
  mkdirSync(oeffentlich, { recursive: true })
  const A = 'https://www.netflix.com/title/81000001'
  const B = 'https://www.netflix.com/title/81000002'
  const C = 'https://www.netflix.com/title/81000003'
  const D = 'https://www.netflix.com/title/81000004'
  const z = (titleId: number, folgen: number[]) => ({ titleId, folgen })
  const zugeordnet = {
    [`${A}#1`]: z(5, [1, 2]),
    [`${B}#1`]: z(6, [1]),
    [`${C}#1`]: z(7, [1]),
    [`${C}#2`]: z(8, [2, 3]),
    [`${D}#1`]: z(9, [1]),
  }
  const ohneDateien = await leise(() => trenneFremdImBestand(zugeordnet))
  pruefe('trenneFremdImBestand: ohne Beleg-Datei bricht der Riegel laut ab', ohneDateien.fehler !== undefined, ohneDateien)

  writeFileSync(join(oeffentlich, 'cartoons.json'), JSON.stringify([{ id: 900, streams: [{ url: A }] }, { id: 901, streams: [] }]))
  writeFileSync(join(oeffentlich, 'ohne-synchro.json'), JSON.stringify([{ id: 902, streams: [{ url: 'https://example.org/x', seite: B }] }]))
  writeFileSync(datei('dub-confirmed.yaml'), ['- anilistId: 8', `  url: ${C}`, '- anilistId: 20', '  url: https://example.org/y', ''].join('\n'))
  const r = trenneFremdImBestand(zugeordnet)
  gleich('trenneFremdImBestand: eigene Einträge — die freie Adresse und der Eintrag mit dem eigenen Handbeleg', Object.keys(r.eigene), [`${C}#2`, `${D}#1`])
  gleich('trenneFremdImBestand: abgewiesen je Adresse mit Besitzer aus Cartoon, Titel ohne Synchro (auch über `seite`) und Handbeleg, Folgen je Adresse summiert', r.abgewiesen, [
    { url: A, titel: null, grund: 'Adresse gehört cartoons.json:900: Zuordnung zu 5 abgewiesen', folgen: 2 },
    { url: B, titel: null, grund: 'Adresse gehört ohne-synchro.json:902: Zuordnung zu 6 abgewiesen', folgen: 1 },
    { url: C, titel: null, grund: 'Adresse gehört Handbeleg:8: Zuordnung zu 7 abgewiesen', folgen: 1 },
  ])
  gleich('trenneFremdImBestand: der eigene Eintrag bleibt dasselbe Objekt', trenneFremdImBestand(zugeordnet).eigene[`${D}#1`] === zugeordnet[`${D}#1`], true)
  writeFileSync(datei('dub-confirmed.yaml'), '')
  const ohneBelege = trenneFremdImBestand({ [`${C}#1`]: z(7, [1]) })
  gleich('trenneFremdImBestand: leere Beleg-Datei → kein Handbeleg sperrt', [Object.keys(ohneBelege.eigene), ohneBelege.abgewiesen], [[`${C}#1`], []])
  gleich('trenneFremdImBestand: leere Zuordnung → nichts', trenneFremdImBestand({}), { eigene: {}, abgewiesen: [] })
}

try {
  await pruefeSchreibePremiere()
  pruefePrimeGruppen()
  await pruefeQuittieren()
  pruefeNetzZaehlung()
  pruefeGrenzenDatei()
  await pruefeKatalog()
  pruefeUmfeld()
  pruefeStaffelImKatalog()
  pruefeVonHand()
  await pruefeRiegelImBestand()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-ab: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-ab: alle Prüfungen bestanden')
