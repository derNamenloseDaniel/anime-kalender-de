/**
 * Direkte Tests für acht Helfer aus `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib):
 * `offenMelden`, `katalogSerieIstEinWerk`, `waehleKalenderEintrag`, `leseAlleSeitenanzeige`, `kennungenSichern`, `beurteileJeBlock`, `mitAbbruchMeldung`
 * (samt `meldeAbbruch`), `sperrKern`. Kein Netz (`fetch` ist eine Attrappe), kein Lesen von `public/data`; Schreibziele liegen in einer Wegwerf-Wurzel (`AK_ROOT`).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 */
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { festeUhr } from '../tools/feste-uhr.ts'

// `AK_ROOT` muss vor dem ersten Laden von `util.ts` stehen (ROOT wird beim Laden festgelegt): alle Prüflinge kommen per dynamischem Import.
const wurzel = mkdtempSync(join(tmpdir(), 'ak-lib-cr-abbruch-'))
process.env.AK_ROOT = wurzel
delete process.env.GITHUB_OUTPUT
delete process.env.LAUF_TOKEN
delete process.env.LAUF_WORKER

const { offenMelden } = await import('./lib/cr-offen.ts')
const { katalogSerieIstEinWerk } = await import('./lib/cr-katalog-ein-werk.ts')
const { waehleKalenderEintrag } = await import('./lib/cr-kalender-auswahl.ts')
const { leseAlleSeitenanzeige } = await import('./lib/cr-dub-seitenanzeige.ts')
const { kennungenSichern, ladeKennungen } = await import('./lib/cr-dub-kennungen.ts')
const { beurteileJeBlock } = await import('./lib/crunchyroll-dub-je-block.ts')
const { mitAbbruchMeldung, meldeAbbruch } = await import('./lib/abbruch.ts')
const { sperrKern } = await import('./lib/sperr-kern.ts')
type CrSerie = import('./lib/crunchyroll-dub.ts').CrSerie
type CrStaffel = import('./lib/crunchyroll-dub.ts').CrStaffel
type CrDubData = import('./lib/crunchyroll-dub.ts').CrDubData
type CrunchyrollEntry = import('./lib/crunchyroll.ts').CrunchyrollEntry
type Title = import('../shared/types.ts').Title

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

