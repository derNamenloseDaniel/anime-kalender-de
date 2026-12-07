/**
 * Direkte Tests für zwölf Funktionen aus der Beleg- und Synchro-Logik von `pipeline/lib/`, die bisher nur mittelbar über ihre Aufrufer liefen
 * (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Stufe „modulGetestet“):
 * `handbelegteJaWege`, `istHandbelegterJaWeg` (handbeleg-weg), `asinsAus`, `blockSeiten` (handbeleg-notizseite),
 * `vereinigeGleichzeitige`, `widerspruechlicheFolgen` (dub-bereiche), `markenMuster`, `terminFehltImText` (beleg-stelle),
 * `meldeNameImText`, `markenVeraltet` (beleg-marken), `pruefeFolgenzahl`, `schreibeAuffaelligkeiten` (meldungs-auffaelligkeiten).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Lesen von `public/data`, kein Netz: `istHandbelegterJaWeg` liest `data/dub-confirmed.yaml` aus einer Wegwerf-Wurzel (`AK_ROOT` unter `os.tmpdir()`),
 * `terminFehltImText` bekommt eine Seite-Attrappe, `schreibeAuffaelligkeiten` schreibt nur in einen Wegwerf-Ordner.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Page } from 'playwright'
import type { DubCheck } from './lib/dub-confirmed.ts'
import type { DubBereich } from './lib/dub-bereiche.ts'
import type { Gruppe } from './lib/beleg-suche.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

/* Wegwerf-Wurzel: `ROOT` (pipeline/lib/util.ts) wird beim Import gelesen, also vor den Importen setzen. */
const wurzel = mkdtempSync(join(tmpdir(), 'check-lib-direkt-k-'))
const kulisse = join(wurzel, 'kulisse')
mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
writeFileSync(
  join(kulisse, 'data', 'dub-confirmed.yaml'),
  [
    '- anilistId: 101',
    '  platform: netflix',
    '  url: https://www.netflix.com/title/8001/',
    '  dub: true',
    "  checkedAt: '2026-10-01'",
    '- anilistId: 102',
    '  platform: netflix',
    '  url: https://www.netflix.com/title/8002',
    '  dub: false',
    "  checkedAt: '2026-10-01'",
    '- anilistId: 103',
    '  platform: netflix',
    '  url: https://www.netflix.com/title/8003',
    '  available: false',
    "  checkedAt: '2026-10-01'",
    '- anilistId: 104',
    '  platform: netflix',
    '  dub: true',
    "  checkedAt: '2026-10-01'",
    '- anilistId: 105',
    '  platform: netflix',
    '  url: https://www.netflix.com/title/8005',
    '  dub: true',
    "  checkedAt: '2026-10-01'",
    '- anilistId: 105',
    '  platform: netflix',
    '  url: https://www.netflix.com/title/8005',
    '  available: false',
    "  checkedAt: '2026-11-01'",
    '- anilistId: 106',
    '  platform: netflix',
    '  url: https://www.netflix.com/title/8006',
    '  dub: true',
    "  checkedAt: '2026-10-01'",
    '',
  ].join('\n'),
)
process.env.AK_ROOT = kulisse

const { handbelegteJaWege, istHandbelegterJaWeg } = await import('./lib/handbeleg-weg.ts')
const { asinsAus, blockSeiten } = await import('./lib/handbeleg-notizseite.ts')
const { vereinigeGleichzeitige, widerspruechlicheFolgen } = await import('./lib/dub-bereiche.ts')
const { markenMuster, terminFehltImText } = await import('./lib/beleg-stelle.ts')
const { meldeNameImText, markenVeraltet, MARKEN_FASSUNG } = await import('./lib/beleg-marken.ts')
const { pruefeFolgenzahl, schreibeAuffaelligkeiten } = await import('./lib/meldungs-auffaelligkeiten.ts')

