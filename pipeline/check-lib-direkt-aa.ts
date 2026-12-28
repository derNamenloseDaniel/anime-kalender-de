/**
 * Direkte Tests für zehn Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil AA):
 * `bearbeiteAdresse` (cr-dub-adresse), `waehleAdressen` (cr-dub-auswahl), `zeitbudgetBefunde` (cr-neu-stuendlich),
 * `discPruefQuellenLaden` (disc-anisearch-datum), `schreibeEingabeStand` (eingabe-stand), `handpruefungSchreiben` (jw-handpruefung),
 * `schreibeKatalogReleaseVonHand` (katalog-belege), `ladeKontext` (luecken-kontext), `schreibeLueckenListen` (luecken-schreiben)
 * und `messBeleg` (news-verspaetung).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder,
 * Grenzen von beiden Seiten. Kein Netz, kein `public/data` des Repos: Dateien liegen in einer Wegwerf-Wurzel (`AK_ROOT`),
 * Crunchyroll-Quelle und Seitenbefund sind eingespeiste Attrappen, „heute“ ist die feste Uhr.
 */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { festeUhr } from '../tools/feste-uhr.ts'
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import type { CrQuelle, CrunchyrollSeiten } from './lib/crunchyroll-api.ts'
import type { AdressKontext } from './lib/cr-dub-adresse.ts'
import type { AuswahlSchalter } from './lib/cr-dub-auswahl.ts'
import type { KennungsDatei } from './lib/cr-dub-kennungen.ts'
import type { Workflow } from './lib/cr-neu-stuendlich.ts'
import type { Handpruefung } from './lib/jw-handpruefung.ts'
import type { Kontext } from './lib/luecken-rahmen.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