/** Konsole auffangen: liefert die Zeilen von `console.log`/`console.warn` während `f`. */
async function auffangen<T>(f: () => Promise<T> | T): Promise<{ log: string[]; warn: string[]; ergebnis?: T; wurf?: unknown }> {
  const alt = { log: console.log, warn: console.warn }
  const log: string[] = []
  const warn: string[] = []
  console.log = (...a: unknown[]) => void log.push(a.join(' '))
  console.warn = (...a: unknown[]) => void warn.push(a.join(' '))
  try {
    return { log, warn, ergebnis: await f() }
  } catch (wurf) {
    return { log, warn, wurf }
  } finally {
    console.log = alt.log
    console.warn = alt.warn
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// offenMelden(anzahl, ausgabeDatei): eine Logzeile; mit Ausgabedatei zusätzlich eine Zeile `cr_offen=<Zahl>` ANGEHÄNGT (Datei wird nie überschrieben)
{
  const datei = join(wurzel, 'github-output.txt')
  const a = await auffangen(() => offenMelden(5, datei))
  gleich('offenMelden: Logzeile mit Zahl', a.log, ['[pipeline] Crunchyroll: 5 Serien würden gelesen (Zählung ohne Abruf)'])
  gleich('offenMelden: Ausgabezeile cr_offen=5', readFileSync(datei, 'utf8'), 'cr_offen=5\n')
  await auffangen(() => offenMelden(0, datei))
  gleich('offenMelden: zweiter Aufruf hängt an, Null wird geschrieben', readFileSync(datei, 'utf8'), 'cr_offen=5\ncr_offen=0\n')
  const b = await auffangen(() => offenMelden(12, undefined))
  gleich('offenMelden: ohne Ausgabedatei nur die Logzeile, kein Wurf', [b.log.length, b.wurf], [1, undefined])
  gleich('offenMelden: Logzeile trägt die Zahl 12', b.log[0], '[pipeline] Crunchyroll: 12 Serien würden gelesen (Zählung ohne Abruf)')
  pruefe('offenMelden: ohne Ausgabedatei entsteht keine Datei in der Wurzel', !existsSync(join(wurzel, 'undefined')))
  // Standard: die Datei aus GITHUB_OUTPUT (wird beim Aufruf gelesen)
  const standard = join(wurzel, 'standard-output.txt')
  process.env.GITHUB_OUTPUT = standard
  await auffangen(() => offenMelden(3))
  delete process.env.GITHUB_OUTPUT
  gleich('offenMelden: ohne zweites Argument gilt GITHUB_OUTPUT', readFileSync(standard, 'utf8'), 'cr_offen=3\n')
}

// ---------------------------------------------------------------------------------------------------------------------
// Bausteine für Crunchyroll-Serien und -Titel
const blk = (name: string, folgen: number, deutsch: number, extra: Partial<CrStaffel> = {}): CrStaffel =>
  ({ name, folgen, kacheln: 0, deutsch, fremd: 0, ...extra }) as CrStaffel
const serie = (seriesId: string | undefined, staffeln: CrStaffel[], extra: Partial<CrSerie> = {}): CrSerie =>
  ({ url: `https://www.crunchyroll.com/de/series/${seriesId}/x`, seriesId, staffeln, ...extra }) as CrSerie
const daten = (serien: CrSerie[]): CrDubData => ({ scrapedAt: '2026-12-01', serien })
const titel = (id: number, format: string, episodes: number | undefined, namen: { de?: string; en?: string; romaji?: string } = {}): Title =>
  ({ id, format, episodes, titleDe: namen.de, titleEn: namen.en, titleRomaji: namen.romaji }) as Title

// katalogSerieIstEinWerk: genau 1 Staffel im Katalog; ein Null-Block der Kennung hebt das Ja auf, außer ein voll deutscher Block hat die Folgenzahl des Titels
{
  const sauber = daten([serie('K', [blk('Season 1', 12, 12, { staffelId: 'a' })])])
  const einWerk = (d: CrDubData, kennung: string, staffeln: number | undefined, episodes: number | undefined) =>
    katalogSerieIstEinWerk(d, kennung, staffeln === undefined ? {} : { staffeln }, titel(1, 'TV', episodes))
  pruefe('katalogSerieIstEinWerk: 1 Staffel, kein Null-Block', einWerk(sauber, 'K', 1, 12))
  pruefe('katalogSerieIstEinWerk: 2 Staffeln zählen nicht', !einWerk(sauber, 'K', 2, 12))
  pruefe('katalogSerieIstEinWerk: 0 Staffeln zählen nicht', !einWerk(sauber, 'K', 0, 12))
  pruefe('katalogSerieIstEinWerk: Staffelzahl fehlt zählt nicht', !einWerk(sauber, 'K', undefined, 12))
  pruefe('katalogSerieIstEinWerk: Kennung ohne Eintrag in den Daten, 1 Staffel', einWerk(sauber, 'unbekannt', 1, 12))

  // Persona 5: Kennung P führt einen Block 1/0, daneben einen voll deutschen 2/2
  const persona = daten([serie('P', [blk('Day Breakers', 1, 0, { staffelId: 's1' }), blk('OVAs (German Dub)', 2, 2, { staffelId: 's2' })])])
  pruefe('katalogSerieIstEinWerk: Null-Block, Folgenzahl 1 passt nur auf den Null-Block: nein', !einWerk(persona, 'P', 1, 1))
  pruefe('katalogSerieIstEinWerk: Null-Block, voll deutscher Block mit Folgenzahl des Titels (2): ja', einWerk(persona, 'P', 1, 2))
  pruefe('katalogSerieIstEinWerk: Null-Block, keine Block-Zahl passt (3): nein', !einWerk(persona, 'P', 1, 3))
  pruefe('katalogSerieIstEinWerk: Null-Block, Titel ohne Folgenzahl: nein', !einWerk(persona, 'P', 1, undefined))
  pruefe('katalogSerieIstEinWerk: Null-Block, Titel mit Folgenzahl 0: nein', !einWerk(persona, 'P', 1, 0))
  pruefe('katalogSerieIstEinWerk: ein Null-Block einer anderen Kennung stört nicht', einWerk(persona, 'Z', 1, 12))
  const teilweise = daten([serie('T', [blk('Season 1', 2, 1, { staffelId: 's1' })]), serie('P', [blk('Block', 2, 0, { staffelId: 's1' })])])
  pruefe('katalogSerieIstEinWerk: Kennung mit nur teilweise deutschem Block (1 von 2) hat keinen Null-Block: ja', einWerk(teilweise, 'T', 1, 2))
  pruefe('katalogSerieIstEinWerk: Null-Block 2/0, kein deutscher Block mit 2 Folgen: nein', !einWerk(teilweise, 'P', 1, 2))
  const dreiZwei = daten([serie('V', [blk('A', 3, 2, { staffelId: 's1' }), blk('B', 1, 0, { staffelId: 's2' })])])
  pruefe('katalogSerieIstEinWerk: Block mit 2 deutschen von 3 Folgen passt nicht auf einen Titel mit 2 Folgen', !einWerk(dreiZwei, 'V', 1, 2))
  // Folgenzahl 0 darf nie auf einen leeren Block (0/0) passen
  const leerBlock = daten([serie('N', [blk('Leer', 0, 0, { staffelId: 'z' }), blk('Null', 1, 0, { staffelId: 'y' })])])
  pruefe('katalogSerieIstEinWerk: Titel mit Folgenzahl 0 passt nicht auf einen leeren Block 0/0', !einWerk(leerBlock, 'N', 1, 0))
  pruefe('katalogSerieIstEinWerk: Folgenzahl des Titels stimmt (2), aber Block nur zu 1 von 2 deutsch: nein', !einWerk(daten([serie('U', [blk('A', 2, 1, { staffelId: 's1' }), blk('B', 1, 0, { staffelId: 's2' })])]), 'U', 1, 2))
  const josee = daten([serie('J', [blk('Josee (German Dub)', 1, 1, { staffelId: 'j1' }), blk('Josee', 1, 0, { staffelId: 'j2' })])])
  pruefe('katalogSerieIstEinWerk: Josee, 1 von 1 deutsch trotz Null-Block daneben', einWerk(josee, 'J', 1, 1))
  // Fremder Eintrag einer anderen Kennung mit passendem Block hilft nicht
  const fremd = daten([serie('P', [blk('Day Breakers', 1, 0, { staffelId: 's1' })]), serie('Q', [blk('OVAs', 2, 2, { staffelId: 's9' })])])
  pruefe('katalogSerieIstEinWerk: voll deutscher Block einer ANDEREN Kennung zählt nicht', !einWerk(fremd, 'P', 1, 2))
  // Widerspruch: zwei Einträge derselben Kennung, derselbe Block s1 (ohne Prüfdatum) einmal 1/1, einmal 1/0
  const widerspruch = daten([serie('W', [blk('Block', 1, 1, { staffelId: 's1' })]), serie('W', [blk('Block', 1, 0, { staffelId: 's1' })])])
  pruefe('katalogSerieIstEinWerk: derselbe Block bei gleichem Prüfdatum einmal 1/1, einmal 1/0: nein', !einWerk(widerspruch, 'W', 1, 1))
  // Jüngerer Eintrag mit deutscher Folge hebt das ältere Null auf (Persona 5, 16.11.2026)
  const juenger = daten([
    serie('W', [blk('Block', 1, 0, { staffelId: 's1' })], { geprueftAm: '2026-10-26' }),
    serie('W', [blk('Block', 1, 1, { staffelId: 's1' })], { geprueftAm: '2026-11-16' }),
  ])
  pruefe('katalogSerieIstEinWerk: jüngerer Eintrag 1/1 gegen älteres 1/0: ja', einWerk(juenger, 'W', 1, 1))
  const aelter = daten([
    serie('W', [blk('Block', 1, 1, { staffelId: 's1' })], { geprueftAm: '2026-10-26' }),
    serie('W', [blk('Block', 1, 0, { staffelId: 's1' })], { geprueftAm: '2026-11-16' }),
  ])
  pruefe('katalogSerieIstEinWerk: jüngerer Eintrag 1/0 gegen älteres 1/1: nein', !einWerk(aelter, 'W', 1, 1))
  // Die Zwischenspeicher je Daten-Objekt ändern das Ergebnis bei Wiederholung nicht
  pruefe('katalogSerieIstEinWerk: zweiter Aufruf gleiches Objekt gleiches Ergebnis', einWerk(persona, 'P', 1, 2) && !einWerk(persona, 'P', 1, 1))
}

// ---------------------------------------------------------------------------------------------------------------------
// waehleKalenderEintrag: jüngster Termin, dann mehr Beobachtungen, bei Gleichstand der zuletzt gelesene
{
  const eintrag = (name: string, dates?: string[], beobachtungen?: number): CrunchyrollEntry =>
    ({ rawTitle: name, dates, observations: beobachtungen === undefined ? undefined : new Array(beobachtungen).fill({}) }) as unknown as CrunchyrollEntry
  const name = (e: CrunchyrollEntry) => e.rawTitle
  gleich('waehleKalenderEintrag: ein Eintrag', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01'])])), 'a')
  gleich('waehleKalenderEintrag: späterer Termin gewinnt (zweiter)', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01']), eintrag('b', ['2026-11-08'])])), 'b')
  gleich('waehleKalenderEintrag: späterer Termin gewinnt (erster)', name(waehleKalenderEintrag([eintrag('a', ['2026-11-08']), eintrag('b', ['2026-11-01'])])), 'a')
  gleich('waehleKalenderEintrag: Termin schlägt Beobachtungen (späterer mit weniger)', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01'], 5), eintrag('b', ['2026-11-08'], 1)])), 'b')
  gleich('waehleKalenderEintrag: früherer Termin verliert trotz mehr Beobachtungen', name(waehleKalenderEintrag([eintrag('a', ['2026-11-08'], 1), eintrag('b', ['2026-11-01'], 9)])), 'a')
  gleich('waehleKalenderEintrag: gleicher Termin, mehr Beobachtungen gewinnen (zweiter)', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01'], 1), eintrag('b', ['2026-11-01'], 3)])), 'b')
  gleich('waehleKalenderEintrag: gleicher Termin, mehr Beobachtungen gewinnen (erster)', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01'], 3), eintrag('b', ['2026-11-01'], 1)])), 'a')
  gleich('waehleKalenderEintrag: gleicher Termin, erster mit 2 Beobachtungen, zweiter ohne Liste: der erste', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01'], 2), eintrag('b', ['2026-11-01'])])), 'a')
  gleich('waehleKalenderEintrag: gleicher Termin, erster ohne Liste, zweiter mit 2 Beobachtungen: der zweite', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01']), eintrag('b', ['2026-11-01'], 2)])), 'b')
  gleich('waehleKalenderEintrag: voller Gleichstand: der zuletzt gelesene', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01'], 2), eintrag('b', ['2026-11-01'], 2)])), 'b')
  gleich('waehleKalenderEintrag: Gleichstand ohne Beobachtungsliste: der zuletzt gelesene', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01']), eintrag('b', ['2026-11-01'])])), 'b')
  gleich('waehleKalenderEintrag: jüngster Termin je Eintrag ist das Maximum, nicht der erste', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01', '2026-12-01']), eintrag('b', ['2026-11-20'])])), 'a')
  gleich('waehleKalenderEintrag: Maximum auch bei absteigend sortierter Liste', name(waehleKalenderEintrag([eintrag('a', ['2026-12-01', '2026-11-01']), eintrag('b', ['2026-11-20'])])), 'a')
  gleich('waehleKalenderEintrag: Eintrag ohne Termine verliert gegen einen mit Termin', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01']), eintrag('b', undefined)])), 'a')
  gleich('waehleKalenderEintrag: Eintrag ohne Termine gewinnt nicht als erster', name(waehleKalenderEintrag([eintrag('a', undefined), eintrag('b', ['2026-11-01'])])), 'b')
  gleich('waehleKalenderEintrag: drei Einträge, der mittlere ist der jüngste', name(waehleKalenderEintrag([eintrag('a', ['2026-11-01']), eintrag('b', ['2026-12-01']), eintrag('c', ['2026-11-15'])])), 'b')
  gleich('waehleKalenderEintrag: leere Terminlisten und gleiche Beobachtungen: der letzte', name(waehleKalenderEintrag([eintrag('a', [], 1), eintrag('b', [], 1)])), 'b')
}

// ---------------------------------------------------------------------------------------------------------------------
// leseAlleSeitenanzeige: Schleife über Adressen; Fehlschlag wird nie gespeichert; alle 10 Adressen gesichert; Rückgabe = Seiten ohne deutsche Tonspur
{
  // Diese Prüfung vergleicht die Länge der Pausen: ohne die Kürzung von check:logic (tools/lauf-tempo.mjs).
  delete process.env.AK_PAUSE_HOECHSTENS_MS
  const warteAlt = globalThis.setTimeout
  // `sleep(1500)` je Adresse würde die Prüfung unnötig ausbremsen: Zeitgeber sofort auslösen (nur in diesem Block).
  const wartezeiten: number[] = []
  globalThis.setTimeout = ((fn: () => void, ms?: number) => {
    wartezeiten.push(ms ?? 0)
    return warteAlt(fn, 0)
  }) as unknown as typeof setTimeout
  try {
    const praefix = 'https://www.crunchyroll.com/de/'
    const lauf = async (adressen: string[], wirft: Set<string>, ohneDeutsch: Set<string>) => {
      const bestand = new Map<string, CrSerie>()
      const melden: string[] = []
      const melde: string[] = []
      let gesichert = 0
      const seite = {} as never
      const a = await auffangen(() =>
        leseAlleSeitenanzeige(seite, adressen, {
          bestand,
          lese: async (_p, url) => {
            if (wirft.has(url)) throw new Error(`Zeitüberschreitung ${'x'.repeat(200)}`)
            return { url, deutschImAngebot: !ohneDeutsch.has(url) } as CrSerie
          },
          melden: (i, kurz, s) => void melden.push(`${i}|${kurz}|${s.deutschImAngebot}`),
          melde: (jetzt, text) => void melde.push(`${jetzt}|${text}`),
          sichern: () => void gesichert++,
        }),
      )
      return { bestand, melden, melde, gesichert, a }
    }
    const u = [`${praefix}series/A/a`, `${praefix}series/B/b`, `${praefix}series/C/c`]
    const r = await lauf(u, new Set([u[1]!]), new Set([u[2]!]))
    gleich('leseAlleSeitenanzeige: nach jeder Adresse 1500 ms Pause (auch nach dem Fehlschlag)', wartezeiten, [1500, 1500, 1500])
    gleich('leseAlleSeitenanzeige: Rückgabe zählt nur Seiten ohne deutsche Tonspur (Fehlschlag zählt nicht)', r.a.ergebnis, 1)
    gleich('leseAlleSeitenanzeige: Fehlschlag wird nicht gespeichert, die anderen schon', [...r.bestand.keys()], [u[0], u[2]])
    gleich('leseAlleSeitenanzeige: melden nur für gelesene Seiten, Adresse ohne Sprachpräfix', r.melden, ['0|series/A/a|true', '2|series/C/c|false'])
    gleich('leseAlleSeitenanzeige: melde für jede Adresse (auch Fehlschlag), mit i+1 und Kurzadresse', r.melde, ['1|series/A/a', '2|series/B/b', '3|series/C/c'])
    gleich('leseAlleSeitenanzeige: weniger als 10 Adressen: keine Sicherung', r.gesichert, 0)
    pruefe('leseAlleSeitenanzeige: Warnung nennt Adresse und kürzt die Meldung auf 100 Zeichen', r.a.warn.length === 1 && r.a.warn[0]!.includes(u[1]!) && r.a.warn[0]!.endsWith('x'.repeat(100 - 'Zeitüberschreitung '.length)) && !r.a.warn[0]!.endsWith('x'.repeat(100 - 'Zeitüberschreitung '.length + 1)), r.a.warn)

    const zehn = Array.from({ length: 10 }, (_, i) => `${praefix}series/S${i}/s`)
    const r10 = await lauf(zehn, new Set(), new Set())
    gleich('leseAlleSeitenanzeige: genau 10 Adressen: eine Sicherung (nach der zehnten)', [r10.gesichert, r10.a.ergebnis, r10.bestand.size], [1, 0, 10])
    const neun = zehn.slice(0, 9)
    gleich('leseAlleSeitenanzeige: 9 Adressen: keine Sicherung', (await lauf(neun, new Set(), new Set())).gesichert, 0)
    const elf = [...zehn, `${praefix}series/S10/s`]
    gleich('leseAlleSeitenanzeige: 11 Adressen: weiterhin eine Sicherung', (await lauf(elf, new Set(), new Set())).gesichert, 1)
    const zwanzig = Array.from({ length: 20 }, (_, i) => `${praefix}series/T${i}/t`)
    gleich('leseAlleSeitenanzeige: 20 Adressen: zwei Sicherungen', (await lauf(zwanzig, new Set(), new Set())).gesichert, 2)
    const fehlt10 = await lauf(zehn, new Set([zehn[9]!]), new Set())
    gleich('leseAlleSeitenanzeige: Sicherung auch, wenn die zehnte Adresse scheitert', fehlt10.gesichert, 1)
    const andere = await lauf(['http://crunchyroll.com/de/series/X/x', 'https://www.crunchyroll.com/en/series/Y/y'], new Set(), new Set())
    gleich('leseAlleSeitenanzeige: http ohne www wird gekürzt, englischer Pfad bleibt ganz', andere.melden, ['0|series/X/x|true', '1|https://www.crunchyroll.com/en/series/Y/y|true'])
    const leer = await lauf([], new Set(), new Set())
    gleich('leseAlleSeitenanzeige: keine Adressen: 0, nichts gemeldet', [leer.a.ergebnis, leer.melde.length, leer.gesichert], [0, 0, 0])
  } finally {
    globalThis.setTimeout = warteAlt
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// kennungenSichern: schreibt `data/crunchyroll-series-ids.json` unter `AK_ROOT`, eingerückt, mit frischem Stand; ersetzt die Datei vollständig
{
  const pfad = join(wurzel, 'data', 'crunchyroll-series-ids.json')
  const uhrZurueck = festeUhr('2026-12-06T12:00:00Z')
  kennungenSichern({ aufgeloestAm: 'alt', adressen: { 'https://x/a': { seriesId: 'S1', geprueftAm: '2026-12-01' } } })
  uhrZurueck()
  const text = readFileSync(pfad, 'utf8')
  const json = JSON.parse(text) as { aufgeloestAm: string; adressen: Record<string, unknown> }
  gleich('kennungenSichern: Stand ist die Jetztzeit, nicht der übergebene', json.aufgeloestAm, '2026-12-06T12:00:00.000Z')
  gleich('kennungenSichern: Adressen unverändert', json.adressen, { 'https://x/a': { seriesId: 'S1', geprueftAm: '2026-12-01' } })
  gleich('kennungenSichern: nur die zwei Felder', Object.keys(json), ['aufgeloestAm', 'adressen'])
  pruefe('kennungenSichern: eingerückt geschrieben (zwei Leerzeichen)', text.includes('\n  "adressen": {'), text)
  kennungenSichern({ aufgeloestAm: 'alt', adressen: { 'https://x/b': { geprueftAm: '2026-12-02', fehler: '404', art: 'fehlt' } } })
  const zweit = JSON.parse(readFileSync(pfad, 'utf8')) as { adressen: Record<string, unknown> }
  gleich('kennungenSichern: zweiter Aufruf ersetzt, ergänzt nicht', Object.keys(zweit.adressen), ['https://x/b'])
  gleich('kennungenSichern: Lesen zurück liefert die Adressen (Rundlauf)', ladeKennungen().adressen, { 'https://x/b': { geprueftAm: '2026-12-02', fehler: '404', art: 'fehlt' } })
}

// ---------------------------------------------------------------------------------------------------------------------
// beurteileJeBlock
{
  const ID = (urteile: { titleId: number }[]) => urteile.map((u) => u.titleId)

  gleich('beurteileJeBlock: Serie ohne Blöcke', beurteileJeBlock(serie('K', []), [titel(1, 'TV', 12)]), [])
  gleich('beurteileJeBlock: Blöcke fehlen ganz', beurteileJeBlock({ url: 'u' } as CrSerie, [titel(1, 'TV', 12)]), [])

  // --- einzige Serie
  gleich(
    'beurteileJeBlock: einzige TV-Serie, Block „Season 1" deutsch: Ja ohne Namensvergleich',
    beurteileJeBlock(serie('K', [blk('Season 1', 12, 12)]), [titel(1, 'TV', 12, { en: 'Ganz Anders' })]),
    [{ titleId: 1, dub: true, grund: 'einzige Serie an dieser Adresse; Block „Season 1" führt deutsche Folgen' }],
  )
  gleich(
    'beurteileJeBlock: einzige ONA-Serie zählt wie TV',
    ID(beurteileJeBlock(serie('K', [blk('Block', 3, 1)]), [titel(2, 'ONA', 3)])),
    [2],
  )
  gleich(
    'beurteileJeBlock: einzige Serie, grund nennt den ersten Block mit deutscher Folge',
    beurteileJeBlock(serie('K', [blk('Season 1', 12, 0), blk('Season 2', 12, 5)]), [titel(1, 'TV', 24)]),
    [{ titleId: 1, dub: true, grund: 'einzige Serie an dieser Adresse; Block „Season 2" führt deutsche Folgen' }],
  )
  gleich(
    'beurteileJeBlock: einzige Serie, deutsche Folgen nur über deutscheFolgen-Liste',
    ID(beurteileJeBlock(serie('K', [blk('Block', 5, 0, { deutscheFolgen: [{ nummer: 1 }] as never })]), [titel(1, 'TV', 5)])),
    [1],
  )
  gleich('beurteileJeBlock: einzige Serie, kein Block mit deutscher Folge, Name passt nicht: nichts', beurteileJeBlock(serie('K', [blk('Season 1', 12, 0)], { katalog: 'de' }), [titel(1, 'TV', 12, { en: 'Ganz Anders' })]), [])
  gleich(
    'beurteileJeBlock: einzige Serie, deutsche Folgen hinter unserem Ende (Nummer 30 > 12): kein Ja',
    beurteileJeBlock(serie('K', [blk('Block', 5, 1, { deutscheFolgen: [{ laufend: 30 }] as never })]), [titel(1, 'TV', 12, { en: 'Ganz Anders' })]),
    [],
  )
  gleich(
    'beurteileJeBlock: einzige Serie, deutsche Folgen innerhalb unseres Endes (laufend 3 <= 12): Ja',
    ID(beurteileJeBlock(serie('K', [blk('Block', 5, 1, { deutscheFolgen: [{ laufend: 3 }] as never })]), [titel(1, 'TV', 12)])),
    [1],
  )
  gleich('beurteileJeBlock: ein einzelner Film ist keine einzige Serie', beurteileJeBlock(serie('K', [blk('Season 1', 12, 12)]), [titel(1, 'MOVIE', 1, { en: 'Ganz Anders' })]), [])
  gleich('beurteileJeBlock: ein einzelnes Special ist keine einzige Serie', beurteileJeBlock(serie('K', [blk('Season 1', 12, 12)]), [titel(1, 'SPECIAL', 1, { en: 'Ganz Anders' })]), [])

  // --- Sonderblock (OVAs/Specials)
  const ova = [titel(5, 'OVA', 1, { en: 'Foo OVA' }), titel(6, 'SPECIAL', 1, { en: 'Foo Special' })]
  gleich(
    'beurteileJeBlock: zwei Sonderfolgen (1+1) ergeben den OVA-Block (2 Folgen, 2 deutsch)',
    beurteileJeBlock(serie('K', [blk('OVAs', 2, 2)]), ova),
    [
      { titleId: 5, dub: true, grund: 'Block „OVAs" mit 2 Folgen, 2 deutsch; unsere Sonderfolgen ergeben zusammen genau diese Zahl' },
      { titleId: 6, dub: true, grund: 'Block „OVAs" mit 2 Folgen, 2 deutsch; unsere Sonderfolgen ergeben zusammen genau diese Zahl' },
    ],
  )
  gleich('beurteileJeBlock: Block „Specials" zählt ebenso', ID(beurteileJeBlock(serie('K', [blk('Specials', 2, 1)]), ova)), [5, 6])
  gleich('beurteileJeBlock: Block „OVA" (Einzahl) zählt ebenso', ID(beurteileJeBlock(serie('K', [blk(' OVA ', 2, 2)]), ova)), [5, 6])
  gleich('beurteileJeBlock: Summe 2 gegen Block mit 3 Folgen: nichts', beurteileJeBlock(serie('K', [blk('OVAs', 3, 3)]), ova), [])
  gleich('beurteileJeBlock: Summe 2 gegen Block mit 1 Folge: nichts', beurteileJeBlock(serie('K', [blk('OVAs', 1, 1)]), ova), [])
  gleich('beurteileJeBlock: OVA-Block ohne deutsche Folge: nichts', beurteileJeBlock(serie('K', [blk('OVAs', 2, 0)]), ova), [])
  gleich('beurteileJeBlock: Blockname „OVAs Extra" ist kein Sonderblock', beurteileJeBlock(serie('K', [blk('OVAs Extra', 2, 2)]), ova), [])
  gleich('beurteileJeBlock: Sonderfolgen ohne Folgenzahl, Block mit 2 Folgen (Summe 0 gegen 2): nichts', beurteileJeBlock(serie('K', [blk('OVAs', 2, 1)]), [titel(5, 'OVA', undefined), titel(6, 'OVA', undefined)]), [])
  gleich('beurteileJeBlock: OVA-Block: deutsche Folgen zählen über die Liste (Feld deutsch 0, Liste mit 2)', ID(beurteileJeBlock(serie('K', [blk('OVAs', 2, 0, { deutscheFolgen: [{ nummer: 1 }, { nummer: 2 }] as never })]), ova)), [5, 6])
  gleich('beurteileJeBlock: OVA-Block: leere Liste geht dem Feld deutsch vor (gilt als 0)', beurteileJeBlock(serie('K', [blk('OVAs', 2, 2, { deutscheFolgen: [] })]), ova), [])
  gleich('beurteileJeBlock: Sonderfolgen ohne Folgenzahl (Summe 0): nichts', beurteileJeBlock(serie('K', [blk('OVAs', 0, 1)]), [titel(5, 'OVA', undefined), titel(6, 'OVA', undefined)]), [])
  const mitSerie = beurteileJeBlock(serie('K', [blk('OVAs', 2, 2)]), [...ova, titel(7, 'TV', 12, { en: 'Foo Serie' })])
  gleich('beurteileJeBlock: TV-Titel erbt den OVA-Block nie, nur die zwei Sonderfolgen', ID(mitSerie), [5, 6])
  gleich(
    'beurteileJeBlock: nur Sonderfolgen zählen in der Summe (TV mit 12 Folgen daneben ändert sie nicht)',
    ID(beurteileJeBlock(serie('K', [blk('OVAs', 1, 1)]), [titel(5, 'OVA', 1, { en: 'Foo OVA' }), titel(7, 'TV', 12, { en: 'Foo Serie' })])),
    [5],
  )
  // wer über den Sonderblock beurteilt ist, wird nicht noch einmal über den Namen gewertet (hier hieße der Block „Season 1" ebenso: Nein-Urteil wäre möglich)
  gleich(
    'beurteileJeBlock: Sonderfolge, die zugleich einen Namensblock träfe, wird nur einmal gewertet',
    beurteileJeBlock(serie('K', [blk('OVAs', 1, 1), blk('Season 1', 1, 0)], { katalog: 'de' }), [titel(5, 'OVA', 1, { en: 'Season 1' }), titel(8, 'TV', 1, { en: 'Anderes Werk' })]),
    [{ titleId: 5, dub: true, grund: 'Block „OVAs" mit 1 Folgen, 1 deutsch; unsere Sonderfolgen ergeben zusammen genau diese Zahl' }],
  )

  // --- Filme
  const zwei = (extra: Partial<CrSerie>) => serie('K', [blk('Rascal Film', 1, 0), blk('Season 1', 12, 12)], extra)
  const film = titel(7, 'MOVIE', 1, { en: 'Rascal Film' })
  gleich(
    'beurteileJeBlock: Film mit eigenem gleichnamigem Block ohne deutsche Folge, deutscher Katalog: Nein',
    beurteileJeBlock(zwei({ katalog: 'de' }), [film]),
    [{ titleId: 7, dub: false, grund: 'eigener Block „Rascal Film" im deutschen Katalog, 1 Folgen, keine davon deutsch' }],
  )
  gleich('beurteileJeBlock: Film, US-Katalog: nie ein Nein', beurteileJeBlock(zwei({ katalog: 'us' }), [film]), [])
  gleich('beurteileJeBlock: Film, Katalog unbekannt: nie ein Nein', beurteileJeBlock(zwei({}), [film]), [])
  gleich(
    'beurteileJeBlock: Film mit gleichnamigem Block MIT deutscher Folge: Ja über den Namen',
    beurteileJeBlock(serie('K', [blk('Rascal Film', 1, 1), blk('Season 1', 12, 12)], { katalog: 'de' }), [film]),
    [{ titleId: 7, dub: true, grund: 'Block „Rascal Film“: 1 deutsche Folgen, ueber den Namen zugeordnet' }],
  )
  gleich('beurteileJeBlock: Film, zwei gleichnamige Blöcke: mehrdeutig, nichts', beurteileJeBlock(serie('K', [blk('Rascal Film', 1, 0), blk('RASCAL FILM', 1, 0)], { katalog: 'de' }), [film]), [])
  gleich('beurteileJeBlock: Film ohne gleichnamigen Block: nichts', beurteileJeBlock(serie('K', [blk('Season 1', 12, 12)], { katalog: 'de' }), [film]), [])
  gleich(
    'beurteileJeBlock: Film, Name von 4 Zeichen (Grenze) wird gesucht',
    beurteileJeBlock(serie('K', [blk('Abcd', 1, 0), blk('Season 1', 12, 12)], { katalog: 'de' }), [titel(7, 'MOVIE', 1, { en: 'Abcd' })]).map((u) => u.grund),
    ['eigener Block „Abcd" im deutschen Katalog, 1 Folgen, keine davon deutsch'],
  )
  gleich(
    'beurteileJeBlock: Film, Name von 3 Zeichen wird nicht gesucht',
    beurteileJeBlock(serie('K', [blk('Abc', 1, 0), blk('Season 1', 12, 12)], { katalog: 'de' }), [titel(7, 'MOVIE', 1, { en: 'Abc' })]),
    [],
  )
  gleich(
    'beurteileJeBlock: Film wird über romaji, englischen oder deutschen Namen gefunden',
    [
      beurteileJeBlock(zwei({ katalog: 'de' }), [titel(7, 'MOVIE', 1, { romaji: 'Rascal Film' })]).map((u) => u.grund),
      beurteileJeBlock(zwei({ katalog: 'de' }), [titel(8, 'MOVIE', 1, { de: 'Rascal Film' })]).map((u) => u.grund),
    ],
    [['eigener Block „Rascal Film" im deutschen Katalog, 1 Folgen, keine davon deutsch'], ['eigener Block „Rascal Film" im deutschen Katalog, 1 Folgen, keine davon deutsch']],
  )
  gleich(
    'beurteileJeBlock: Film mit Zusatz „(German Dub)" im Blocknamen und Satzzeichen wird geglättet',
    ID(beurteileJeBlock(serie('K', [blk('RASCAL-FILM (German Dub)', 1, 1), blk('Season 1', 12, 12)], { katalog: 'de' }), [titel(7, 'MOVIE', 1, { en: 'Rascal Film' })])),
    [7],
  )
  gleich(
    'beurteileJeBlock: Film, Block mit deutscher Folge nur in der Liste (Feld deutsch 0): Ja über den Namen, kein Nein',
    beurteileJeBlock(serie('K', [blk('Rascal Film', 1, 0, { deutscheFolgen: [{ nummer: 1 }] as never }), blk('Season 1', 12, 12)], { katalog: 'de' }), [film]),
    [{ titleId: 7, dub: true, grund: 'Block „Rascal Film“: 1 deutsche Folgen, ueber den Namen zugeordnet' }],
  )

  // --- Namensvergleich für Serien (mindestens zwei Titel, sonst greift die einzige Serie)
  const alpha = titel(1, 'TV', 12, { en: 'Alpha Show' })
  const beta = titel(2, 'TV', 12, { en: 'Beta Show' })
  const zweiSerien = serie('K', [blk('Alpha Show (German Dub)', 12, 12), blk('Beta Show', 12, 0)], { katalog: 'de' })
  gleich(
    'beurteileJeBlock: zwei Serien: Alpha deutsch (Zusatz fällt weg), Beta im deutschen Katalog ohne deutsche Folge',
    beurteileJeBlock(zweiSerien, [alpha, beta]),
    [
      { titleId: 1, dub: true, grund: 'Block „Alpha Show (German Dub)“: 12 deutsche Folgen, ueber den Namen zugeordnet' },
      { titleId: 2, dub: false, grund: 'Block „Beta Show“ im deutschen Katalog: 12 Folgen wie unser Eintrag, keine davon deutsch' },
    ],
  )
  const ohneKatalog = serie('K', [blk('Alpha Show', 12, 12), blk('Beta Show', 12, 0)], { katalog: 'us' })
  gleich('beurteileJeBlock: US-Katalog: Ja bleibt, Nein entfällt', ID(beurteileJeBlock(ohneKatalog, [alpha, beta])), [1])
  gleich('beurteileJeBlock: Katalog unbekannt: Ja bleibt, Nein entfällt', ID(beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12), blk('Beta Show', 12, 0)]), [alpha, beta])), [1])
  const verschieden = (n: number | undefined) => beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12), blk('Beta Show', 13, 0)], { katalog: 'de' }), [alpha, titel(2, 'TV', n, { en: 'Beta Show' })])
  gleich('beurteileJeBlock: Nein nur bei gleicher Folgenzahl (12 gegen 13: kein Nein)', ID(verschieden(12)), [1])
  gleich('beurteileJeBlock: Nein verlangt eine Folgenzahl des Titels', ID(verschieden(undefined)), [1])
  gleich(
    'beurteileJeBlock: Nein bei 13 gegen 13',
    beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12), blk('Beta Show', 13, 0)], { katalog: 'de' }), [alpha, titel(2, 'TV', 13, { en: 'Beta Show' })]).map((u) => `${u.titleId}:${u.dub}`),
    ['1:true', '2:false'],
  )
  gleich('beurteileJeBlock: Block ohne Folgenzahl (0): kein Nein', ID(beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12), blk('Beta Show', 0, 0)], { katalog: 'de' }), [alpha, beta])), [1])
  gleich('beurteileJeBlock: Titel ist Präfix des Blocknamens („Alpha" gegen Block „Alpha Show"): nichts', beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12)], { katalog: 'de' }), [titel(1, 'TV', 12, { en: 'Alpha' }), titel(3, 'TV', 12, { en: 'Alpha Zeta' })]), [])
  gleich('beurteileJeBlock: Block ist Präfix des Titels („Alpha Show Extra" gegen Block „Alpha Show"): nichts', beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12)], { katalog: 'de' }), [titel(1, 'TV', 12, { en: 'Alpha Show Extra' }), titel(3, 'TV', 12, { en: 'Alpha Zeta' })]), [])
  gleich('beurteileJeBlock: Block ist Präfix des Titels, nicht gleich: nichts', beurteileJeBlock(serie('K', [blk('Alpha', 12, 12)], { katalog: 'de' }), [titel(1, 'TV', 12, { en: 'Alpha Show' }), titel(3, 'TV', 12, { en: 'Alpha Zeta' })]), [])
  gleich('beurteileJeBlock: zwei gleichnamige Blöcke: mehrdeutig, nichts', beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12), blk('alpha show (German Dub)', 12, 12)], { katalog: 'de' }), [alpha, beta]), [])
  gleich(
    'beurteileJeBlock: Name von genau 4 Zeichen zählt (Titel und Block „Abc1")',
    ID(beurteileJeBlock(serie('K', [blk('Abc1', 12, 12)], { katalog: 'de' }), [titel(1, 'TV', 12, { en: 'Abc1' }), beta])),
    [1],
  )
  gleich(
    'beurteileJeBlock: Name von 3 Zeichen zählt nicht (Titel und Block „Abc")',
    beurteileJeBlock(serie('K', [blk('Abc', 12, 12)], { katalog: 'de' }), [titel(1, 'TV', 12, { en: 'Abc' }), beta]),
    [],
  )
  gleich('beurteileJeBlock: Titel ohne jeden Namen: nichts', beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 12)], { katalog: 'de' }), [titel(1, 'TV', 12), titel(3, 'TV', 12)]), [])
  gleich(
    'beurteileJeBlock: Name aus romaji und deutschem Titel wird gefunden, Satzzeichen und Groß/Klein egal',
    ID(beurteileJeBlock(serie('K', [blk('PSYCHO-PASS 3: First Inspector (German Dub)', 8, 8)], { katalog: 'de' }), [titel(1, 'TV', 8, { romaji: 'Psycho pass 3 first inspector' }), beta])),
    [1],
  )
  gleich(
    'beurteileJeBlock: Name nur aus dem deutschen Titel wird gefunden',
    ID(beurteileJeBlock(serie('K', [blk('Die Schöne Show', 8, 8)], { katalog: 'de' }), [titel(1, 'TV', 8, { de: 'Die Schöne Show' }), beta])),
    [1],
  )
  gleich(
    'beurteileJeBlock: „(Dt. Opening)" und „(Deutscher Dub)" fallen im Blocknamen weg',
    [
      ID(beurteileJeBlock(serie('K', [blk('Alpha Show (Dt. Opening)', 12, 12)], { katalog: 'de' }), [alpha, beta])),
      ID(beurteileJeBlock(serie('K', [blk('Alpha Show (Deutscher Dub)', 12, 12)], { katalog: 'de' }), [alpha, beta])),
    ],
    [[1], [1]],
  )
  gleich(
    'beurteileJeBlock: deutsche Folgen hinter unserem Ende (Captain Tsubasa, laufend 60 > 52): kein Ja',
    beurteileJeBlock(serie('K', [blk('Captain Tsubasa', 52, 1, { deutscheFolgen: [{ laufend: 60 }] as never })], { katalog: 'de' }), [titel(1, 'TV', 52, { en: 'Captain Tsubasa' }), beta]),
    [],
  )
  gleich(
    'beurteileJeBlock: deutsche Folge ohne laufende Nummer: Ja bleibt',
    ID(beurteileJeBlock(serie('K', [blk('Captain Tsubasa', 52, 1, { deutscheFolgen: [{ nummer: 1 }] as never })], { katalog: 'de' }), [titel(1, 'TV', 52, { en: 'Captain Tsubasa' }), beta])),
    [1],
  )
  gleich(
    'beurteileJeBlock: leere deutscheFolgen-Liste geht dem Feld deutsch vor: gilt als 0, Nein im deutschen Katalog',
    beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 5, { deutscheFolgen: [] })], { katalog: 'de' }), [alpha, beta]).map((u) => `${u.titleId}:${u.dub}`),
    ['1:false'],
  )
  gleich(
    'beurteileJeBlock: ohne deutscheFolgen-Liste zählt das Feld deutsch',
    beurteileJeBlock(serie('K', [blk('Alpha Show', 12, 5)], { katalog: 'de' }), [alpha, beta]).map((u) => `${u.titleId}:${u.dub}`),
    ['1:true'],
  )
  gleich('beurteileJeBlock: zwei Serien mit Sonderfolge: Sonderfolge über OVA-Block, Serie über Namen', ID(beurteileJeBlock(serie('K', [blk('OVAs', 1, 1), blk('Alpha Show', 12, 12)], { katalog: 'de' }), [titel(5, 'OVA', 1, { en: 'Foo OVA' }), alpha])), [5, 1])
}