try {
  // handbelegteJaWege: nur ein Ja (dub === true), das nicht „nicht verfügbar“ ist und eine Adresse trägt; Schlüssel `Titel|Plattform|Adresskern`
  const check = (anilistId: number, platform: string, url: string | undefined, rest: Partial<DubCheck> = {}): DubCheck =>
    ({ anilistId, platform, url, ...rest }) as DubCheck
  const ja = handbelegteJaWege([
    check(1, 'netflix', 'https://www.netflix.com/title/100/', { dub: true }),
    check(2, 'primevideo', 'https://www.amazon.de/gp/video/detail/B0CK5N448R', { dub: true, available: true }),
    check(2, 'primevideo', 'https://www.amazon.de/dp/B0CK5N448R?ref=x', { dub: true }),
    check(3, 'netflix', 'https://www.netflix.com/title/300', { dub: true, available: false }),
    check(4, 'netflix', undefined, { dub: true }),
    check(5, 'netflix', 'https://www.netflix.com/title/500', { dub: false }),
    check(6, 'netflix', 'https://www.netflix.com/title/600', {}),
    check(7, 'netflix', 'https://www.netflix.com/title/700', { available: true }),
    check(8, 'netflix', 'https://www.netflix.com/title/800', { dub: true, kanalOhneBeleg: true }),
  ])
  gleich('handbelegteJaWege: Ja mit Adresse (Netflix ohne www/Schrägstrich, Amazon über beide Pfadformen als ein Weg), kein Nein/Ohne-Adresse/Nicht-verfügbar', [...ja].sort(), [
    '1|netflix|netflix.com/title/100',
    '2|primevideo|amazon:b0ck5n448r',
    '8|netflix|netflix.com/title/800',
  ])
  gleich('handbelegteJaWege: ohne Belege leer', [...handbelegteJaWege([])], [])
  gleich('handbelegteJaWege: gleiche Kennung auf zwei Plattformen sind zwei Wege', [
    ...handbelegteJaWege([check(9, 'netflix', 'https://netflix.com/title/9', { dub: true }), check(9, 'primevideo', 'https://netflix.com/title/9', { dub: true })]),
  ].sort(), ['9|netflix|netflix.com/title/9', '9|primevideo|netflix.com/title/9'])

  // istHandbelegterJaWeg: liest die Wegwerf-Datei (je Bau einmal); gleicher Adresskern, nicht gleiche Schreibweise
  pruefe('istHandbelegterJaWeg: Ja mit Adresse (anderer Schreibweise: ohne www, ohne Schrägstrich, mit Parameter)', istHandbelegterJaWeg(101, 'netflix', 'https://netflix.com/title/8001?trackId=1') === true)
  pruefe('istHandbelegterJaWeg: zweites Ja', istHandbelegterJaWeg(106, 'netflix', 'https://www.netflix.com/title/8006') === true)
  pruefe('istHandbelegterJaWeg: andere Plattform nicht', istHandbelegterJaWeg(101, 'primevideo', 'https://www.netflix.com/title/8001') === false)
  pruefe('istHandbelegterJaWeg: anderer Titel nicht', istHandbelegterJaWeg(999, 'netflix', 'https://www.netflix.com/title/8001') === false)
  pruefe('istHandbelegterJaWeg: andere Adresse nicht', istHandbelegterJaWeg(101, 'netflix', 'https://www.netflix.com/title/8999') === false)
  pruefe('istHandbelegterJaWeg: Nein nicht', istHandbelegterJaWeg(102, 'netflix', 'https://www.netflix.com/title/8002') === false)
  pruefe('istHandbelegterJaWeg: nicht verfügbar nicht', istHandbelegterJaWeg(103, 'netflix', 'https://www.netflix.com/title/8003') === false)
  pruefe('istHandbelegterJaWeg: Ja ohne Adresse trägt keinen Weg', istHandbelegterJaWeg(104, 'netflix', 'https://www.netflix.com/title/8004') === false)
  pruefe('istHandbelegterJaWeg: jüngeres „nicht verfügbar“ zur selben Adresse nimmt dem Ja den Weg', istHandbelegterJaWeg(105, 'netflix', 'https://www.netflix.com/title/8005') === false)

  // asinsAus: Kennungen (B + 9 Großbuchstaben/Ziffern) mit Wortgrenze; ohne Text nichts
  gleich('asinsAus: undefined', asinsAus(undefined), [])
  gleich('asinsAus: leer', asinsAus(''), [])
  gleich('asinsAus: Adresse mit Parameter', asinsAus('https://www.amazon.de/dp/B0CK5N448R?ref=x'), ['B0CK5N448R'])
  gleich('asinsAus: zwei Kennungen in Reihenfolge', asinsAus('Amazon-Seite B0AAAAAAAA und B0BBBBBBBB'), ['B0AAAAAAAA', 'B0BBBBBBBB'])
  gleich('asinsAus: kleingeschrieben zählt nicht', asinsAus('b0ck5n448r'), [])
  gleich('asinsAus: Kleinbuchstaben hinter dem B zählen nicht', asinsAus('B0ck5n448r'), [])
  gleich('asinsAus: zu kurz (9 Zeichen)', asinsAus('B0CK5N448'), [])
  gleich('asinsAus: zu lang (11 Zeichen) und ohne Wortgrenze davor', asinsAus('B0CK5N448RX XB0CK5N448R'), [])
  gleich('asinsAus: Kennung hinter Schrägstrich und vor Schrägstrich', asinsAus('/gp/video/detail/B0CK5N448R/ref'), ['B0CK5N448R'])

  // blockSeiten: erste Kennung der Adresse, dazu die Seite aus der Notiz, ohne Doppelte
  gleich('blockSeiten: Adresse und Notizseite', blockSeiten({ url: 'https://www.amazon.de/dp/B0AAAAAAAA', note: 'Amazon-Seite B0BBBBBBBB gemessen' }), ['B0AAAAAAAA', 'B0BBBBBBBB'])
  gleich('blockSeiten: gleiche Kennung in Adresse und Notiz nur einmal', blockSeiten({ url: 'https://www.amazon.de/dp/B0AAAAAAAA', note: 'Amazon-Seite B0AAAAAAAA' }), ['B0AAAAAAAA'])
  gleich('blockSeiten: von mehreren Kennungen der Adresse nur die erste', blockSeiten({ url: 'https://www.amazon.de/dp/B0AAAAAAAA?x=B0CCCCCCCC' }), ['B0AAAAAAAA'])
  gleich('blockSeiten: nur Notizseite', blockSeiten({ note: 'Amazon-Seite B0BBBBBBBB' }), ['B0BBBBBBBB'])
  gleich('blockSeiten: Kennung in der Notiz ohne „Amazon-Seite“ zählt nicht', blockSeiten({ note: 'siehe B0BBBBBBBB' }), [])
  gleich('blockSeiten: weder Adresse noch Notiz', blockSeiten({}), [])

  // vereinigeGleichzeitige: gleiche Folge mit Ja und Nein: das Nein gilt samt seiner Meldung; Ja bei beiden: Häkchen bleibt
  const b = (from: number, to: number, dub: boolean, checked?: number[]): DubBereich => (checked ? { from, to, dub, checked } : { from, to, dub })
  gleich('vereinigeGleichzeitige: Ja 1–3 gegen Nein 3–5, Folge 3 geht ans Nein', vereinigeGleichzeitige([b(1, 3, true, [1, 2, 3])], [b(3, 5, false, [4])]), [b(1, 2, true, [1, 2]), b(3, 5, false, [4])])
  gleich('vereinigeGleichzeitige: Nein in der ersten Meldung schlägt Ja in der zweiten', vereinigeGleichzeitige([b(2, 2, false)], [b(1, 3, true)]), [b(1, 1, true), b(2, 2, false), b(3, 3, true)])
  gleich('vereinigeGleichzeitige: zwei Ja, die Meldung der ersten bleibt auf der gemeinsamen Folge erhalten', vereinigeGleichzeitige([b(1, 2, true, [2])], [b(2, 3, true)]), [b(1, 3, true, [2])])
  gleich('vereinigeGleichzeitige: zwei Ja, die Meldung der zweiten gilt ebenso', vereinigeGleichzeitige([b(1, 2, true)], [b(2, 3, true, [2])]), [b(1, 3, true, [2])])
  gleich('vereinigeGleichzeitige: lückenlose Ja-Bereiche verschmelzen, Lücke trennt', vereinigeGleichzeitige([b(1, 2, true), b(5, 6, true)], [b(3, 4, true)]), [b(1, 6, true)])
  gleich('vereinigeGleichzeitige: durch Lücke getrennt', vereinigeGleichzeitige([b(1, 2, true)], [b(4, 5, true)]), [b(1, 2, true), b(4, 5, true)])
  gleich('vereinigeGleichzeitige: leer', vereinigeGleichzeitige([], []), [])

  // widerspruechlicheFolgen: Folgen mit Ja und Nein in den beiden Meldungen (auch innerhalb einer), numerisch sortiert
  gleich('widerspruechlicheFolgen: Ja 1–3, Nein 3–5 → Folge 3', widerspruechlicheFolgen([b(1, 3, true)], [b(3, 5, false)]), [3])
  gleich('widerspruechlicheFolgen: mehrere Folgen, Nein in zwei Bereichen', widerspruechlicheFolgen([b(1, 5, true)], [b(2, 3, false), b(5, 5, false)]), [2, 3, 5])
  gleich('widerspruechlicheFolgen: Ja nur in der zweiten, Nein nur in der ersten Meldung', widerspruechlicheFolgen([b(3, 5, false)], [b(1, 3, true)]), [3])
  gleich('widerspruechlicheFolgen: Nein in beiden Meldungen, jede Folge nur einmal', widerspruechlicheFolgen([b(2, 3, false)], [b(3, 4, false), b(1, 5, true)]), [2, 3, 4])
  gleich('widerspruechlicheFolgen: Ja und Nein in einer Meldung', widerspruechlicheFolgen([b(1, 4, true), b(3, 4, false)], []), [3, 4])
  gleich('widerspruechlicheFolgen: numerisch statt als Text sortiert', widerspruechlicheFolgen([b(2, 12, true)], [b(9, 11, false)]), [9, 10, 11])
  gleich('widerspruechlicheFolgen: Ja und Nein ohne gemeinsame Folge', widerspruechlicheFolgen([b(1, 3, true)], [b(4, 6, false)]), [])
  gleich('widerspruechlicheFolgen: zwei Ja widersprechen sich nicht', widerspruechlicheFolgen([b(1, 3, true)], [b(2, 4, true)]), [])
  gleich('widerspruechlicheFolgen: zwei Nein widersprechen sich nicht', widerspruechlicheFolgen([b(1, 3, false)], [b(2, 4, false)]), [])
  gleich('widerspruechlicheFolgen: leer', widerspruechlicheFolgen([], []), [])

  // markenMuster: Wortgrenzen nur dort, wo die Marke mit Buchstabe/Ziffer beginnt bzw. endet; Sonderzeichen maskiert
  const DAVOR = String.raw`(?<![\p{L}\p{N}])`
  const DANACH = String.raw`(?![\p{L}\p{N}])`
  gleich('markenMuster: Datum mit Jahr, Grenze davor und danach, Punkt maskiert', markenMuster('8. august 2026'), `${DAVOR}8\\. august 2026${DANACH}`)
  gleich('markenMuster: Marke auf Punkt endet ohne Grenze danach', markenMuster('08.08.'), `${DAVOR}08\\.08\\.`)
  gleich('markenMuster: japanische Marke ohne Grenzen', markenMuster('年10月2日'), '年10月2日')
  gleich('markenMuster: Umlaut am Anfang zählt als Buchstabe', markenMuster('märz 2026'), `${DAVOR}märz 2026${DANACH}`)
  gleich('markenMuster: Regex-Sonderzeichen maskiert, endet auf Klammer ohne Grenze danach', markenMuster('a+b(c)'), `${DAVOR}a\\+b\\(c\\)`)
  gleich('markenMuster: Marke beginnt mit Zeichen ohne Buchstabe/Ziffer, endet auf Ziffer', markenMuster('(2)'), `\\(2\\)`)
  const trifft = (marke: string, text: string) => new RegExp(markenMuster(marke), 'u').test(text)
  pruefe('markenMuster: 2.10. steckt nicht in 12.10.', !trifft('2.10.', 'am 12.10. läuft'))
  pruefe('markenMuster: 2.10. trägt 2.10.2026', trifft('2.10.', 'am 2.10.2026 läuft'))
  pruefe('markenMuster: 8. august steckt nicht in 8. augustus', !trifft('8. august', 'am 8. augustus'))
  pruefe('markenMuster: 8. august steht in „am 8. august.“', trifft('8. august', 'am 8. august.'))
  pruefe('markenMuster: Ziffer davor schließt aus (18. august)', !trifft('8. august', 'am 18. august'))
  pruefe('markenMuster: Punkt ist kein Joker', !trifft('2.10.', 'am 2x10. läuft'))

  // terminFehltImText: Seite-Attrappe führt die Funktion mit einer Dokument-Attrappe aus (nur Elemente mit innerText)
  const g = globalThis as unknown as { document?: unknown }
  const mitDokument = async (elemente: Record<string, string | null>, tage: string[]): Promise<{ fehlt: boolean; evaluiert: number }> => {
    let evaluiert = 0
    const seite = {
      evaluate: async (fn: (a: unknown) => unknown, arg: unknown) => {
        evaluiert++
        return fn(arg)
      },
    } as unknown as Page
    g.document = {
      querySelector: (sel: string) => (elemente[sel] == null ? null : { innerText: elemente[sel] }),
      body: { innerText: elemente.body ?? '' },
    }
    try {
      return { fehlt: await terminFehltImText(seite, tage), evaluiert }
    } finally {
      delete g.document
    }
  }
  const nenntAugust = await mitDokument({ article: 'Start am 8. August 2026 bei uns' }, ['2026-08-08'])
  pruefe('terminFehltImText: Artikel nennt den Termin (Großschreibung egal)', nenntAugust.fehlt === false && nenntAugust.evaluiert === 1, nenntAugust)
  pruefe('terminFehltImText: Artikel nennt den Termin nicht', (await mitDokument({ article: 'Start am 18. Juli 2026 bei uns' }, ['2026-08-08'])).fehlt === true)
  pruefe('terminFehltImText: nur der zweite von zwei Terminen steht im Text', (await mitDokument({ article: 'ab 1. September 2026' }, ['2026-08-08', '2026-09-01'])).fehlt === false)
  pruefe('terminFehltImText: keiner von zwei Terminen steht im Text', (await mitDokument({ article: 'ab 3. Oktober 2026' }, ['2026-08-08', '2026-09-01'])).fehlt === true)
  pruefe('terminFehltImText: 8.8. steckt nicht in 18.8.', (await mitDokument({ article: 'am 18.8. geht es los' }, ['2026-08-08'])).fehlt === true)
  pruefe('terminFehltImText: ohne article gilt main (Termin dort vorhanden)', (await mitDokument({ main: 'Start 08.08. im Haupttext', body: 'nichts' }, ['2026-08-08'])).fehlt === false)
  pruefe('terminFehltImText: ohne article gilt main (Termin nur im body fehlt)', (await mitDokument({ main: 'nichts', body: 'Start 08.08.' }, ['2026-08-08'])).fehlt === true)
  pruefe('terminFehltImText: ohne article und main gilt body', (await mitDokument({ body: 'Start 08.08. im Text' }, ['2026-08-08'])).fehlt === false)
  const ohneTermine = await mitDokument({ article: 'irgendein Text' }, [])
  pruefe('terminFehltImText: ohne Termine nein, ohne die Seite zu fragen', ohneTermine.fehlt === false && ohneTermine.evaluiert === 0, ohneTermine)

  // meldeNameImText: meldet (eine Zeile je Adresse) die Titel mit Grund „nicht-gefunden“, deren Name samt Termin im Text steht, und gibt die Zahl zurück
  const gruppen: Gruppe[] = [
    { id: 11, suchen: ['Beispielserie'], tage: [] },
    { id: 12, suchen: ['Andere Serie'], tage: ['2026-10-02'] },
    { id: 13, suchen: ['Dritte Serie'], tage: [] },
    { id: 14, suchen: ['Abc'], tage: [] },
  ]
  const grund = { 11: 'nicht-gefunden', 12: 'nicht-gefunden', 13: 'ausserhalb', 14: 'nicht-gefunden' } as const
  const text = 'Heute: Beispielserie startet. Andere Serie am 2. Oktober 2026. Dritte Serie läuft. Abc auch.'
  let zeilen: string[] = []
  const melde = (z: string) => void zeilen.push(z)
  const zahl = meldeNameImText('https://a.test/x', text, grund, gruppen, melde)
  gleich('meldeNameImText: zählt Titel 11 und 12 (13 hat anderen Grund, 14 einen zu kurzen Namen)', zahl, 2)
  gleich('meldeNameImText: eine Zeile mit Zahl und Kennungen', zeilen, ['Beleg https://a.test/x: 2 Titel stehen im Seitentext, haben aber keine Marke (11, 12) — Lesefehler untersuchen'])
  zeilen = []
  gleich('meldeNameImText: Termin steht nicht im Text → nur Titel 11', meldeNameImText('https://a.test/y', 'Beispielserie und Andere Serie am 3. November 2026', grund, gruppen, melde), 1)
  gleich('meldeNameImText: Zeile nennt nur Titel 11', zeilen, ['Beleg https://a.test/y: 1 Titel stehen im Seitentext, haben aber keine Marke (11) — Lesefehler untersuchen'])
  zeilen = []
  gleich('meldeNameImText: Name nur als Wortteil (Beispielserien) zählt nicht', meldeNameImText('https://a.test/z', 'Beispielserien laufen', grund, gruppen, melde), 0)
  gleich('meldeNameImText: ohne Grund-Tabelle', meldeNameImText('https://a.test/z', text, undefined, gruppen, melde), 0)
  gleich('meldeNameImText: Name mit genau vier Zeichen zählt (Grenze 3 | 4)', meldeNameImText('https://a.test/z', 'Abcd läuft', { 15: 'nicht-gefunden' }, [{ id: 15, suchen: ['Abcd'], tage: [] }], melde), 1)
  gleich('meldeNameImText: bei Null keine Zeile über die eine hinaus', zeilen.length, 1)

  // markenVeraltet: ältere Fassung der Markensuche und mindestens ein „nicht-gefunden“
  const nf = { x: 'nicht-gefunden' } as const
  pruefe('markenVeraltet: ältere Fassung mit nicht-gefunden', markenVeraltet({ markenfassung: MARKEN_FASSUNG - 1, ohneMarke: nf }) === true)
  pruefe('markenVeraltet: aktuelle Fassung mit nicht-gefunden nicht', markenVeraltet({ markenfassung: MARKEN_FASSUNG, ohneMarke: nf }) === false)
  pruefe('markenVeraltet: neuere Fassung nicht', markenVeraltet({ markenfassung: MARKEN_FASSUNG + 1, ohneMarke: nf }) === false)
  pruefe('markenVeraltet: ohne Fassung gilt Fassung 1 (veraltet)', markenVeraltet({ ohneMarke: nf }) === true)
  pruefe('markenVeraltet: ältere Fassung, aber nur ausserhalb', markenVeraltet({ markenfassung: 1, ohneMarke: { x: 'ausserhalb' } }) === false)
  pruefe('markenVeraltet: ältere Fassung, ausserhalb und nicht-gefunden gemischt', markenVeraltet({ markenfassung: 1, ohneMarke: { x: 'ausserhalb', y: 'nicht-gefunden' } }) === true)
  pruefe('markenVeraltet: ältere Fassung ohne ohneMarke', markenVeraltet({ markenfassung: 1 }) === false)
  pruefe('markenVeraltet: ältere Fassung mit leerem ohneMarke', markenVeraltet({ markenfassung: 1, ohneMarke: {} }) === false)
  pruefe('markenVeraltet: Fassung 0 mit nicht-gefunden', markenVeraltet({ markenfassung: 0, ohneMarke: nf }) === true)

  // pruefeFolgenzahl: Befund nur bei grob mehr gemeldeten Folgen als der Titel hat (Schwelle: mehr als max(2, 25 %)); je Staffel gezählt
  const liste = [{ id: 7, titleDe: 'Beispiel' }]
  const titel = (episodes: number | undefined) => ({ id: 7, titleDe: 'Beispiel', episodes })
  const zeile = (id: number, folgen: number, staffel?: number) => ({ id, folgen, staffel })
  const adr = 'https://a.test/serie'
  const p = (gruppe: ReturnType<typeof zeile>[], t: ReturnType<typeof titel> | undefined, staffel?: number) => pruefeFolgenzahl(gruppe, t, staffel, liste, adr)
  gleich('pruefeFolgenzahl: 30 gemeldet bei 12 → Befund mit allen Meldungskennungen und Namen', p([zeile(5, 30), zeile(6, 12)], titel(12)), {
    befund: 'Meldung 5,6: 30 Folgen gemeldet (je Staffel), Titel 7 (Beispiel) hat 12 (https://a.test/serie)',
    ungeprueft: false,
  })
  gleich('pruefeFolgenzahl: Grenze 25 % bei 12 Folgen: 15 gemeldet kein Befund', p([zeile(5, 15)], titel(12)), { befund: null, ungeprueft: false })
  gleich('pruefeFolgenzahl: Grenze 25 % bei 12 Folgen: 16 gemeldet Befund', p([zeile(5, 16)], titel(12)).befund, 'Meldung 5: 16 Folgen gemeldet (je Staffel), Titel 7 (Beispiel) hat 12 (https://a.test/serie)')
  gleich('pruefeFolgenzahl: Grenze 2 bei 4 Folgen: 6 gemeldet kein Befund', p([zeile(5, 6)], titel(4)), { befund: null, ungeprueft: false })
  pruefe('pruefeFolgenzahl: Grenze 2 bei 4 Folgen: 7 gemeldet Befund', p([zeile(5, 7)], titel(4)).befund !== null)
  gleich('pruefeFolgenzahl: weniger Folgen als der Titel ist kein Befund', p([zeile(5, 3)], titel(12)), { befund: null, ungeprueft: false })
  gleich('pruefeFolgenzahl: Titel unbekannt (undefined)', p([zeile(5, 30)], undefined), { befund: null, ungeprueft: false })
  gleich('pruefeFolgenzahl: Titel ohne Folgenzahl', p([zeile(5, 30)], titel(undefined)), { befund: null, ungeprueft: false })
  gleich('pruefeFolgenzahl: Titel nicht in der Liste → nur „Titel 7“', pruefeFolgenzahl([zeile(5, 30)], titel(12), undefined, [], adr).befund, 'Meldung 5: 30 Folgen gemeldet (je Staffel), Titel 7 hat 12 (https://a.test/serie)')
  const zweiStaffeln = [zeile(1, 12, 1), zeile(2, 30, 2)]
  gleich('pruefeFolgenzahl: mehrere Staffeln, Titelstaffel unbekannt → ungeprüft', p(zweiStaffeln, titel(12)), { befund: null, ungeprueft: true })
  gleich('pruefeFolgenzahl: mehrere Staffeln, Titelstaffel nicht auf der Seite → ungeprüft', p(zweiStaffeln, titel(12), 3), { befund: null, ungeprueft: true })
  gleich('pruefeFolgenzahl: mehrere Staffeln, Titelstaffel 2 → nur ihre 30 Folgen zählen', p(zweiStaffeln, titel(12), 2), {
    befund: 'Meldung 1,2: 30 Folgen gemeldet (je Staffel), Titel 7 (Beispiel) hat 12 (https://a.test/serie)',
    ungeprueft: false,
  })
  gleich('pruefeFolgenzahl: mehrere Staffeln, Titelstaffel 1 → 12 Folgen, kein Befund', p(zweiStaffeln, titel(12), 1), { befund: null, ungeprueft: false })
  const nummeriert = Array.from({ length: 20 }, (_, i) => ({ id: 30 + i, folge_nr: i + 1 }))
  pruefe('pruefeFolgenzahl: ohne Angabe zählen die Zeilen mit Folgennummer (20 bei 12 → Befund)', pruefeFolgenzahl(nummeriert, titel(12), undefined, liste, adr).befund?.startsWith('Meldung 30,31,') === true)
  gleich('pruefeFolgenzahl: Staffelnummer nur einer Staffel auf der Seite → keine Auswahl, alle zählen', p([zeile(1, 30, 1), zeile(2, 28, 1)], titel(12), 3).ungeprueft, false)

  // schreibeAuffaelligkeiten: Momentaufnahme in eine Wegwerf-Datei; neue Befunde = vorher nicht in der Datei
  const ordner = join(wurzel, 'auff')
  mkdirSync(ordner)
  const datei = join(ordner, 'meldungs-auffaelligkeiten.json')
  const erst = schreibeAuffaelligkeiten(datei, ['A', 'B', 'A'], '2026-12-01', () => true)
  gleich('schreibeAuffaelligkeiten: erster Lauf ohne Datei, Doppeltes nur einmal', erst, {
    jetzt: [{ am: '2026-12-01', text: 'A' }, { am: '2026-12-01', text: 'B' }],
    neue: [{ am: '2026-12-01', text: 'A' }, { am: '2026-12-01', text: 'B' }],
  })
  gleich(
    'schreibeAuffaelligkeiten: Datei mit zwei Leerzeichen eingerückt und Zeilenende',
    readFileSync(datei, 'utf8'),
    '[\n  {\n    "am": "2026-12-01",\n    "text": "A"\n  },\n  {\n    "am": "2026-12-01",\n    "text": "B"\n  }\n]\n',
  )
  const zweit = schreibeAuffaelligkeiten(datei, ['B', 'C'], '2026-12-02', (t) => t !== 'A')
  gleich('schreibeAuffaelligkeiten: erledigter Befund A fällt weg, B behält sein Datum, C kommt dazu', zweit, {
    jetzt: [{ am: '2026-12-01', text: 'B' }, { am: '2026-12-02', text: 'C' }],
    neue: [{ am: '2026-12-02', text: 'C' }],
  })
  gleich('schreibeAuffaelligkeiten: Datei trägt die Momentaufnahme', JSON.parse(readFileSync(datei, 'utf8')), zweit.jetzt)
  const dritt = schreibeAuffaelligkeiten(datei, [], '2026-12-03', () => true)
  gleich('schreibeAuffaelligkeiten: offene Altbefunde bleiben auch ohne neue Meldung, nichts ist neu', dritt, { jetzt: zweit.jetzt, neue: [] })
  const viert = schreibeAuffaelligkeiten(datei, [], '2026-12-04', () => false)
  gleich('schreibeAuffaelligkeiten: nichts trifft mehr zu → leere Liste', viert, { jetzt: [], neue: [] })
  gleich('schreibeAuffaelligkeiten: leere Liste als Datei', readFileSync(datei, 'utf8'), '[]\n')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`✖ check-lib-direkt-k: ${fehler.length} Fehler`)
  for (const f of fehler) console.error(`  - ${f}`)
  process.exit(1)
}
console.log('✓ check-lib-direkt-k: zwölf lib-Funktionen direkt geprüft')