/** Führt `f` aus und gibt die Konsolenzeilen (log und warn) mit zurück; ein Fehler kommt als Text, nicht als Wurf. */
async function leise<T>(f: () => T | Promise<T>): Promise<{ wert: T | undefined; fehler: string | undefined; zeilen: string[] }> {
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

const wurzel = mkdtempSync(join(tmpdir(), 'lib-direkt-aa-'))
const ausgangsOrdner = process.cwd()
process.env.AK_ROOT = wurzel
const echteUhr = festeUhr('2026-12-08T12:00:00Z')
// Erst nach dem Setzen von AK_ROOT laden: `util.ts` liest die Wurzel beim Laden.
const { bearbeiteAdresse } = await import('./lib/cr-dub-adresse.ts')
const { waehleAdressen } = await import('./lib/cr-dub-auswahl.ts')
const { zeitbudgetBefunde } = await import('./lib/cr-neu-stuendlich.ts')
const { discPruefQuellenLaden } = await import('./lib/disc-anisearch-datum.ts')
const { schreibeEingabeStand } = await import('./lib/eingabe-stand.ts')
const { handpruefungSchreiben } = await import('./lib/jw-handpruefung.ts')
const { schreibeKatalogReleaseVonHand } = await import('./lib/katalog-belege.ts')
const { ladeKontext } = await import('./lib/luecken-kontext.ts')
const { schreibeLueckenListen } = await import('./lib/luecken-schreiben.ts')
const { messBeleg } = await import('./lib/news-verspaetung.ts')
const { CrunchyrollGesperrt } = await import('./lib/crunchyroll-api.ts')
const { ZugangspaketFehlt } = await import('./lib/crunchyroll-zugang.ts')

const pfad = (...teile: string[]): string => join(wurzel, ...teile)
const schreibe = (teil: string, inhalt: unknown): void => {
  mkdirSync(dirname(pfad(teil)), { recursive: true })
  writeFileSync(pfad(teil), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const loesche = (...teile: string[]): void => rmSync(pfad(...teile), { recursive: true, force: true })

// ---------- cr-dub-adresse: bearbeiteAdresse ----------
const FOLGEN_URL = 'https://www.crunchyroll.com/de/watch/GEPIA1/folge'
type Aufrufe = {
  seitenUrls: string[]
  staffelnIds: string[]
  objekte: string[][]
  melden: { i: number; kurz: string; serie: CrSerie }[]
  melde: { jetzt: number; text?: string }[]
  sichern: number
  kennungenSichern: number
}
type KontextOptionen = {
  staffeln?: (id: string) => Promise<{ roh: string; data: [] } | undefined>
  befunde?: Record<string, { seriesId?: string; ziel?: string; art?: 'weg' | 'fehlt'; zeile?: string }>
  folgeSerie?: string
  kennungen?: KennungsDatei['adressen']
  bestand?: [string, CrSerie][]
  jeSerie?: [string, CrSerie][]
  nurFehler?: boolean
}
function adressKontext(o: KontextOptionen = {}): { k: AdressKontext; ruf: Aufrufe } {
  const ruf: Aufrufe = { seitenUrls: [], staffelnIds: [], objekte: [], melden: [], melde: [], sichern: 0, kennungenSichern: 0 }
  const quelle = {
    katalog: undefined,
    ausArchiv: true,
    staffeln: async (id: string) => {
      ruf.staffelnIds.push(id)
      return o.staffeln ? o.staffeln(id) : undefined
    },
    folgen: async () => undefined,
    objekte: async (guids: string[]) => {
      ruf.objekte.push(guids)
      return o.folgeSerie ? { roh: '[]', data: [{ id: guids[0], episode_metadata: { series_id: o.folgeSerie } }] } : undefined
    },
  } as unknown as CrQuelle
  const seiten = {
    seitenBefund: async (url: string) => {
      ruf.seitenUrls.push(url)
      return o.befunde?.[url] ?? { ziel: url }
    },
  } as unknown as CrunchyrollSeiten
  const k: AdressKontext = {
    quelle,
    kennungen: { aufgeloestAm: '2026-12-01', adressen: { ...(o.kennungen ?? {}) } },
    bestand: new Map(o.bestand ?? []),
    jeSerie: new Map(o.jeSerie ?? []),
    neuFolgen: new Map(),
    spaeteste: {},
    seitenHolen: async () => seiten,
    nurFehler: o.nurFehler ?? false,
    fehlerGrenze: '2026-12-01',
    melden: (i, kurz, serie) => void ruf.melden.push({ i, kurz, serie }),
    melde: (jetzt, text) => void ruf.melde.push({ jetzt, text }),
    sichern: () => void ruf.sichern++,
    kennungenSichern: () => void ruf.kennungenSichern++,
  }
  return { k, ruf }
}
const serieMit = (url: string, rest: Partial<CrSerie>): CrSerie => ({ url, quelle: 'api', geprueftAm: '2026-12-01', ...rest })
const zaehler = (e: { neuAufgeloest: number; ohneKennung: number; ohneDeutsch: number; gestoert: number; gesperrt: boolean }): number[] => [
  e.neuAufgeloest,
  e.ohneKennung,
  e.ohneDeutsch,
  e.gestoert,
  e.gesperrt ? 1 : 0,
]

async function pruefeBearbeiteAdresse(): Promise<void> {
  const url = 'https://www.crunchyroll.com/de/series/GAAA1/alpha'
  const kurz = 'series/GAAA1/alpha'
  const keineAntwort = 'Content-API hat auf die Staffelliste nicht geantwortet'

  // Kennung steht in der Adresse, die API antwortet nicht: Fehlersatz wird abgelegt, nichts wird aufgelöst.
  const a = adressKontext()
  const ea = await bearbeiteAdresse(3, url, a.k)
  gleich('bearbeiteAdresse: Kennung in der Adresse, API stumm → alle Zähler 0', zaehler(ea), [0, 0, 0, 0, 0])
  gleich('bearbeiteAdresse: Staffelliste wird zur Kennung aus der Adresse gefragt', a.ruf.staffelnIds, ['GAAA1'])
  gleich('bearbeiteAdresse: kein Seitenaufruf, wenn die Kennung in der Adresse steht', a.ruf.seitenUrls, [])
  const sa = a.k.bestand.get(url)
  gleich('bearbeiteAdresse: Fehlersatz im Bestand mit Kennung, Quelle, Tag und Fehlertext', [sa?.seriesId, sa?.quelle, sa?.geprueftAm, sa?.fehler], ['GAAA1', 'api', '2026-12-08', keineAntwort])
  gleich('bearbeiteAdresse: Serie wird für den Lauf gemerkt (jeSerie)', [...a.k.jeSerie.keys()], ['GAAA1'])
  gleich('bearbeiteAdresse: melden mit Nummer und Kurzadresse ohne Host und Sprache', a.ruf.melden.map((m) => [m.i, m.kurz, m.serie === sa]), [[3, kurz, true]])
  gleich('bearbeiteAdresse: melde zählt i+1 und nennt die Kurzadresse', a.ruf.melde, [{ jetzt: 4, text: kurz }])
  gleich('bearbeiteAdresse: i=3 sichert nichts', [a.ruf.sichern, a.ruf.kennungenSichern], [0, 0])

  // Sicherung je zehnter Adresse: i=9 und i=19 sichern beide Dateien, i=8 und i=10 nicht.
  for (const [i, soll] of [[8, 0], [9, 1], [10, 0], [19, 1]] as const) {
    const b = adressKontext()
    await bearbeiteAdresse(i, url, b.k)
    gleich(`bearbeiteAdresse: i=${i} sichert ${soll}× Bestand und ${soll}× Kennungen`, [b.ruf.sichern, b.ruf.kennungenSichern], [soll, soll])
    gleich(`bearbeiteAdresse: i=${i} meldet den Fortschritt ${i + 1}`, b.ruf.melde.map((m) => m.jetzt), [i + 1])
  }

  // Ein Fehlersatz überschreibt keinen guten Eintrag: gestört, gemeldet wird der alte Eintrag, kein Fortschritt, keine Sicherung.
  const gut = serieMit(url, { seriesId: 'GAAA1', geprueftAm: '2026-11-01', deutschImAngebot: true })
  const c = adressKontext({ bestand: [[url, gut]] })
  const ec = await bearbeiteAdresse(9, url, c.k)
  gleich('bearbeiteAdresse: Fehlersatz über gutem Eintrag → gestoert 1, sonst 0', zaehler(ec), [0, 0, 0, 1, 0])
  gleich('bearbeiteAdresse: guter Eintrag bleibt samt Prüfdatum', c.k.bestand.get(url), gut)
  gleich('bearbeiteAdresse: gestört meldet den alten Eintrag', c.ruf.melden.map((m) => m.serie === gut), [true])
  gleich('bearbeiteAdresse: gestört beendet früh (kein Fortschritt, keine Sicherung auch bei i=9)', [c.ruf.melde.length, c.ruf.sichern, c.ruf.kennungenSichern], [0, 0, 0])

  // Serie schon im Lauf geholt: keine API-Anfrage, die Kopie trägt die Adresse dieser Anfrage; nur „false“ zählt als ohne Deutsch.
  const ohne = serieMit('https://www.crunchyroll.com/de/series/GAAA1/andere', { seriesId: 'GAAA1', deutschImAngebot: false })
  const d = adressKontext({ jeSerie: [['GAAA1', ohne]] })
  const ed = await bearbeiteAdresse(0, url, d.k)
  gleich('bearbeiteAdresse: deutschImAngebot false → ohneDeutsch 1', zaehler(ed), [0, 0, 1, 0, 0])
  gleich('bearbeiteAdresse: gemerkte Serie → keine Staffelanfrage', d.ruf.staffelnIds, [])
  gleich('bearbeiteAdresse: Kopie trägt die Adresse des Aufrufs', d.k.bestand.get(url)?.url, url)
  gleich('bearbeiteAdresse: gemeldet wird die Kopie mit Adresse des Aufrufs', d.ruf.melden.map((m) => m.serie.url), [url])
  for (const [name, wert] of [['true', true], ['unbekannt', undefined]] as const) {
    const j = adressKontext({ jeSerie: [['GAAA1', serieMit(url, { seriesId: 'GAAA1', deutschImAngebot: wert })]] })
    gleich(`bearbeiteAdresse: deutschImAngebot ${name} zählt nicht als ohne Deutsch`, zaehler(await bearbeiteAdresse(0, url, j.k)), [0, 0, 0, 0, 0])
  }

  await pruefeAufloesen()
  await pruefeKeineKennung()
  await pruefeWiedervorlage()
  await pruefeFehlerwege(url)
}

async function pruefeAufloesen(): Promise<void> {
  const slug = 'https://www.crunchyroll.com/de/some-slug'
  const gefunden = serieMit('', { seriesId: 'GCCC3', deutschImAngebot: false })
  // Seite nennt die Kennung.
  const a = adressKontext({ befunde: { [slug]: { seriesId: 'GCCC3', ziel: 'https://www.crunchyroll.com/de/series/GCCC3/x' } }, jeSerie: [['GCCC3', gefunden]] })
  const ea = await bearbeiteAdresse(0, slug, a.k)
  gleich('bearbeiteAdresse: Seite nennt die Kennung → neuAufgeloest 1 und die Serie wird gelesen (ohneDeutsch 1)', zaehler(ea), [1, 0, 1, 0, 0])
  gleich('bearbeiteAdresse: ein Seitenaufruf für die Adresse', a.ruf.seitenUrls, [slug])
  gleich(
    'bearbeiteAdresse: Gedächtnis hält Kennung, Ziel und Tag; kein Fehler, keine Art',
    JSON.stringify(a.k.kennungen.adressen[slug]),
    JSON.stringify({ seriesId: 'GCCC3', ziel: 'https://www.crunchyroll.com/de/series/GCCC3/x', geprueftAm: '2026-12-08' }),
  )
  // Kennung schon im Gedächtnis: kein Aufruf, nicht neu aufgelöst, trotzdem gelesen.
  const b = adressKontext({ kennungen: { [slug]: { seriesId: 'GCCC3', geprueftAm: '2026-01-01' } }, jeSerie: [['GCCC3', gefunden]] })
  const eb = await bearbeiteAdresse(0, slug, b.k)
  gleich('bearbeiteAdresse: Kennung aus dem Gedächtnis → neuAufgeloest 0, ohneDeutsch 1', zaehler(eb), [0, 0, 1, 0, 0])
  gleich('bearbeiteAdresse: Gedächtnis-Kennung kostet keinen Seitenaufruf', b.ruf.seitenUrls, [])
  // Folgenadresse: die Serie steht hinter der Folgenkennung (zuerst die Kennung aus dem Ziel).
  const c = adressKontext({ befunde: { [FOLGEN_URL]: { ziel: FOLGEN_URL } }, folgeSerie: 'GDDD4', jeSerie: [['GDDD4', serieMit('', { seriesId: 'GDDD4', deutschImAngebot: false })]] })
  const ec = await bearbeiteAdresse(0, FOLGEN_URL, c.k)
  gleich('bearbeiteAdresse: Folgenadresse → Serie über die Folgenkennung gefunden', [zaehler(ec), c.k.kennungen.adressen[FOLGEN_URL]?.seriesId], [[1, 0, 1, 0, 0], 'GDDD4'])
  gleich('bearbeiteAdresse: Folgenkennung wird nachgeschlagen', c.ruf.objekte[0], ['GEPIA1'])
  // Die Folgenkennung steht nur im Ziel (Adresse ist ein Slug) oder nur in der Adresse (Ziel ist ein Slug).
  const imZiel = adressKontext({ befunde: { [slug]: { ziel: FOLGEN_URL } }, folgeSerie: 'GDDD4', jeSerie: [['GDDD4', serieMit('', { seriesId: 'GDDD4', deutschImAngebot: false })]] })
  await bearbeiteAdresse(0, slug, imZiel.k)
  gleich('bearbeiteAdresse: Folgenkennung nur im Ziel → Serie gefunden', [imZiel.k.kennungen.adressen[slug]?.seriesId, imZiel.ruf.objekte], ['GDDD4', [['GEPIA1']]])
  const inAdresse = adressKontext({ befunde: { [FOLGEN_URL]: { ziel: slug } }, folgeSerie: 'GDDD4', jeSerie: [['GDDD4', serieMit('', { seriesId: 'GDDD4', deutschImAngebot: false })]] })
  await bearbeiteAdresse(0, FOLGEN_URL, inAdresse.k)
  gleich('bearbeiteAdresse: Folgenkennung nur in der Adresse → Serie gefunden', [inAdresse.k.kennungen.adressen[FOLGEN_URL]?.seriesId, inAdresse.ruf.objekte], ['GDDD4', [['GEPIA1']]])
  // Nennt die Seite Kennung und Befund zugleich, gilt die Kennung: gelesen, ohne Art und ohne Fehler im Gedächtnis.
  const beides = adressKontext({ befunde: { [slug]: { seriesId: 'GCCC3', art: 'weg', zeile: 'Zeile', ziel: slug } }, jeSerie: [['GCCC3', gefunden]] })
  const eb2 = await bearbeiteAdresse(0, slug, beides.k)
  gleich('bearbeiteAdresse: Kennung und Befund zugleich → die Kennung gilt (ohneDeutsch 1, nichts als „weg“ abgelegt)', [zaehler(eb2), beides.k.bestand.get(slug)?.nichtVerfuegbar], [[1, 0, 1, 0, 0], undefined])
  gleich('bearbeiteAdresse: Gedächtnis ohne Art und Fehler bei gefundener Kennung', [beides.k.kennungen.adressen[slug]?.art, beides.k.kennungen.adressen[slug]?.fehler], [undefined, undefined])
}

async function pruefeKeineKennung(): Promise<void> {
  const weg = 'https://www.crunchyroll.com/de/slug-weg'
  const zeile = 'Leider sind die Videos dieser Serie nicht mehr verfügbar'
  // Die Seite sagt selbst, dass es die Serie nicht gibt: Befund nichtVerfuegbar, Zähler nur neuAufgeloest.
  for (const [i, sichert] of [[4, 0], [9, 1]] as const) {
    const a = adressKontext({ befunde: { [weg]: { art: 'weg', zeile, ziel: weg } } })
    const ea = await bearbeiteAdresse(i, weg, a.k)
    gleich(`bearbeiteAdresse: Seite sagt „weg“ (i=${i}) → neuAufgeloest 1, ohneKennung 0`, zaehler(ea), [1, 0, 0, 0, 0])
    gleich(`bearbeiteAdresse: Seite sagt „weg“ (i=${i}) → Befund nichtVerfuegbar mit Zeile`, JSON.stringify(a.k.bestand.get(weg)), JSON.stringify({ url: weg, quelle: 'api', nichtVerfuegbar: true, geprueftAm: '2026-12-08', fehler: zeile }))
    gleich(`bearbeiteAdresse: Seite sagt „weg“ (i=${i}) → Gedächtnis mit Art und Fehlerzeile`, [a.k.kennungen.adressen[weg]?.art, a.k.kennungen.adressen[weg]?.fehler, a.k.kennungen.adressen[weg]?.seriesId], ['weg', zeile, undefined])
    gleich(`bearbeiteAdresse: Seite sagt „weg“ (i=${i}) → Sicherung ${sichert}× beide Dateien, Fortschritt ${i + 1}`, [a.ruf.sichern, a.ruf.kennungenSichern, a.ruf.melde.map((m) => m.jetzt)], [sichert, sichert, [i + 1]])
    gleich(`bearbeiteAdresse: Seite sagt „weg“ (i=${i}) → gemeldet`, a.ruf.melden.map((m) => [m.i, m.kurz]), [[i, 'slug-weg']])
  }
  // Aufgelöst ohne Befund: keine Kennung, ein Fehler und kein Befund; Sicherung nur des Bestands (nicht der Kennungen).
  const b = adressKontext()
  const eb = await bearbeiteAdresse(9, weg, b.k)
  gleich('bearbeiteAdresse: nichts gefunden → neuAufgeloest 1 und ohneKennung 1', zaehler(eb), [1, 1, 0, 0, 0])
  gleich('bearbeiteAdresse: nichts gefunden → Fehler statt Befund', JSON.stringify(b.k.bestand.get(weg)), JSON.stringify({ url: weg, quelle: 'api', geprueftAm: '2026-12-08', fehler: 'keine Serienkennung hinter dieser Adresse' }))
  gleich('bearbeiteAdresse: nichts gefunden bei i=9 → nur der Bestand wird gesichert', [b.ruf.sichern, b.ruf.kennungenSichern, b.ruf.melde.map((m) => m.jetzt)], [1, 0, [10]])
  gleich('bearbeiteAdresse: nichts gefunden → gemeldet mit Nummer und Kurzadresse', b.ruf.melden.map((m) => [m.i, m.kurz]), [[9, 'slug-weg']])
  const c = adressKontext({ befunde: { [weg]: { zeile: 'Zeile der Seite', ziel: weg } } })
  await bearbeiteAdresse(0, weg, c.k)
  gleich('bearbeiteAdresse: Zeile der Seite ohne Art wird Fehlertext', c.k.bestand.get(weg)?.fehler, 'Zeile der Seite')
}

async function pruefeWiedervorlage(): Promise<void> {
  const u = 'https://www.crunchyroll.com/de/slug-alt'
  const eintrag = (geprueftAm: string, rest: Record<string, unknown> = {}) => ({ [u]: { geprueftAm, ...rest } })
  // Nichtauskunft im Gedächtnis: gilt bis zur Grenze (2026-12-01), danach wird die Seite neu gefragt.
  const frisch = adressKontext({ kennungen: eintrag('2026-12-05', { fehler: 'alter Fehler' }) })
  const ef = await bearbeiteAdresse(0, u, frisch.k)
  gleich('bearbeiteAdresse: junge Nichtauskunft → kein Seitenaufruf, ohneKennung 1, neuAufgeloest 0', [frisch.ruf.seitenUrls, zaehler(ef)], [[], [0, 1, 0, 0, 0]])
  gleich('bearbeiteAdresse: junge Nichtauskunft trägt ihren alten Fehlertext', frisch.k.bestand.get(u)?.fehler, 'alter Fehler')
  const grenze = adressKontext({ kennungen: eintrag('2026-12-01', { fehler: 'alter Fehler' }) })
  await bearbeiteAdresse(0, u, grenze.k)
  gleich('bearbeiteAdresse: Nichtauskunft genau an der Grenze gilt noch (kein Aufruf)', grenze.ruf.seitenUrls, [])
  const alt = adressKontext({ kennungen: eintrag('2026-11-30', { fehler: 'alter Fehler' }) })
  const ea = await bearbeiteAdresse(0, u, alt.k)
  gleich('bearbeiteAdresse: Nichtauskunft einen Tag vor der Grenze → Seite wird neu gefragt', [alt.ruf.seitenUrls, zaehler(ea)], [[u], [1, 1, 0, 0, 0]])
  const nurFehler = adressKontext({ kennungen: eintrag('2026-12-05', { fehler: 'alter Fehler' }), nurFehler: true })
  await bearbeiteAdresse(0, u, nurFehler.k)
  gleich('bearbeiteAdresse: nurFehler fragt auch eine junge Nichtauskunft neu', nurFehler.ruf.seitenUrls, [u])
  // Fehlertext fehlt im Gedächtnis: Standardtext.
  const ohneText = adressKontext({ kennungen: eintrag('2026-12-05') })
  await bearbeiteAdresse(0, u, ohneText.k)
  gleich('bearbeiteAdresse: Gedächtnis ohne Fehlertext → Standardtext', ohneText.k.bestand.get(u)?.fehler, 'keine Serienkennung zu dieser Adresse')
  // Befund „weg“ im Gedächtnis bleibt Befund, auch ohne neuen Aufruf; steht die Adresse als nicht verfügbar im Bestand, wird sie nicht neu gefragt.
  const weg = { fehler: 'Zeile', art: 'weg' as const }
  const befund = adressKontext({ kennungen: eintrag('2026-11-01', weg), bestand: [[u, serieMit(u, { nichtVerfuegbar: true, fehler: 'Zeile' })]] })
  const eb = await bearbeiteAdresse(0, u, befund.k)
  gleich('bearbeiteAdresse: Bestand „nicht verfügbar“ → auch eine alte Nichtauskunft wird nicht neu gefragt', [befund.ruf.seitenUrls, zaehler(eb)], [[], [0, 1, 0, 0, 0]])
  gleich('bearbeiteAdresse: Befund aus dem Gedächtnis bleibt nichtVerfuegbar mit Zeile', [befund.k.bestand.get(u)?.nichtVerfuegbar, befund.k.bestand.get(u)?.fehler], [true, 'Zeile'])
  const nurDa = adressKontext({ kennungen: eintrag('2026-11-01', weg) })
  await bearbeiteAdresse(0, u, nurDa.k)
  gleich('bearbeiteAdresse: dieselbe alte Nichtauskunft ohne Bestandsbefund wird neu gefragt', nurDa.ruf.seitenUrls, [u])
}

async function pruefeFehlerwege(url: string): Promise<void> {
  // Bot-Sperre: der Lauf endet, nichts wird abgelegt, gesichert oder gemeldet (auch nicht bei i=9).
  const a = adressKontext({
    staffeln: async () => {
      throw new CrunchyrollGesperrt('Bot-Sperre')
    },
  })
  const ra = await leise(() => bearbeiteAdresse(9, url, a.k))
  gleich('bearbeiteAdresse: Sperre → gesperrt 1, sonst 0', ra.wert && zaehler(ra.wert), [0, 0, 0, 0, 1])
  gleich('bearbeiteAdresse: Sperre → Warnung mit Zahl der Adressen und Meldung', ra.zeilen[0]?.includes('Crunchyroll hat nach 9 Adressen dichtgemacht: Bot-Sperre'), true)
  gleich('bearbeiteAdresse: Sperre → nichts im Bestand, keine Sicherung, kein Fortschritt', [a.k.bestand.size, a.ruf.sichern, a.ruf.kennungenSichern, a.ruf.melde.length, a.ruf.melden.length], [0, 0, 0, 0, 0])
  // Fehlendes Zugangspaket: der Fehler fliegt weiter.
  const b = adressKontext({
    staffeln: async () => {
      throw new ZugangspaketFehlt('Paket abgelaufen')
    },
  })
  const rb = await leise(() => bearbeiteAdresse(0, url, b.k))
  gleich('bearbeiteAdresse: ZugangspaketFehlt fliegt nach oben', rb.fehler, 'Paket abgelaufen')
  // Anderer Fehler: Warnung mit Adresse und auf 100 Zeichen gekürzter Meldung, Adresse bleibt offen, Lauf geht weiter.
  const lang = 'x'.repeat(100) + 'ZUVIEL'
  const c = adressKontext({
    staffeln: async () => {
      throw new Error(lang)
    },
  })
  const rc = await leise(() => bearbeiteAdresse(9, url, c.k))
  gleich('bearbeiteAdresse: anderer Fehler → keine Zähler, nicht gesperrt', rc.wert && zaehler(rc.wert), [0, 0, 0, 0, 0])
  gleich('bearbeiteAdresse: anderer Fehler → Warnung mit Adresse und genau 100 Zeichen der Meldung', rc.zeilen[0]?.endsWith(`${url}: ${'x'.repeat(100)}`), true)
  gleich('bearbeiteAdresse: anderer Fehler → nichts abgelegt, Sicherung und Fortschritt wie üblich', [c.k.bestand.size, c.ruf.sichern, c.ruf.kennungenSichern, c.ruf.melde.map((m) => m.jetzt)], [0, 1, 1, [10]])
}

// ---------- cr-dub-auswahl: waehleAdressen ----------
const CR = 'https://www.crunchyroll.com/de/series/'
const stream = (u: string, extra: Record<string, unknown> = {}) => ({ platform: 'crunchyroll', url: u, ...extra })
const titel = (id: number, jpYear: number, streams: unknown[]): Title => ({ id, jpYear, streams }) as unknown as Title
const schalter = (rest: Partial<AuswahlSchalter> = {}): AuswahlSchalter => ({
  neu: false,
  nurFehler: false,
  nurNeu: false,
  nurOffene: false,
  alterGesetzt: false,
  wiedervorlageTage: 28,
  fehlerTage: 7,
  limit: 0,
  ...rest,
})
const stand = (u: string, geprueftAm: string, rest: Partial<CrSerie> = {}): CrSerie => ({ url: u, seriesId: /series\/([A-Z0-9]+)/.exec(u)?.[1], quelle: 'api', geprueftAm, ...rest })

const SCHLUESSEL = ['jung', 'jungOk', 'mittel', 'mittelAlt', 'alt', 'altAlt', 'termin', 'geteilt', 'neu', 'fehlerJung', 'fehlerAlt', 'weg', 'us', 'terminOk', 'terminHeute', 'jung2024', 'mittel2015', 'ohneJahr']
const SLUG = 'https://www.crunchyroll.com/de/some-slug-neu'

function auswahlAufbauen(): { titles: Title[]; u: Record<string, string> } {
  const u: Record<string, string> = {}
  for (const n of SCHLUESSEL) u[n] = `${CR}G${n.toUpperCase()}/${n}`
  const titles = [
    titel(1, 2025, [stream(u.jung!)]),
    titel(2, 2025, [stream(u.jungOk!)]),
    titel(3, 2020, [stream(u.mittel!)]),
    titel(4, 2020, [stream(u.mittelAlt!)]),
    titel(5, 2010, [stream(u.alt!)]),
    titel(6, 2010, [stream(u.altAlt!)]),
    titel(7, 2000, [stream(u.termin!)]),
    titel(8, 2000, [stream(u.geteilt!)]),
    titel(9, 2025, [stream(u.geteilt!)]),
    titel(10, 2000, [stream(u.neu!), { platform: 'amazon', url: 'https://www.amazon.de/dp/B0' }, stream('https://www.amazon.de/dp/B1?ref=crunchyroll'), stream('keine adresse')]),
    titel(11, 2000, [stream(u.fehlerJung!, { dub: false })]),
    titel(12, 2000, [stream(u.fehlerAlt!)]),
    titel(13, 2000, [stream(u.weg!)]),
    titel(14, 2000, [stream(u.us!)]),
    titel(15, 2000, [stream(u.terminOk!)]),
    titel(16, 2000, [stream(u.terminHeute!)]),
    titel(17, 2024, [stream(u.jung2024!)]),
    titel(18, 2015, [stream(u.mittel2015!)]),
    { id: 19, streams: [stream(u.ohneJahr!)] } as unknown as Title,
    titel(20, 2000, [stream(SLUG)]),
  ]
  return { titles, u }
}

function auswahlDateien(u: Record<string, string>): void {
  schreibe('public/data/events.json', [
    { titleId: 7, date: '2026-12-20' },
    { titleId: 5, date: '2026-12-01' },
    { titleId: 15, date: '2026-12-20' },
    { titleId: 16, date: '2026-12-08' },
  ])
  const kachel = `${CR}GKACHEL/kachel`
  const kachel2 = `${CR}GKACHEL2/kachel2`
  schreibe('data/crunchyroll-dub.json', {
    serien: [
      stand(u.jung!, '2026-11-23'), // 15 Tage, Frist 14 → fällig
      stand(u.jungOk!, '2026-11-24'), // genau 14 Tage → noch frisch
      stand(u.mittel!, '2026-11-10'), // genau 28 Tage → noch frisch
      stand(u.mittelAlt!, '2026-11-09'), // 29 Tage → fällig
      stand(u.alt!, '2026-09-09'), // genau 90 Tage → noch frisch
      stand(u.altAlt!, '2026-09-08'), // 91 Tage → fällig
      stand(u.termin!, '2026-11-30'), // 8 Tage, Termin voraus → Frist 7 → fällig (ohne Termin 90 → frisch)
      stand(u.geteilt!, '2026-11-20'), // zwei Titel, kürzeste Frist (14) gilt → fällig
      stand(u.fehlerJung!, '2026-12-01', { fehler: 'x' }), // Nichtauskunft genau an der Grenze → frisch
      stand(u.fehlerAlt!, '2026-11-30', { fehler: 'x' }), // Nichtauskunft einen Tag vor der Grenze → fällig, nachgefasst
      stand(u.weg!, '2026-11-20', { fehler: 'Leider nicht verfügbar', nichtVerfuegbar: true }), // Befund, Frist 90 → frisch
      stand(u.us!, '2026-12-07', { katalog: 'us' }),
      stand(u.terminOk!, '2026-12-01'), // genau 7 Tage, Termin voraus → noch frisch
      stand(u.terminHeute!, '2026-11-30'), // Termin heute zählt als Termin → Frist 7 → fällig
      stand(u.jung2024!, '2026-11-23'), // jpYear 2024 ist „jung“ (Frist 14) → fällig
      stand(u.mittel2015!, '2026-11-09'), // jpYear 2015 ist „mittel“ (Frist 28) → fällig
      stand(u.ohneJahr!, '2026-10-10'), // ohne Jahr → alt (Frist 90) → frisch
      stand(SLUG, '2026-11-01', { seriesId: 'GMITTEL' }), // Kennung nur im Bestand; neue Folge am 05.11. → fällig
      stand(kachel, '2026-11-22'), // Kachel 20.11., neue Folge 25.11. → die spätere zählt → fällig
      stand(kachel2, '2026-11-10'), // nur Kachel 20.11., Frist 28 Tage (Standard) sonst frisch → fällig
    ],
  })
  schreibe('data/verweise-entfernt.json', {
    verweise: [
      { titleId: 99, plattform: 'crunchyroll', url: `${CR}GENTFERNT/entfernt` },
      { titleId: 98, plattform: 'amazon', url: `${CR}GAMAZON/amazon` },
      { titleId: 97, plattform: 'crunchyroll' },
    ],
  })
  schreibe('data/crunchyroll-neu.json', {
    folgen: [
      { serieId: 'GJUNG', gesehenAm: '2026-11-01', guid: 'g0' },
      { serieId: 'GJUNG', gesehenAm: '2026-12-03', guid: 'g1' },
      { serieId: 'GJUNG', guid: 'g2' },
      { gesehenAm: '2026-12-03', guid: 'g3' },
      { serieId: 'GMITTEL', gesehenAm: '2026-11-05', guid: 'g4' },
      { serieId: 'GALT', guid: 'g5' },
      { serieId: 'GKACHEL', gesehenAm: '2026-11-25', guid: 'g6' },
      { serieId: 'GNEU', gesehenAm: '2026-12-04', guid: 'g7' },
      { serieId: 'GMITTELALT', gesehenAm: '2026-11-05', guid: 'g8' }, // vor dem letzten Blick (09.11.): Frist abgelaufen, aber nichts Neues
    ],
  })
  // Ein Nein vom 01.11. und ein erschienener Termin am 20.11. beim selben Anbieter: die Kachel macht die Serie sofort fällig.
  schreibe('data/dub-confirmed.yaml', [60, 61].map((id) => `- anilistId: ${id}\n  platform: crunchyroll\n  dub: false\n  checkedAt: '2026-11-01'\n`).join(''))
  const termin = (id: number, url: string) => ({
    slug: `crunchyroll-${id}`,
    titleId: id,
    name: 'Probe',
    platform: 'crunchyroll',
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: '2026-11-20', episodeCount: 1, estimated: false },
    sources: ['https://example.org/'],
    platformUrl: url,
  })
  schreibe('public/data/releases.json', [termin(60, kachel), termin(61, kachel2)])
}

const ohnePraefix = (a: { adressen: string[] }): string[] => a.adressen.map((x) => x.replace(CR, ''))

async function pruefeWaehleAdressen(): Promise<void> {
  const { titles, u } = auswahlAufbauen()
  auswahlDateien(u)
  const lauf = async (katalog: string | undefined, o: AuswahlSchalter) => leise(() => waehleAdressen(titles, katalog, o))
  // Regelweg: je Altersgruppe ihre Frist; fällig sind die gestaffelten Grenzfälle, ein Titel ohne Bestand, die entfernten Adressen.
  const a = await lauf('de', schalter())
  const r = a.wert!
  gleich(
    'waehleAdressen: Regelweg → fällige Adressen sortiert (Frist je Gruppe, Termin, kürzeste Frist, Nichtauskunft, Katalog, Neuzugang, Kachel, entfernte)',
    ohnePraefix(r),
    ['GALTALT/altAlt', 'GENTFERNT/entfernt', 'GFEHLERALT/fehlerAlt', 'GGETEILT/geteilt', 'GJUNG/jung', 'GJUNG2024/jung2024', 'GKACHEL/kachel', 'GKACHEL2/kachel2', 'GMITTEL2015/mittel2015', 'GMITTELALT/mittelAlt', 'GNEU/neu', 'GTERMIN/termin', 'GTERMINHEUTE/terminHeute', 'GUS/us', SLUG],
  )
  gleich('waehleAdressen: schonDa zählt die frischen (jungOk, mittel, alt, fehlerJung, weg, terminOk, ohneJahr)', r.schonDa, 7)
  gleich('waehleAdressen: nachgefasst zählt fällige Nichtauskünfte mit Fehler (fehlerAlt)', r.nachgefasst, 1)
  gleich('waehleAdressen: fehlerGrenze ist heute minus fehlerTage', r.fehlerGrenze, '2026-12-01')
  gleich('waehleAdressen: Bestand enthält die gelesenen Serien (20 Einträge), fortgeschrieben', r.bestand.size, 20)
  gleich('waehleAdressen: neuFolgen je Serie, ohne Einträge ohne Kennung (guid reicht, Tag nicht)', [...r.neuFolgen.entries()], [['GJUNG', ['g0', 'g1', 'g2']], ['GMITTEL', ['g4']], ['GALT', ['g5']], ['GKACHEL', ['g6']], ['GNEU', ['g7']], ['GMITTELALT', ['g8']]])
  // Region des Zugangs: ein Befund aus anderem Katalog gilt nie als frisch; ohne Zugangsregion nicht.
  const ohneRegion = (await lauf(undefined, schalter())).wert!
  gleich('waehleAdressen: ohne Katalogregion bleibt die junge US-Serie frisch', ohneRegion.adressen.includes(u.us!), false)
  gleich('waehleAdressen: mit Katalogregion „de“ kommt die US-Serie dran', r.adressen.includes(u.us!), true)
  const us = (await lauf('us', schalter())).wert!
  gleich('waehleAdressen: gleiche Region „us“ → frisch', us.adressen.includes(u.us!), false)
  // Feste Frist (--alter): die Staffelung ist aus; Grenze = heute − wiedervorlageTage.
  const fest = (await lauf('de', schalter({ alterGesetzt: true, wiedervorlageTage: 10 }))).wert!
  gleich(
    'waehleAdressen: feste Frist 10 Tage → alles mit Befund vor dem 28.11., die Nichtauskunft vor der Grenze, Neuzugänge',
    ohnePraefix(fest),
    ['GALT/alt', 'GALTALT/altAlt', 'GENTFERNT/entfernt', 'GFEHLERALT/fehlerAlt', 'GGETEILT/geteilt', 'GJUNG/jung', 'GJUNG2024/jung2024', 'GJUNGOK/jungOk', 'GKACHEL/kachel', 'GKACHEL2/kachel2', 'GMITTEL/mittel', 'GMITTEL2015/mittel2015', 'GMITTELALT/mittelAlt', 'GNEU/neu', 'GOHNEJAHR/ohneJahr', 'GUS/us', 'GWEG/weg', SLUG],
  )
  // Schalter: --nur, --limit, --neu, --offen, --nur-fehler, --nur-neu.
  gleich('waehleAdressen: --nur filtert nach Teilstring', ohnePraefix((await lauf('de', schalter({ nur: 'ALT' }))).wert!), ['GALTALT/altAlt', 'GFEHLERALT/fehlerAlt', 'GMITTELALT/mittelAlt'])
  gleich('waehleAdressen: --limit 2 schneidet nach der Sortierung ab', ohnePraefix((await lauf('de', schalter({ limit: 2 }))).wert!), ['GALTALT/altAlt', 'GENTFERNT/entfernt'])
  const neu = (await lauf('de', schalter({ neu: true }))).wert!
  gleich('waehleAdressen: --neu ignoriert den Bestand (alle 22 Adressen)', [neu.adressen.length, neu.bestand.size, neu.schonDa], [22, 0, 0])
  const offen = (await lauf('de', schalter({ nurOffene: true }))).wert!
  gleich('waehleAdressen: --offen lässt beantwortete (dub gesetzt) und die Adressen der Wiedervorlage weg', [offen.adressen.includes(u.fehlerJung!), offen.adressen.includes(`${CR}GENTFERNT/entfernt`), offen.adressen.includes(`${CR}GKACHEL/kachel`), offen.adressen.length], [false, false, false, 12])
  const nurFehler = (await lauf('de', schalter({ nurFehler: true }))).wert!
  gleich(
    'waehleAdressen: --nur-fehler → Einträge mit Fehler, ohne Bestand, mit anderem Katalog oder neuer deutscher Folge (die Neuheit schlägt nurFehler)',
    ohnePraefix(nurFehler),
    ['GENTFERNT/entfernt', 'GFEHLERALT/fehlerAlt', 'GFEHLERJUNG/fehlerJung', 'GJUNG/jung', 'GKACHEL/kachel', 'GKACHEL2/kachel2', 'GNEU/neu', 'GUS/us', 'GWEG/weg', SLUG],
  )
  const nurNeu = await lauf('de', schalter({ nurNeu: true }))
  gleich('waehleAdressen: --nur-neu → nur Serien mit neuer deutscher Folge (jüngster Fundtag zählt; Kennung aus Bestand oder Adresse)', ohnePraefix(nurNeu.wert!), ['GJUNG/jung', 'GKACHEL/kachel', 'GKACHEL2/kachel2', 'GNEU/neu', SLUG])
  gleich('waehleAdressen: --nur-neu meldet die Zahl der Neuzugänge von allen Adressen', nurNeu.zeilen.some((z) => z.includes('nur die Neuzugänge — 7 von 22 Adressen')), true)
}

// ---------- cr-neu-stuendlich: zeitbudgetBefunde ----------
const schritt = (run: string, name?: string) => ({ run, ...(name ? { name } : {}) })

function pruefeZeitbudget(): void {
  const job = (minuten: number | undefined, steps: { run?: string; name?: string }[]): Workflow =>
    ({ jobs: { sendezeiten: { ...(minuten === undefined ? {} : { 'timeout-minutes': minuten }), steps } } }) as Workflow
  const schritte = [schritt('bash tools/schritt.sh --zeit 30m npm run a'), schritt('bash tools/schritt.sh --zeit 1h npm run b')]
  gleich('zeitbudgetBefunde: 30 min + 1 h + 10 min Reserve = 100 gegen 100 → in Ordnung', zeitbudgetBefunde(job(100, schritte)), [])
  gleich(
    'zeitbudgetBefunde: dieselbe Summe gegen 99 → Befund mit Summe, Reserve und Grenze',
    zeitbudgetBefunde(job(99, schritte)),
    ['Zeitbudget sendezeiten: Zeitgrenzen 90 min + 10 min Reserve über timeout-minutes 99'],
  )
  gleich('zeitbudgetBefunde: ohne timeout-minutes → eigener Befund, kein Summenvergleich', zeitbudgetBefunde(job(undefined, schritte)), ['Zeitbudget sendezeiten: kein timeout-minutes'])
  gleich('zeitbudgetBefunde: Schritt über schritt.sh ohne --zeit mit Namen → Befund mit Namen', zeitbudgetBefunde(job(60, [schritt('bash tools/schritt.sh npm run x', 'Urteil')])), ['Zeitbudget sendezeiten: Schritt ohne --zeit (Urteil)'])
  gleich(
    'zeitbudgetBefunde: ohne Namen nennt der Befund die ersten 40 Zeichen des Befehls',
    zeitbudgetBefunde(job(60, [schritt('bash tools/schritt.sh npm run ' + 'y'.repeat(40))])),
    ['Zeitbudget sendezeiten: Schritt ohne --zeit (bash tools/schritt.sh npm run yyyyyyyyyy)'],
  )
  gleich('zeitbudgetBefunde: Schritte ohne schritt.sh und ohne run zählen nicht', zeitbudgetBefunde(job(15, [schritt('npm run c'), { name: 'Aktion' }, schritt('bash tools/schritt.sh --zeit 5m npm run d')])), [])
  gleich('zeitbudgetBefunde: führende Leerzeichen und Zeilenumbruch stören die Zeitgrenze nicht', zeitbudgetBefunde(job(15, [schritt('\n  bash tools/schritt.sh --zeit 5m npm run e\n')])), [])
  gleich('zeitbudgetBefunde: Stunden zählen mal 60 (2 h + Reserve gegen 130 → in Ordnung, gegen 129 → Befund)', [zeitbudgetBefunde(job(130, [schritt('bash tools/schritt.sh --zeit 2h npm run f')])), zeitbudgetBefunde(job(129, [schritt('bash tools/schritt.sh --zeit 2h npm run f')]))], [[], ['Zeitbudget sendezeiten: Zeitgrenzen 120 min + 10 min Reserve über timeout-minutes 129']])
  gleich('zeitbudgetBefunde: Workflow ohne Jobs → keine Befunde', [zeitbudgetBefunde({}), zeitbudgetBefunde({ jobs: {} })], [[], []])
  gleich('zeitbudgetBefunde: Job ohne Schritte hat nur die Reserve (10 gegen 10 in Ordnung, gegen 9 Befund)', [zeitbudgetBefunde({ jobs: { a: { 'timeout-minutes': 10 } } }), zeitbudgetBefunde({ jobs: { a: { 'timeout-minutes': 9 } } })], [[], ['Zeitbudget a: Zeitgrenzen 0 min + 10 min Reserve über timeout-minutes 9']])
  gleich(
    'zeitbudgetBefunde: zwei Jobs werden getrennt gerechnet, der Befund nennt den Jobnamen',
    zeitbudgetBefunde({ jobs: { eins: { 'timeout-minutes': 20, steps: [schritt('bash tools/schritt.sh --zeit 10m npm run g')] }, zwei: { 'timeout-minutes': 20, steps: [schritt('bash tools/schritt.sh --zeit 11m npm run h')] } } }),
    ['Zeitbudget zwei: Zeitgrenzen 11 min + 10 min Reserve über timeout-minutes 20'],
  )
  gleich('zeitbudgetBefunde: mehrere Befunde eines Jobs in Reihenfolge (erst Schritt, dann Budget)', zeitbudgetBefunde(job(5, [schritt('bash tools/schritt.sh --zeit 1m npm run i'), schritt('bash tools/schritt.sh npm run j', 'Ohne')])), ['Zeitbudget sendezeiten: Schritt ohne --zeit (Ohne)', 'Zeitbudget sendezeiten: Zeitgrenzen 1 min + 10 min Reserve über timeout-minutes 5'])
}

// ---------- disc-anisearch-datum: discPruefQuellenLaden ----------
function pruefeDiscQuellen(): void {
  const leer = discPruefQuellenLaden()
  gleich('discPruefQuellenLaden: ohne Dateien → leerer Index und keine Veröffentlichungstage', [leer.index, [...leer.veroeffentlicht]], [{ ausgaben: {}, artikel: {}, asin: {} }, []])
  schreibe('data/disc-ausgaben.json', { 7: [{ datum: '2026-12-20', kurz: 'Vol. 1', url: 'https://anisearch.example/article/501' }] })
  schreibe('data/anisearch-artikel.json', { 501: { fetchedAt: '2026-12-02T10:00:00Z', ean: '4000000000001' } })
  schreibe('data/proposals/anime2you.json', {
    proposals: [
      { articleUrl: 'https://a2y.example/m1/', publishedAt: '2026-10-02' },
      { articleUrl: 'https://a2y.example/m2', publishedAt: '2026-11-05' },
    ],
  })
  const voll = discPruefQuellenLaden()
  gleich('discPruefQuellenLaden: Index aus Ausgaben und Artikeln der Wurzel', voll.index, {
    ausgaben: { 7: [{ datum: '2026-12-20', kurz: 'Vol. 1', url: 'https://anisearch.example/article/501' }] },
    artikel: { 501: { fetchedAt: '2026-12-02T10:00:00Z', ean: '4000000000001' } },
    asin: {},
  })
  gleich('discPruefQuellenLaden: Veröffentlichungstage nach Adresse ohne abschließenden Schrägstrich', [...voll.veroeffentlicht], [['https://a2y.example/m1', '2026-10-02'], ['https://a2y.example/m2', '2026-11-05']])
  const zeileV = { titel: 'X – Vol. 1', alt: '2026-12-01', neu: '2026-12-08' }
  schreibe('data/proposals/anime2you.json', { proposals: [{ articleUrl: 'https://a2y.example/v1/', publishedAt: '2026-11-07', verschiebungen: [zeileV] }, { articleUrl: 'https://a2y.example/m1', publishedAt: '2026-10-02' }] })
  schreibe(join('data', 'disc-verschiebungen-hand.json'), { artikel: [{ articleUrl: 'https://a2y.example/hand', publishedAt: '2026-11-09', verschiebungen: [zeileV] }] })
  gleich('discPruefQuellenLaden: Verschiebungstage aus Vorschlägen und Handdatei, nur Artikel mit Tabelle', [...discPruefQuellenLaden().verschoben!], [['https://a2y.example/v1', '2026-11-07'], ['https://a2y.example/hand', '2026-11-09']])
  loesche('data', 'disc-verschiebungen-hand.json')
  schreibe('data/proposals/anime2you.json', { andere: [] })
  gleich('discPruefQuellenLaden: Vorschlagsdatei ohne „proposals“ → keine Tage, Index bleibt', [[...discPruefQuellenLaden().veroeffentlicht], Object.keys(discPruefQuellenLaden().index.ausgaben)], [[], ['7']])
}

// ---------- eingabe-stand: schreibeEingabeStand ----------
async function pruefeEingabeStand(): Promise<void> {
  const ziel = 'public/data/eingabe-stand.json'
  const lies = (werte: Record<string, unknown>) => (datei: string) => werte[datei]
  const lesen = () => JSON.parse(readFileSync(pfad(ziel), 'utf8')) as unknown
  const erste = await leise(() =>
    schreibeEingabeStand(ziel, lies({ [`data/adn.json`]: { scrapedAt: '2026-12-01T10:00:00Z' }, [`data/cache/anilist-katalog.json`]: { geholtAm: '2026-12-02T08:00:00Z' }, [`data/toggo.json`]: { geholtAm: 'kein Datum' }, [`data/motn.json`]: { geholtAm: '2026-12-01T00:00:00Z' } })),
  )
  gleich('schreibeEingabeStand: erste Ausgabe → Stand mit Schlüssel ohne data/ und .json; ungültige und falsche Felder fehlen', lesen(), { stand: { 'cache/anilist-katalog': '2026-12-02T08:00:00Z', adn: '2026-12-01T10:00:00Z' }, zurueck: [] })
  gleich('schreibeEingabeStand: erste Ausgabe meldet nichts', erste.zeilen, [])
  gleich('schreibeEingabeStand: Datei ist eingerückt geschrieben', readFileSync(pfad(ziel), 'utf8').startsWith('{\n  "stand": {\n    "cache/anilist-katalog"'), true)
  const gleichBleibt = await leise(() => schreibeEingabeStand(ziel, lies({ [`data/adn.json`]: { scrapedAt: '2026-12-01T10:00:00Z' }, [`data/cache/anilist-katalog.json`]: { geholtAm: '2026-12-03T08:00:00Z' } })))
  gleich('schreibeEingabeStand: gleicher und neuerer Stand → kein Rückschritt, keine Zeile', [(lesen() as { zurueck: unknown }).zurueck, gleichBleibt.zeilen], [[], []])
  const zurueck = await leise(() => schreibeEingabeStand(ziel, lies({ [`data/adn.json`]: { scrapedAt: '2026-11-30T10:00:00Z' }, [`data/cache/anilist-katalog.json`]: { geholtAm: '2026-12-03T08:00:01Z' } })))
  gleich('schreibeEingabeStand: älterer Stand → Rückschritt mit alt und neu', (lesen() as { zurueck: unknown }).zurueck, [{ eingabe: 'adn', alt: '2026-12-01T10:00:00Z', neu: '2026-11-30T10:00:00Z' }])
  gleich('schreibeEingabeStand: Rückschritt steht als WARNUNG-Zeile im Log', zurueck.zeilen, ['[pipeline] ⚠ WARNUNG Eingabestand zurück: adn 2026-12-01T10:00:00Z → 2026-11-30T10:00:00Z (Bau auf älterer Eingabe als der vorige)'])
  gleich('schreibeEingabeStand: der neue Stand ersetzt den alten', (lesen() as { stand: unknown }).stand, { 'cache/anilist-katalog': '2026-12-03T08:00:01Z', adn: '2026-11-30T10:00:00Z' })
  // Ohne Lesefunktion: der Stand kommt aus den Dateien der Wurzel.
  schreibe('data/adn.json', { scrapedAt: '2026-12-07T10:00:00Z' })
  const vorgabe = await leise(() => schreibeEingabeStand(ziel))
  gleich('schreibeEingabeStand: ohne Lesefunktion liest sie die Dateien der Wurzel', (lesen() as { stand: unknown }).stand, { adn: '2026-12-07T10:00:00Z' })
  gleich('schreibeEingabeStand: der Rückschritt des fehlenden Eintrags (cache) ist keiner', vorgabe.zeilen, [])
  loesche(ziel)
  loesche('data/adn.json')
}

// ---------- jw-handpruefung: handpruefungSchreiben ----------
function pruefeHandpruefung(): void {
  const fall = (titleId: number, rest: Partial<Handpruefung> = {}): Handpruefung => ({ titleId, titel: `Titel ${titleId}`, plattform: 'Amazon', folgerung: `Folgerung ${titleId}`, seit: '2026-12-01', ...rest })
  schreibe('data/kennungen.json', { titel: [[31, 1, 0]] })
  const vorher = new Set(readdirSync(pfad('data')))
  const dateien = (): string[] => readdirSync(pfad('data')).filter((n) => !vorher.has(n)).sort()
  const liste = (): string => readFileSync(join(pfad('daniel-zum-abarbeiten', 'listen'), readdirSync(pfad('daniel-zum-abarbeiten', 'listen'))[0]!), 'utf8')
  const bestand = (): Record<string, Handpruefung[]> => JSON.parse(readFileSync(pfad('data', dateien()[0]!), 'utf8'))
  mkdirSync(pfad('daniel-zum-abarbeiten', 'listen'), { recursive: true })
  mkdirSync(pfad('data'), { recursive: true })

  handpruefungSchreiben('kanal', [fall(1, { url: 'https://x.example/1', jwPfad: '/de/serie/a' })], true, '2026-12-08')
  gleich('handpruefungSchreiben: genau eine Bestandsdatei und eine Liste', [dateien().length, readdirSync(pfad('daniel-zum-abarbeiten', 'listen')).length], [1, 1])
  gleich('handpruefungSchreiben: Fall steht unter seiner Quelle', Object.keys(bestand()), ['kanal'])
  gleich('handpruefungSchreiben: Fall unverändert abgelegt', bestand().kanal, [fall(1, { url: 'https://x.example/1', jwPfad: '/de/serie/a' })])
  const zeilen1 = liste().split('\n')
  gleich('handpruefungSchreiben: Liste beginnt mit Überschrift, Frist und Tabellenkopf', zeilen1.slice(0, 6), [
    '# JustWatch-Folgerungen zur Handprüfung',
    '',
    'Neue JustWatch-Daten entfernen in den ersten 28 Tagen nichts von selbst. Diese Fälle hätte ein Lauf als „kein Deutsch" bzw. „nicht mehr da" gewertet. Je Zeile: Link öffnen und sagen, ob die Folgerung stimmt.',
    '',
    '| Titel | Anbieter | Folgerung | Link | JustWatch | seit |',
    '|---|---|---|---|---|---|',
  ])
  gleich('handpruefungSchreiben: Zeile mit Titellink, Anbieter (Quelle), Link und JustWatch-Adresse', zeilen1[6], '| [Titel 1](https://anime-kalender.de/#/datenbank?t=31) | Amazon (kanal) | Folgerung 1 | [öffnen](https://x.example/1) | [JustWatch](https://www.justwatch.com/de/serie/a) | 2026-12-01 |')
  gleich('handpruefungSchreiben: Liste endet mit genau einem Zeilenumbruch', [liste().endsWith('|\n'), liste().endsWith('\n\n')], [true, false])

  // Zweite Quelle ersetzt nur sich selbst; fehlende Adresse und JustWatch-Pfad werden zu „—“.
  handpruefungSchreiben('crunchyroll', [fall(2)], true, '2026-12-08')
  gleich('handpruefungSchreiben: andere Quelle bleibt, neue kommt dazu', Object.keys(bestand()), ['kanal', 'crunchyroll'])
  gleich('handpruefungSchreiben: Zeile ohne Link und JustWatch zeigt Strich', liste().split('\n')[7], '| Titel 2 | Amazon (crunchyroll) | Folgerung 2 | — | — | 2026-12-01 |')

  // Ersetzen: der ganze Stand der Quelle wird ersetzt, `seit` des gleichen Falles (Titel + Adresse) bleibt.
  handpruefungSchreiben('kanal', [fall(1, { url: 'https://x.example/1', seit: '2026-12-07' }), fall(3, { seit: '2026-12-07' })], true, '2026-12-08')
  gleich('handpruefungSchreiben: ersetzen → Fälle der Quelle genau die neuen; frühere Erstsichtung bleibt', bestand().kanal.map((f) => [f.titleId, f.seit]), [[1, '2026-12-01'], [3, '2026-12-07']])
  gleich('handpruefungSchreiben: ersetzen → Fälle der anderen Quelle bleiben', bestand().crunchyroll.map((f) => f.titleId), [2])
  gleich('handpruefungSchreiben: gleicher Titel mit anderer Adresse ist ein anderer Fall (neues seit)', (() => { handpruefungSchreiben('kanal', [fall(1, { url: 'https://x.example/andere', seit: '2026-12-08' })], true, '2026-12-08'); return bestand().kanal.map((f) => f.seit) })(), ['2026-12-08'])

  // Ergänzen (ersetzen false): alte Fälle bleiben bis 35 Tage nach der Erstsichtung (28 Tage Frist + 7).
  handpruefungSchreiben(
    'crunchyroll',
    [fall(10, { seit: '2026-12-08' })],
    true,
    '2026-12-08',
  )
  handpruefungSchreiben(
    'crunchyroll',
    [fall(11, { seit: '2026-12-08', url: 'https://x.example/11' })],
    false,
    '2026-12-08',
  )
  gleich('handpruefungSchreiben: ergänzen → junge alte Fälle bleiben, neue kommen dazu', bestand().crunchyroll.map((f) => f.titleId).sort(), [10, 11])
  const alt = (id: number, seit: string): Handpruefung => fall(id, { seit })
  handpruefungSchreiben('crunchyroll', [alt(20, '2026-11-04'), alt(21, '2026-11-03')], true, '2026-12-08')
  handpruefungSchreiben('crunchyroll', [fall(22, { seit: '2026-12-08' })], false, '2026-12-08')
  gleich('handpruefungSchreiben: ergänzen → 34 Tage alt bleibt, genau 35 Tage alt fällt weg', bestand().crunchyroll.map((f) => f.titleId).sort(), [20, 22])
  handpruefungSchreiben('crunchyroll', [fall(20, { seit: '2026-12-08', folgerung: 'neue Folgerung' })], false, '2026-12-08')
  gleich('handpruefungSchreiben: ergänzen mit demselben Fall → nicht doppelt, frühere Erstsichtung bleibt, der junge andere Fall bleibt', bestand().crunchyroll.map((f) => [f.titleId, f.seit]), [[20, '2026-11-04'], [22, '2026-12-08']])
  gleich('handpruefungSchreiben: ergänzen mit demselben Fall → die neue Folgerung gilt', bestand().crunchyroll[0]!.folgerung, 'neue Folgerung')
  const roh = readFileSync(pfad('data', dateien()[0]!), 'utf8')
  gleich('handpruefungSchreiben: Bestandsdatei eingerückt und mit Zeilenumbruch am Ende', [roh.startsWith('{\n  "kanal": [\n    {\n      "titleId": 1'), roh.endsWith('}\n')], [true, true])
  handpruefungSchreiben('crunchyroll', [], true, '2026-12-08')
  gleich('handpruefungSchreiben: ersetzen mit leerer Liste leert die Quelle', [bestand().crunchyroll, Object.keys(bestand())], [[], ['kanal', 'crunchyroll']])
  loesche('daniel-zum-abarbeiten')
  for (const n of dateien()) loesche(`data/${n}`)
}

// ---------- katalog-belege: schreibeKatalogReleaseVonHand ----------
function pruefeKatalogVonHand(): void {
  const tag = (slug: string, date: string, rest: Partial<ReleaseEvent> = {}): ReleaseEvent =>
    ({ releaseSlug: slug, date, releaseType: 'batch', platform: 'netflix', episodeCount: 12, ...rest }) as unknown as ReleaseEvent
  const release = (slug: string): Release => ({ slug, releaseType: 'batch', platform: 'netflix', schedule: { firstEpisodeDate: '2026-12-05' } }) as unknown as Release
  const eintrag = (slug: string, art: string, zitat: string): string => `- slug: ${slug}\n  art: ${art}\n  url: https://quelle.example/${slug}\n  zitat: "${zitat}"\n`
  const lauf = (events: ReleaseEvent[], releases: Release[]): number => schreibeKatalogReleaseVonHand(events, releases)

  // Ohne Datei: abgeleitet.
  const e1 = [tag('a', '2026-12-05')]
  gleich('schreibeKatalogReleaseVonHand: ohne Handdatei → ein Termin, „abgeleitet“', [lauf(e1, [release('a')]), e1[0]!.katalog], [1, 'abgeleitet'])
  // komplett belegt; teil wird übersprungen; ein Slug ohne Eintrag bleibt abgeleitet.
  schreibe(join('data', 'katalog-release-von-hand.yaml'), eintrag('a', 'komplett', 'Episoden: 12 (komplett)') + eintrag('b', 'teil', 'Episoden: 12 von 24'))
  const e2 = [tag('a', '2026-12-05'), tag('b', '2026-12-05'), tag('c', '2026-12-05')]
  gleich('schreibeKatalogReleaseVonHand: komplett → belegt, teil → übersprungen, ohne Eintrag → abgeleitet; Zahl der Termine 2', [lauf(e2, [release('a'), release('b'), release('c')]), e2.map((e) => e.katalog)], [2, ['belegt', undefined, 'abgeleitet']])
  // Beobachtung am Starttag mit letzter Folge → belegt.
  schreibe(join('data', 'katalog-release-von-hand.yaml'), `${eintrag('a', 'beobachtet', 'Alle Folgen sichtbar')}  gesehenAm: "2026-12-05"\n  bisFolge: 12\n`)
  const e3 = [tag('a', '2026-12-05')]
  gleich('schreibeKatalogReleaseVonHand: Beobachtung am Starttag mit letzter Folge → belegt', [lauf(e3, [release('a')]), e3[0]!.katalog], [1, 'belegt'])
  const e3b = [tag('a', '2026-12-04')]
  gleich('schreibeKatalogReleaseVonHand: Beobachtung nach dem Starttag → nur abgeleitet', [lauf(e3b, [release('a')]), e3b[0]!.katalog], [1, 'abgeleitet'])
  // Strukturfehler brechen ab, Meldung nennt Datei und Fehler.
  schreibe(join('data', 'katalog-release-von-hand.yaml'), eintrag('a', 'komplett', 'Episoden: 12'))
  const e4 = [tag('a', '2026-12-05')]
  let wurf = ''
  try {
    lauf(e4, [release('a')])
  } catch (e) {
    wurf = (e as Error).message
  }
  gleich('schreibeKatalogReleaseVonHand: Strukturfehler wirft mit Dateiname und Fehlertext', [wurf.split(':\n')[0]!.endsWith('/katalog-release-von-hand.yaml'), wurf.split(':\n')[1]], [true, 'Katalog-Release von Hand a: „komplett“ braucht ein Zitat mit „(komplett)“'])
  gleich('schreibeKatalogReleaseVonHand: bei Strukturfehler wird nichts geschrieben', e4[0]!.katalog, undefined)
  loesche(join('data', 'katalog-release-von-hand.yaml'))
}

// ---------- luecken-kontext + luecken-schreiben ----------
function kontextDateien(): void {
  const html = '<div id="rating-stats"><span aria-label="30 Mitglieder haben mit 5 Sternen"></span><span aria-label="12 Mitglieder haben mit 4 Sternen"></span></div><div id="ratingstats"></div>'
  mkdirSync(join(wurzel, 'data', 'anisearch-raw'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'anisearch-raw', '100.html.gz'), gzipSync(html))
  schreibe('public/data/titles.json', [{ id: 1, anisearchId: 100 }, { id: 2, anisearchId: 999 }, { id: 3 }])
  schreibe('public/data/releases.json', [
    { titleId: 1, slug: 'r1', schedule: { firstEpisodeDate: '2026-12-10' }, sources: ['u1', 'u2'] },
    { titleId: 1, slug: 'r2', schedule: {}, sources: ['ignoriert'], quellen: [{ url: 'q1', bild: 'b.png' }, { url: 'q2' }] },
    { titleId: 2, slug: 'r3', schedule: { firstEpisodeDate: '2026-12-01' }, sources: ['x'] },
  ])
  schreibe('public/data/events.json', [{ titleId: 1, date: '2026-12-08' }, { titleId: 2, date: '2026-12-03' }])
  schreibe('data/cover-klein.json', [{ id: 1, grund: 'zu klein' }])
  schreibe('data/kennungen.json', { titel: [[501, 1, 100], [502, 2, 999]] })
  schreibe('data/tmdb-banner.json', { 1: { p: '/b.jpg', w: 1280, h: 720 } })
  schreibe('data/tmdb-titles.json', { 1: { tmdbId: 7, kind: 'tv' } })
  schreibe('data/tmdb-staffel0.json', { 2: { folge: 1 } })
  schreibe('public/data/synopses/a.json', { 1: { de: 'Text', cg: 'cover' } })
  schreibe('public/data/synopses/b.json', { 2: { en: 'Text en' } })
}

function pruefeLadeKontext(): void {
  kontextDateien()
  const k = ladeKontext('2026-12-08')
  gleich('ladeKontext: Stichtag wird durchgereicht', k.heute, '2026-12-08')
  gleich('ladeKontext: Stimmen je Titel aus der aniSearch-Seite (Summe der Balken), 0 ohne Seite oder Kennung', [...k.stimmen], [[1, 42], [2, 0], [3, 0]])
  gleich('ladeKontext: Termine in Tagen ab heute (Events zuerst, dann erste Folge)', [...k.tage], [[1, [0, 2]], [2, [-5, -7]]])
  gleich('ladeKontext: Belege je Titel (Quellen der Veröffentlichung oder sources; Bild nur aus Quellen)', [...k.belege], [[1, { quellen: 4, mitBild: 1 }], [2, { quellen: 1, mitBild: 0 }]])
  gleich('ladeKontext: Handlungen aus allen Dateien des Ordners vereint', k.synopsen, { 1: { de: 'Text', cg: 'cover' }, 2: { en: 'Text en' } })
  gleich('ladeKontext: Grund für kleines Cover je Titel', [...k.hqGrund], [[1, 'zu klein']])
  gleich('ladeKontext: Banner, Zuordnung und Staffel-0 aus ihren Dateien', [k.banner, k.zuordnung, k.staffel0], [{ 1: { p: '/b.jpg', w: 1280, h: 720 } }, { 1: { tmdbId: 7, kind: 'tv' } }, { 2: { folge: 1 } }])
  gleich('ladeKontext: Kennung (ak) nach AniList-Kennung', [...k.ak], [[1, 501], [2, 502]])
  gleich('ladeKontext: Hauptbestand unverändert', k.alle, [{ id: 1, anisearchId: 100 }, { id: 2, anisearchId: 999 }, { id: 3 }])
}

async function pruefeSchreibeLueckenListen(): Promise<void> {
  const voll = { id: 1, titleDe: 'Alpha', coverImage: 'c.jpg', studios: ['S'], jpYear: 2020, episodes: 12, streams: [{ platform: 'adn', url: 'u' }], hasVoices: true, trailer: 't', fsk: 12, score: 80, genres: ['a'] }
  const leer = { id: 2, titleEn: 'Be|ta [x]' }
  const k = {
    heute: '2026-12-08',
    stimmen: new Map([[1, 2000], [2, 0]]),
    tage: new Map([[1, [3]]]),
    synopsen: { 1: { de: 'Text', cg: 'cover' } },
    belege: new Map([[1, { quellen: 2, mitBild: 1 }]]),
    hqGrund: new Map(),
    banner: { 1: { p: '/p', w: 1280, h: 720 } },
    zuordnung: {},
    staffel0: {},
    ak: new Map([[1, 501], [2, 502]]),
    alle: [voll, leer],
  } as unknown as Kontext
  const ordner = pfad('daniel-zum-abarbeiten', 'listen', 'luecken')
  schreibe('data/luecken-titel.json', { titel: { hb: { 1: 'tjc', 2: 'tj' } } })
  const r1 = await leise(() => schreibeLueckenListen('2026-12-08', k))
  const e = r1.wert!
  gleich('schreibeLueckenListen: je Feld ein Ergebnis (15 Felder), erstes ist Cover SD', [e.length, e[0]!.feld.datei], [15, 'cover-sd.md'])
  gleich('schreibeLueckenListen: Liste A leer und Liste B mit dem leeren Titel beim Feld Cover SD', [e[0]!.a.length, e[0]!.b.map((z) => [z.t.id, z.grund])], [0, [[2, 'kein Cover']]])
  gleich('schreibeLueckenListen: 15 Feldlisten plus Übersicht liegen im Ordner', readdirSync(ordner).length, 16)
  const cover = readFileSync(join(ordner, 'cover-sd.md'), 'utf8')
  gleich('schreibeLueckenListen: Feldliste nennt Stand, Zahl und die Zeile des Titels (Klammern und Strich entschärft)', [cover.includes('Stand 2026-12-08. Fehlt bei 1 von 2 Titeln des Hauptbestands.'), cover.includes('| [Be/ta x](https://anime-kalender.de/t/502/) | 502 | – | 0 | – | kein Cover | – |')], [true, true])
  const uebersicht = readFileSync(join(ordner, '00-uebersicht.md'), 'utf8')
  gleich('schreibeLueckenListen: Übersicht nennt Hauptbestand und Zeile des Feldes', [uebersicht.includes('Hauptbestand 2 Titel: Liste A 1, Liste B 1.'), uebersicht.includes('| [Cover SD](cover-sd.md) | Pflicht | 2 | 0 | 1 | 1 |')], [true, true])
  gleich('schreibeLueckenListen: Beleg-Feld gilt nur für Titel mit Termin (1 von 2) und ist dort erfüllt', [e[9]!.feld.datei, e[9]!.gilt, e[9]!.a.length + e[9]!.b.length], ['beleg-bild.md', 1, 0])
  gleich('schreibeLueckenListen: Gegenprobe gegen luecken-titel.json meldet die Abweichungen und die Zahl der Felder', r1.zeilen, [
    '[pipeline] Lückenlisten weichen ab: titel-de.md: 1 statt 2 in luecken-titel.json',
    '[pipeline] Lückenlisten weichen ab: jahr.md: 1 statt 2 in luecken-titel.json',
    '[pipeline] Lückenlisten: 15 Felder nach daniel-zum-abarbeiten/listen/luecken',
  ])
  schreibe('data/luecken-titel.json', { titel: { hb: { 2: 'tjc' } } })
  const r2 = await leise(() => schreibeLueckenListen('2026-12-08', k))
  gleich('schreibeLueckenListen: stimmige Gegenprobe → nur die Schlusszeile', r2.zeilen, ['[pipeline] Lückenlisten: 15 Felder nach daniel-zum-abarbeiten/listen/luecken'])
  // Ohne Kontext: geladen aus der Wurzel (Fixture der Ladeprüfung).
  loesche('data/luecken-titel.json')
  const r3 = await leise(() => schreibeLueckenListen('2026-12-08'))
  gleich('schreibeLueckenListen: ohne Kontext wird er geladen (3 Titel im Hauptbestand)', [r3.wert!.length, r3.wert![0]!.gilt], [15, 3])
  gleich('schreibeLueckenListen: der geladene Kontext trägt den übergebenen Stichtag', readFileSync(join(ordner, '00-uebersicht.md'), 'utf8').includes('Stand 2026-12-08. Hauptbestand 3 Titel'), true)
}

// ---------- news-verspaetung: messBeleg ----------
function pruefeMessBeleg(): void {
  gleich(
    'messBeleg: ohne Bild → Kalenderadresse des Tages, Name, Messtag; kein Bildfeld',
    JSON.stringify(messBeleg('2026-12-08', '2026-12-09')),
    '{"url":"https://www.crunchyroll.com/de/simulcastcalendar?filter=premium&date=2026-12-08","name":"Crunchyroll-Kalender","gemessenAm":"2026-12-09"}',
  )
  gleich(
    'messBeleg: mit Bild → Bildfeld am Ende',
    JSON.stringify(messBeleg('2026-11-30', '2026-12-01', 'messbild/a.png')),
    '{"url":"https://www.crunchyroll.com/de/simulcastcalendar?filter=premium&date=2026-11-30","name":"Crunchyroll-Kalender","gemessenAm":"2026-12-01","bild":"messbild/a.png"}',
  )
  gleich('messBeleg: leeres Bild zählt wie keins', 'bild' in messBeleg('2026-12-08', '2026-12-08', ''), false)
}

try {
  process.chdir(wurzel)
  await pruefeBearbeiteAdresse()
  await pruefeWaehleAdressen()
  pruefeZeitbudget()
  pruefeDiscQuellen()
  await pruefeEingabeStand()
  pruefeHandpruefung()
  pruefeKatalogVonHand()
  pruefeLadeKontext()
  await pruefeSchreibeLueckenListen()
  pruefeMessBeleg()
} finally {
  process.chdir(ausgangsOrdner)
  echteUhr()
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-lib-direkt-aa: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-aa: alle Prüfungen bestanden')