// ---------------------------------------------------------------------------------------------------------------------
// mitAbbruchMeldung / meldeAbbruch: ein Wurf wird (mit Token) als Vorfall gemeldet und IMMER weitergereicht; ohne Token nur eine Warnung
{
  const fetchAlt = globalThis.fetch
  type Aufruf = { url: string; init: { method?: string; headers?: Record<string, string>; body?: string } }
  const aufrufe: Aufruf[] = []
  let fetchWirft: Error | undefined
  globalThis.fetch = (async (url: string, init: Aufruf['init']) => {
    aufrufe.push({ url: String(url), init })
    if (fetchWirft) throw fetchWirft
    return new Response('ok')
  }) as unknown as typeof fetch
  try {
    // ohne Token
    const fehlerEins = new Error('Wochenprogramm unlesbar')
    const o = await auffangen(() => mitAbbruchMeldung('wochenprogramm', async () => { throw fehlerEins }))
    pruefe('mitAbbruchMeldung: ohne Token wird derselbe Fehler weitergereicht', o.wurf === fehlerEins)
    gleich('mitAbbruchMeldung: ohne Token kein Netzaufruf', aufrufe.length, 0)
    gleich('mitAbbruchMeldung: ohne Token eine Warnung mit Art und Meldung', o.warn, ['[pipeline] ⚠  Abbruch (wochenprogramm): Wochenprogramm unlesbar — ohne LAUF_TOKEN kein Vorfall gemeldet'])
    const ok = await auffangen(() => mitAbbruchMeldung('wochenprogramm', async () => undefined))
    gleich('mitAbbruchMeldung: erfolgreicher Lauf: kein Wurf, keine Warnung, kein Aufruf', [ok.wurf, ok.warn.length, aufrufe.length], [undefined, 0, 0])

    // mit Token
    process.env.LAUF_TOKEN = 'geheim'
    const m = await auffangen(() => mitAbbruchMeldung('urteile', async () => { throw fehlerEins }, 'prime'))
    pruefe('mitAbbruchMeldung: mit Token wird der Fehler trotz Meldung weitergereicht', m.wurf === fehlerEins)
    gleich('mitAbbruchMeldung: mit Token genau ein Aufruf', aufrufe.length, 1)
    gleich('mitAbbruchMeldung: Adresse des Vorfalls (Standard-Worker)', aufrufe[0]?.url, 'https://newsletter.animekalender.workers.dev/vorfall')
    gleich('mitAbbruchMeldung: POST mit JSON und Token-Kopfzeile', [aufrufe[0]?.init.method, aufrufe[0]?.init.headers], ['POST', { 'Content-Type': 'application/json', 'X-Lauf-Token': 'geheim' }])
    gleich('mitAbbruchMeldung: Körper mit Plattform prime, Art, leerer Adresse und Text', JSON.parse(aufrufe[0]?.init.body ?? '{}'), { plattform: 'prime', art: 'urteile', url: '', text: 'Lauf abgebrochen: Wochenprogramm unlesbar' })
    await auffangen(() => mitAbbruchMeldung('x-art', async () => { throw fehlerEins }))
    gleich('mitAbbruchMeldung: Standardplattform ist crunchyroll', JSON.parse(aufrufe[1]?.init.body ?? '{}').plattform, 'crunchyroll')
    const ok2 = await auffangen(() => mitAbbruchMeldung('urteile', async () => undefined, 'prime'))
    gleich('mitAbbruchMeldung: Erfolg mit Token meldet nichts', [ok2.wurf, aufrufe.length], [undefined, 2])

    // meldeAbbruch direkt: Nicht-Fehler, Adresse, eigener Worker, Netzfehler
    process.env.LAUF_WORKER = 'https://worker.test'
    await auffangen(() => meldeAbbruch('belege', 'nur ein Text', 'belege', 'https://x/y'))
    gleich('meldeAbbruch: eigener Worker aus LAUF_WORKER', aufrufe[2]?.url, 'https://worker.test/vorfall')
    gleich('meldeAbbruch: Nicht-Fehler wird als Text gemeldet, Adresse mitgegeben', JSON.parse(aufrufe[2]?.init.body ?? '{}'), { plattform: 'belege', art: 'belege', url: 'https://x/y', text: 'Lauf abgebrochen: nur ein Text' })
    delete process.env.LAUF_WORKER
    await auffangen(() => meldeAbbruch('belege', new Error('E0')))
    gleich('meldeAbbruch: Standardplattform ist crunchyroll', JSON.parse(aufrufe[3]?.init.body ?? '{}').plattform, 'crunchyroll')
    fetchWirft = new Error('Netz weg')
    const n = await auffangen(() => meldeAbbruch('belege', new Error('E1')))
    gleich('meldeAbbruch: Netzfehler beim Melden: kein Wurf, Warnung', [n.wurf, n.warn], [undefined, ['[pipeline] ⚠  Vorfall nicht gemeldet: Netz weg']])
    const n2 = await auffangen(() => mitAbbruchMeldung('belege', async () => { throw fehlerEins }))
    pruefe('mitAbbruchMeldung: Netzfehler beim Melden verdeckt den ersten Fehler nicht', n2.wurf === fehlerEins)
  } finally {
    globalThis.fetch = fetchAlt
    delete process.env.LAUF_TOKEN
    delete process.env.LAUF_WORKER
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// sperrKern: adressKern, zusätzlich ohne Sprach-/Ländersegment bei Disney+, Netflix und Crunchyroll
{
  gleich('sperrKern: Disney+ mit /de-de/ wie ohne', [sperrKern('https://www.disneyplus.com/de-de/browse/entity-abc'), sperrKern('https://www.disneyplus.com/browse/entity-abc')], ['disneyplus.com/browse/entity-abc', 'disneyplus.com/browse/entity-abc'])
  gleich('sperrKern: Netflix mit /de/ und /de-de/', [sperrKern('https://www.netflix.com/de/title/80057281'), sperrKern('https://www.netflix.com/de-de/title/80057281')], ['netflix.com/title/80057281', 'netflix.com/title/80057281'])
  gleich('sperrKern: Netflix ohne Segment bleibt', sperrKern('https://www.netflix.com/title/80057281'), 'netflix.com/title/80057281')
  gleich('sperrKern: Crunchyroll mit /de/, klein geschrieben, Parameter ab', sperrKern('https://www.crunchyroll.com/de/series/G6JQVM3ER/case-closed?x=1'), 'crunchyroll.com/series/g6jqvm3er/case-closed')
  gleich('sperrKern: zwei Länder-Segmente hintereinander fallen beide weg', sperrKern('https://crunchyroll.com/de/en/foo'), 'crunchyroll.com/foo')
  gleich('sperrKern: Region mit drei Zeichen (de-abc) fällt weg', sperrKern('https://netflix.com/de-abc/title/1'), 'netflix.com/title/1')
  gleich('sperrKern: Region mit einem Zeichen (de-a) bleibt', sperrKern('https://netflix.com/de-a/title/1'), 'netflix.com/de-a/title/1')
  gleich('sperrKern: Region mit vier Zeichen (de-abcd) bleibt', sperrKern('https://netflix.com/de-abcd/title/1'), 'netflix.com/de-abcd/title/1')
  gleich('sperrKern: Sprache mit drei Buchstaben (deu) bleibt', sperrKern('https://netflix.com/deu/title/1'), 'netflix.com/deu/title/1')
  gleich('sperrKern: Länderseite ohne Schrägstrich dahinter bleibt', sperrKern('https://www.netflix.com/de'), 'netflix.com/de')
  gleich('sperrKern: Segment nicht direkt hinter dem Host bleibt', sperrKern('https://crunchyroll.com/series/x/de/y'), 'crunchyroll.com/series/x/de/y')
  gleich('sperrKern: anderer Anbieter bleibt mit /de/', sperrKern('https://www.primevideo.com/de/detail/abc'), 'primevideo.com/de/detail/abc')
  gleich('sperrKern: Host nur als Zeichenfolge am Anfang zählt (fremdnetflix.com)', sperrKern('https://fremdnetflix.com/de/title/1'), 'fremdnetflix.com/de/title/1')
  gleich('sperrKern: Amazon behält die Kennungsform von adressKern', sperrKern('https://www.amazon.de/dp/B0ABCDEFGH1'), 'amazon:b0abcdefgh1')
  gleich('sperrKern: ohne Adresse leer', [sperrKern(undefined), sperrKern('')], ['', ''])
}

rmSync(wurzel, { recursive: true, force: true })

if (fehler.length) {
  console.error(`check-lib-cr-abbruch-helfer: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-cr-abbruch-helfer: offenMelden, katalogSerieIstEinWerk, waehleKalenderEintrag, leseAlleSeitenanzeige, kennungenSichern, beurteileJeBlock, mitAbbruchMeldung, sperrKern.')
