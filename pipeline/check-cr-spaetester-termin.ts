/**
 * Crunchyroll datiert deutsche Folgen nachträglich auf den Tag der Untertitelfassung zurück (25.12.2026, `lib/cr-spaetester-termin.ts`).
 * Teil 1: welcher Block den gemerkten Tag bekommt. Teil 2: was gemerkt wird. Teil 3: die Aufrufer, also der Adressweg des Abrufs (`bearbeiteAdresse`),
 * die Synchro-Phase des Baus und der ganze Abruflauf als Prozess mit einer `fetch`-Attrappe. Tage und Folgenkennungen stammen aus
 * `data/crunchyroll-dub.json` (Stände 22.08. und 21.12.2026), gekürzt auf wenige Folgen; Serienkennungen `GKULISSE…` sind erfunden. Läuft in `check:logic`.
 * Aufruf: npx tsx pipeline/check-cr-spaetester-termin.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import type { Release, Title } from '../shared/types.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import type { AdressKontext } from './lib/cr-dub-adresse.ts'
import type { SpaetesteTage } from './lib/cr-spaetester-termin.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'cr-spaetester-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data/curated'), { recursive: true })
for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml', 'dub-confirmed.yaml', 'anisearch-ids-hand.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n')
writeFileSync(join(wurzel, 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
const { ladeSpaetesteTage, mitSpaetestenTagen, merkeSpaetereTage, platzhalterBericht, sichereSpaetesteTage } = await import('./lib/cr-spaetester-termin.ts')

let fehler = 0
let faelle = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

/** Je Folge [gelesen, gemerkt, Tag des Originals]; ohne gemerkten Tag nur [gelesen]. */
type Paar = [gelesen: string | undefined, gemerkt?: string, original?: string]
const serie = (id: string, tage: (string | undefined)[], geprueftAm = '2026-12-21', mehr: Partial<CrSerie> = {}): CrSerie => ({
  url: `https://www.crunchyroll.com/de/series/${id}/kulisse`,
  seriesId: id,
  katalog: 'de',
  geprueftAm,
  deutschImAngebot: true,
  staffeln: [{ name: `Block ${id}`, folgen: tage.length, kacheln: tage.length, deutsch: tage.length, fremd: 0, deutscheFolgen: tage.map((verfuegbarAb, i) => ({ nummer: i + 1, laufend: i + 1, guid: `${id}-${i + 1}`, ...(verfuegbarAb ? { verfuegbarAb } : {}) })) }],
  ...mehr,
})
const gedaechtnis = (id: string, paare: Paar[], fund = 'Kulisse'): SpaetesteTage =>
  Object.fromEntries(paare.flatMap(([, verfuegbarAb, original], i) => (verfuegbarAb ? [[`${id}-${i + 1}`, { seriesId: id, verfuegbarAb, fund, ...(original ? { original } : {}) }]] : [])))
const tageVon = (s: CrSerie): (string | undefined)[] => s.staffeln![0]!.deutscheFolgen!.map((f) => f.verfuegbarAb)

/** Alles an der Serie außer den Tagen, als Text. */
const ohneTage = (s: CrSerie): string => JSON.stringify(s, (k, v) => (k === 'verfuegbarAb' || k === 'tagQuellen' ? undefined : v))

/** Alle Serien liegen zusammen in einem Bestand, die gesuchte in der Mitte; zurück kommen die Tage der gesuchten und ob sie dasselbe Objekt blieb. */
function wende(paare: Paar[]): { tage: (string | undefined)[]; unberuehrt: boolean; fremdeUnberuehrt: boolean } {
  const vor = serie('GKULISSE1', ['2019-01-01T10:00:00Z', '2019-01-08T10:00:00Z'])
  const nach = serie('GKULISSE3', ['2019-02-01T10:00:00Z'])
  const pruef = serie('GKULISSE2', paare.map(([g]) => g))
  const raus = mitSpaetestenTagen([vor, pruef, nach, { url: 'https://www.crunchyroll.com/de/ohne-staffeln', geprueftAm: '2026-12-21' }], gedaechtnis('GKULISSE2', paare))
  return { tage: tageVon(raus[1]!), unberuehrt: raus[1] === pruef, fremdeUnberuehrt: raus[0] === vor && raus[2] === nach && raus.length === 4 && ohneTage(raus[1]!) === ohneTage(pruef) }
}
const spaeter = (name: string, paare: Paar[]): void => gleich(name, wende(paare), { tage: paare.map(([g, m]) => m ?? g), unberuehrt: false, fremdeUnberuehrt: true })
const bleibt = (name: string, paare: Paar[]): void => gleich(name, wende(paare), { tage: paare.map(([g]) => g), unberuehrt: true, fremdeUnberuehrt: true })

const D02 = '2020-10-01T16:00:00Z'
console.log('\nTeil 1: welcher Block den gemerkten Tag bekommt')
spaeter('Burn the Witch: 02.10.2020 → 15.03.2021, alles an einem Tag', Array(3).fill(['2020-10-01T16:00:00Z', '2021-03-15T17:00:00Z']))
spaeter('Kabaneri: 01.11.2019 → 17.11.2022', Array(4).fill(['2019-11-01T22:00:00Z', '2022-11-17T17:00:00Z']))
spaeter('Sakugan: Wochentakt ab 08.10.2021 → ab 18.11.2021', [['2021-10-08T16:00:00Z', '2021-11-18T20:00:00Z'], ['2021-10-15T16:00:00Z', '2021-11-25T20:00:00Z'], ['2021-10-22T16:00:00Z', '2021-12-02T20:00:00Z']])
spaeter('Love of Kill: Wochentakt ab 13.01.2022 → ab 23.02.2022', [['2022-01-13T13:00:00Z', '2022-02-23T20:30:00Z'], ['2022-01-20T13:00:00Z', '2022-03-02T20:30:00Z'], ['2022-01-27T13:00:00Z', '2022-03-09T20:30:00Z']])
spaeter('She Professed Herself Pupil: Wochentakt der Untertitel ab 25.01.2022 → alles am 07.03.2023', [['2022-01-25T14:00:00Z', '2023-03-07T17:00:00Z'], ['2022-02-01T14:00:00Z', '2023-03-07T17:00:00Z'], ['2022-02-08T14:00:00Z', '2023-03-07T17:00:00Z']])
bleibt('Peace Maker Kurogane: Abwurf am 21.10.2021 ist richtig, der spätere Tag nicht', Array(4).fill(['2021-10-21T16:00:00Z', '2022-12-24T07:59:00Z']))
bleibt('Deep Insanity: Abwurf nach dem 29.05.2021 steht als Handeintrag', Array(4).fill(['2022-12-20T18:00:00Z', '2023-03-25T16:00:00Z']))
const NIE = '2001-01-02T07:59:00Z'
spaeter('Noblesse: „kein Termin“, gemerkt sind sechs Wochen nach dem Original', [[NIE, '2020-11-18T20:00:00Z', '2020-10-07T13:00:00Z'], [NIE, '2020-11-25T20:00:00Z', '2020-10-14T13:00:00Z'], [NIE, '2020-12-02T20:00:00Z', '2020-10-21T13:00:00Z']])
spaeter('Tribe Nine: „kein Termin“ schon am 01.01.2001, Abwurf nach dem 29.05.2021', Array(3).fill(['2001-01-01T23:00:00Z', '2023-03-07T19:00:00Z', '2022-08-23T17:00:00Z']))
spaeter('The Faraway Paladin: Die Zusammenfassung trägt einen echten Tag, auch er ist der des Originals', [[NIE, '2022-01-08T20:00:00Z', '2021-11-20T15:30:00Z'], ['2021-11-27T14:30:00Z', '2022-01-15T20:00:00Z', '2021-11-27T15:30:00Z'], [NIE, '2022-01-22T20:00:00Z', '2021-12-04T15:30:00Z']])
spaeter('„kein Termin“ bei einer von drei Folgen: Die Hälfte ist hier nicht verlangt, die anderen Tage bleiben', [['2020-11-18T17:00:00Z'], [NIE, '2020-11-25T17:00:00Z', '2020-10-14T13:00:00Z'], ['2020-12-02T17:00:00Z']])
bleibt('Ranking of Kings: der gemerkte Tag ist ab Folge 2 der des Originals', [[NIE, '2022-01-13T17:25:00Z', '2022-01-06T17:25:00Z'], [NIE, '2022-01-20T17:25:00Z', '2022-01-20T17:25:00Z'], [NIE, '2022-01-27T17:25:00Z', '2022-01-27T17:25:00Z']])
bleibt('„kein Termin“: zwei Tage nach dem Original ist derselbe Start', Array(2).fill([NIE, '2022-03-10T17:00:00Z', '2022-03-08T17:00:00Z']))
spaeter('„kein Termin“: eine Sekunde mehr als zwei Tage nach dem Original ist die deutsche Fassung', Array(2).fill([NIE, '2022-03-10T17:00:01Z', '2022-03-08T17:00:00Z']))
bleibt('„kein Termin“: bei einer Folge fehlt der Tag des Originals', [[NIE, '2020-11-18T20:00:00Z', '2020-10-07T13:00:00Z'], [NIE, '2020-11-25T20:00:00Z'], [NIE, '2020-12-02T20:00:00Z', '2020-10-21T13:00:00Z']])
bleibt('„kein Termin“: Auch ein echter Tag wird nur mit dem Tag des Originals ersetzt', [[NIE, '2022-01-08T20:00:00Z', '2021-11-20T15:30:00Z'], ['2021-11-27T14:30:00Z', '2022-01-15T20:00:00Z'], [NIE, '2022-01-22T20:00:00Z', '2021-12-04T15:30:00Z']])
bleibt('Kaguya-sama: Für die Folge mit „kein Termin“ ist nichts gemerkt', [['2022-07-16T01:00:00Z', '2022-09-16T01:00:00Z', '2022-07-16T01:00:00Z'], ['2022-07-23T01:00:00Z'], [NIE]])
bleibt('„kein Termin“: Folge 3 käme vor Folge 2', [[NIE, '2022-01-08T20:00:00Z', '2021-11-20T15:30:00Z'], ['2022-01-22T20:00:00Z'], [NIE, '2022-01-15T20:00:00Z', '2021-12-04T15:30:00Z']])
spaeter('einen Tag nach dem Datum für „kein Termin“ ist es ein Termin', Array(2).fill(['2001-01-03T12:00:00Z', '2021-03-15T17:00:00Z']))
bleibt('Death March: nichts Späteres gemerkt', Array(3).fill(['2019-09-11T16:00:00Z']))
bleibt('gemerkter Tag liegt vor dem gelesenen', Array(2).fill(['2020-11-24T17:00:00Z', '2018-01-10T17:00:00Z']))
bleibt('genau zwei Tage später ist derselbe Start', Array(2).fill(['2020-11-24T17:00:00Z', '2020-11-26T17:00:00Z']))
spaeter('eine Sekunde mehr als zwei Tage ist ein anderer', Array(2).fill(['2020-11-24T17:00:00Z', '2020-11-26T17:00:01Z']))
spaeter('Grenze: Abwurf am 28.05.2021 zählt noch als davor', Array(3).fill(['2021-05-28T16:00:00Z', '2021-08-01T16:00:00Z']))
bleibt('Grenze: Abwurf am 28.05.2021 um 22:30 Uhr UTC ist in Berlin der 29.05.', Array(3).fill(['2021-05-28T22:30:00Z', '2021-08-01T16:00:00Z']))
spaeter('der früheste Tag entscheidet, auch wenn er nicht zuerst steht', [['2021-06-10T16:00:00Z', '2022-01-01T16:00:00Z'], ['2021-04-10T16:00:00Z', '2022-01-02T16:00:00Z'], ['2021-06-11T16:00:00Z', '2022-01-03T16:00:00Z']])
spaeter('Vinland Saga: genau die Hälfte ist zurückdatiert', [['2023-01-09T14:00:00Z', '2023-01-30T14:00:00Z'], ['2023-01-16T14:00:00Z', '2023-02-06T14:00:00Z'], ['2023-04-24T14:00:00Z'], ['2023-05-01T14:00:00Z']])
bleibt('Witch Watch: weniger als die Hälfte, das ist kein zurückdatierter Block', [['2025-08-24T08:30:00Z'], ['2025-08-31T08:30:00Z'], ['2025-09-14T08:30:00Z', '2025-09-21T08:30:00Z'], ['2025-09-21T08:30:00Z']])
bleibt('Detektiv Conan: eine von drei Folgen später eingestellt', [['2021-02-10T17:00:00Z'], ['2021-02-10T17:00:00Z'], ['2021-02-10T17:00:00Z', '2023-12-27T07:59:00Z']])
spaeter('Folgen ohne Tag zählen bei der Hälfte nicht mit und bleiben ohne Tag', [['2020-10-01T16:00:00Z', '2021-03-15T17:00:00Z'], [undefined], [undefined]])
bleibt('Folge ohne gelesenen Tag bekommt keinen gemerkten', [[undefined, '2021-03-15T17:00:00Z'], ['2020-10-01T16:00:00Z']])
bleibt('Lycoris Recoil: Für Folge 3 fehlt der gemerkte Tag, sie käme vor Folge 2', [['2022-07-17T15:00:00Z', '2022-08-06T15:00:00Z'], ['2022-07-24T15:00:00Z', '2022-08-13T15:00:00Z'], ['2022-07-31T15:00:00Z'], ['2022-08-07T15:00:00Z', '2022-08-27T15:00:00Z']])
spaeter('dieselbe Stunde ist nicht nötig: Folge 2 kam am selben Tag eine Stunde vor Folge 1', [[D02, '2021-03-15T17:00:00Z'], [D02, '2021-03-15T16:00:00Z']])
spaeter('ein Rücksprung, den es schon gab, stört nicht', [['2017-04-02T14:30:00Z', '2022-02-08T17:00:00Z'], ['2026-06-13T14:30:00Z'], ['2017-04-16T14:30:00Z', '2022-02-08T17:00:00Z']])

const COMMIT = '0149395d52'
const ADRESSE = `https://github.com/derNamenloseDaniel/anime-kalender-de/blob/${COMMIT}/data/crunchyroll-raw/`
/** Zwei Folgen „kein Termin“, der gemerkte Tag aus der Rohantwort im genannten Commit. */
const PLATZ: Paar[] = [[NIE, '2020-11-18T20:00:00Z', '2020-10-07T13:00:00Z'], [NIE, '2020-11-25T20:00:00Z', '2020-10-14T13:00:00Z']]
const GLEICH: Paar[] = Array(2).fill([NIE, '2022-03-08T17:00:00Z', '2022-03-08T17:00:00Z'])
const quellenVon = (fund: string[]): unknown => {
  const gemerkt = gedaechtnis('GKULISSE4', PLATZ)
  fund.forEach((f, i) => (gemerkt[`GKULISSE4-${i + 1}`]!.fund = f))
  return mitSpaetestenTagen([serie('GKULISSE4', PLATZ.map(([g]) => g))], gemerkt)[0]!.staffeln![0]!.tagQuellen
}
gleich('Fundstelle: dieselbe Datei einmal, zwei Dateien beide, eine Lesung ohne Commit keine', [
  quellenVon([`data/crunchyroll-raw/A.de.json.gz@${COMMIT}`, `data/crunchyroll-raw/A.de.json.gz@${COMMIT}`]),
  quellenVon([`data/crunchyroll-raw/A.de.json.gz@${COMMIT}`, `data/crunchyroll-raw/B.de.json.gz@${COMMIT}`]),
  quellenVon(['gelesen 2026-10-05', 'gelesen 2026-10-05']),
], [[`${ADRESSE}A.de.json.gz`], [`${ADRESSE}A.de.json.gz`, `${ADRESSE}B.de.json.gz`], []])

{
  const reihe: [string, Paar[]][] = [['GKULISSEA', PLATZ], ['GKULISSEB', GLEICH], ['GKULISSEC', [[NIE], [D02]]], ['GKULISSED', [[NIE, D02, '2020-01-01T16:00:00Z'], [NIE, D02]]], ['GKULISSEE', [[NIE, '2022-01-15T20:00:00Z', D02], ['2022-01-08T20:00:00Z']]], ['GKULISSEF', [[D02, '2021-03-15T17:00:00Z']]]]
  const gemerkt = Object.assign({}, ...reihe.map(([id, p]) => gedaechtnis(id, p))) as SpaetesteTage
  const alle = reihe.map(([id, p]) => serie(id, p.map(([g]) => g)))
  /* Zwei ältere Abrufe unter zweiter Adresse: B mit demselben Befund, F noch mit „kein Termin“. Es gilt der jüngste Abruf, ob er vorn oder hinten steht. */
  const [bAlt, fAlt] = [alle[1]!, serie('GKULISSEF', [NIE])].map((s) => ({ ...s, url: `${s.url}-alt`, geprueftAm: '2026-09-07' }))
  const grund = (g: string) => `Datum für „kein Termin“, ${g}`
  gleich('Bericht: jeder Block mit „kein Termin“ einmal, jeder Verwurf mit seinem Grund', platzhalterBericht([fAlt!, ...alle, bAlt!, { url: 'https://www.crunchyroll.com/de/leer', seriesId: 'GKULISSEG', geprueftAm: '2026-12-21' }], gemerkt), {
    ersetzt: ['Block GKULISSEA'],
    verworfen: [
      { grund: grund('gemerkter Tag ist der des Originals'), serie: alle[1]!.url, zahl: 'Block GKULISSEB' },
      { grund: grund('kein früherer Tag gemerkt'), serie: alle[2]!.url, zahl: 'Block GKULISSEC' },
      { grund: grund('Tag des Originals nicht gemerkt'), serie: alle[3]!.url, zahl: 'Block GKULISSED' },
      { grund: grund('Folgentage laufen rückwärts'), serie: alle[4]!.url, zahl: 'Block GKULISSEE' },
    ],
  })
}

const { ausgelassen, messeRhythmus } = await import('./lib/crunchyroll-termine.ts')
gleich('der Takt, an dem die Regel hängt: zwei Wochen, ein Tag, zwei Blöcke im Abstand von sechs Wochen', [['2021-10-08', '2021-10-15', '2021-10-22'], ['2021-10-21', '2021-10-21'], ['2021-10-21', '2021-12-02']].map((t) => messeRhythmus(t)), ['weekly', 'batch', 'batch'])

console.log('\nTeil 2: was gemerkt wird')
const [A, B, C] = ['GKULISSE5-1', 'GKULISSE5-2', 'GKULISSE5-3']
const eintrag = (verfuegbarAb: string, fund: string) => ({ seriesId: 'GKULISSE5', verfuegbarAb, fund })
/** Ein Lauf: voriger Stand vom 05.10., gelesen am 12.10.; abgelegt wird das Gelesene, wenn nichts anderes dasteht. */
function lauf(gemerkt: SpaetesteTage, vorher: (string | undefined)[] | undefined, gelesen: (string | undefined)[], abgelegt = gelesen): { neu: number; gemerkt: SpaetesteTage } {
  const neu = merkeSpaetereTage(gemerkt, 'GKULISSE5', { vorher: vorher && serie('GKULISSE5', vorher, '2026-10-05'), gelesen: serie('GKULISSE5', gelesen, '2026-10-12'), abgelegt: serie('GKULISSE5', abgelegt, '2026-10-12') })
  return { neu, gemerkt }
}
const D15 = '2021-03-15T17:00:00Z'
gleich('zwei Folgen zurückdatiert: beide gemerkt, die unveränderte nicht', lauf({}, [D15, D02, D15], [D02, D02, D02]), { neu: 2, gemerkt: { [A]: eintrag(D15, 'gelesen 2026-10-05'), [C]: eintrag(D15, 'gelesen 2026-10-05') } })
gleich('Cautious Hero: Tag ohne Uhrzeit gelesen, abgelegt bleibt der alte frühere: der gelesene ist gemerkt', lauf({}, Array(2).fill('2022-03-01T13:00:00Z'), Array(2).fill('2022-06-02T06:59:00Z'), Array(2).fill('2022-03-01T13:00:00Z')).gemerkt, { [A]: eintrag('2022-06-02T06:59:00Z', 'gelesen 2026-10-12'), [B]: eintrag('2022-06-02T06:59:00Z', 'gelesen 2026-10-12') })
gleich('gemerkter Tag bleibt, wenn die Folge später nur auf einen früheren fällt', lauf({ [A]: eintrag('2022-11-17T17:00:00Z', 'alt') }, [D15, D15], [D02, D15]), { neu: 0, gemerkt: { [A]: eintrag('2022-11-17T17:00:00Z', 'alt') } })
gleich('ein noch späterer Tag löst den gemerkten ab', lauf({ [A]: eintrag('2020-12-01T17:00:00Z', 'alt') }, [D15], [D02]), { neu: 1, gemerkt: { [A]: eintrag(D15, 'gelesen 2026-10-05') } })
gleich('derselbe Start ohne Uhrzeit löst den gemerkten nicht ab', lauf({ [A]: eintrag('2021-03-15T17:00:00Z', 'alt') }, ['2021-03-16T06:59:00Z'], [D02]), { neu: 0, gemerkt: { [A]: eintrag(D15, 'alt') } })
gleich('nichts gemerkt, wo die Folge später geworden oder gleich geblieben ist', lauf({}, [D02, D15], [D15, D15]), { neu: 0, gemerkt: {} })
gleich('Neueinstellung: Ein Tag nach dem 22.08.2026 wird nicht gemerkt, der 22.08. noch', lauf({}, ['2026-08-23T10:00:00Z', '2026-11-01T10:00:00Z', '2026-08-22T10:00:00Z'], [D02, D02, D02]), { neu: 1, gemerkt: { [C]: eintrag('2026-08-22T10:00:00Z', 'gelesen 2026-10-05') } })
gleich('erste Lesung und Folge ohne Tag: nichts zu merken', [lauf({}, undefined, [D02, D02]).neu, lauf({}, [D15, undefined], [undefined, D02]).neu], [0, 0])

console.log('\nTeil 3: die Aufrufer')
async function adressweg(): Promise<void> {
  const { bearbeiteAdresse } = await import('./lib/cr-dub-adresse.ts')
  const nichts = () => {}
  const fahre = async (gelesen: CrSerie, vorher: CrSerie): Promise<SpaetesteTage> => {
    const spaeteste: SpaetesteTage = {}
    const url = vorher.url
    await bearbeiteAdresse(0, url, { bestand: new Map([[url, vorher]]), kennungen: { adressen: {} }, jeSerie: new Map([[vorher.seriesId!, gelesen]]), neuFolgen: new Map(), spaeteste, melden: nichts, melde: nichts, sichern: nichts, kennungenSichern: nichts } as unknown as AdressKontext)
    return spaeteste
  }
  const vorher = serie('GKULISSE6', [D15, D15], '2026-10-05')
  gleich('Adressweg des Abrufs merkt beide zurückdatierten Folgen', Object.values(await fahre(serie('GKULISSE6', [D02, D02]), vorher)).map((e) => [e.seriesId, e.verfuegbarAb, e.fund]), Array(2).fill(['GKULISSE6', D15, 'gelesen 2026-10-05']))
  const ohneUhrzeit = '2022-06-02T06:59:00Z'
  gleich('Adressweg: Hält die Ablage den alten Tag gegen einen ohne Uhrzeit, ist der neue gemerkt', Object.values(await fahre(serie('GKULISSE6', [ohneUhrzeit, ohneUhrzeit]), vorher)).map((e) => [e.verfuegbarAb, e.fund]), Array(2).fill([ohneUhrzeit, 'gelesen 2026-12-21']))
  gleich('Fehlersatz: der gute Stand bleibt, nichts zu merken', await fahre({ url: vorher.url, geprueftAm: '2026-12-21', fehler: 'stumm' }, vorher), {})
}

/** Die Synchro-Phase liest Bestand und Gedächtnis aus der Kulisse; der Termin entsteht am gemerkten Tag. */
async function synchroPhase(): Promise<void> {
  const { ladeCrDub, pruefeSynchroJePlattform } = await import('./bau/09-synchro.ts')
  const BURN: Paar[] = Array(3).fill([D02, D15])
  const KABANERI: Paar[] = Array(2).fill(['2019-11-01T22:00:00Z', '2022-11-17T17:00:00Z'])
  const reihe = [['GKULISSE7', BURN], ['GKULISSE8', KABANERI], ['GKULISSEP', PLATZ], ['GKULISSEQ', GLEICH], ['GKULISSER', PLATZ], ['GKULISSES', [[NIE], [D02]] as Paar[]], ['GKULISSET', GLEICH]] as const
  gleich('ohne Datei ist das Gedächtnis leer', ladeSpaetesteTage(), {})
  gleich('ohne Bestand von Crunchyroll läuft der Bau mit einem leeren', ladeCrDub(new Map()), { scrapedAt: '', serien: [] })
  writeFileSync(join(wurzel, 'data/crunchyroll-dub.json'), JSON.stringify({ scrapedAt: '2026-12-21T05:00:00Z', serien: reihe.map(([id, p]) => serie(id, p.map(([g]) => g))) }))
  const gemerkt = Object.assign({}, ...reihe.map(([id, p]) => gedaechtnis(id, p, `data/crunchyroll-raw/${id}.de.json.gz@${COMMIT}`))) as SpaetesteTage
  sichereSpaetesteTage(gemerkt)
  gleich('geschrieben und wieder gelesen ist dasselbe', ladeSpaetesteTage(), gemerkt)
  /* Auf die letzte Serie (GKULISSET) zeigt kein Titel: Ihr fehlender Termin fehlt niemandem. */
  const titles = new Map(reihe.slice(0, -1).map(([id, p], i) => [900301 + i, { id: 900301 + i, slug: `kulisse-${id}`, titleEn: `Kulisse ${id}`, format: 'ONA', episodes: p.length, jpYear: 2016, streams: [{ platform: 'crunchyroll', url: `https://www.crunchyroll.com/de/series/${id}/kulisse`, zugang: 'abo', dub: true }], watchLinks: [], keywords: [], genres: [] } as unknown as Title]))
  const releases: Release[] = []
  const zeilen: string[] = []
  const echtesLog = console.log
  console.log = (...teile: unknown[]) => void zeilen.push(teile.join(' '))
  pruefeSynchroJePlattform({ releases, titles, crBySeriesId: new Map(), tmdbMehrdeutig: new Set(), tmdbTitles: {}, tvJeTmdb: new Set(), toteAdressen: new Set(), anisearch: {}, verweiseEntfernt: [], katalogEintraege: [], adnKatalog: { shows: [] } as never, adnVerweiseErgaenzt: 0, vorherTitles: [], schreibWurzel: wurzel, handbelege: [] as never })
  console.log = echtesLog
  gleich('Synchro-Phase: Der Lauf nennt ersetzte und verworfene Blöcke mit Zahl, Name und Grund', zeilen.filter((z) => z.includes('Crunchyroll-Blöcke')), [
    '[pipeline] 2 Crunchyroll-Blöcke mit dem Datum für „kein Termin“ haben ihren gemerkten Tag: Block GKULISSEP, Block GKULISSER',
    '[pipeline] 2 Crunchyroll-Blöcke bleiben ohne Tag: Block GKULISSEQ (Datum für „kein Termin“, gemerkter Tag ist der des Originals); Block GKULISSES (Datum für „kein Termin“, kein früherer Tag gemerkt)',
  ])
  gleich('Synchro-Phase des Baus: Termine am gemerkten Tag, keiner für den Tag des Originals', releases.map((r) => [r.titleId, r.schedule.firstEpisodeDate]), [[900301, '2021-03-15'], [900302, '2022-11-17'], [900303, '2020-11-18'], [900305, '2020-11-18']])
  gleich('Synchro-Phase: Woher der Tag für „kein Termin“ kommt, steht in den Quellen', releases.map((r) => r.sources.slice(1)), [[], [], [`${ADRESSE}GKULISSEP.de.json.gz`], [`${ADRESSE}GKULISSER.de.json.gz`]])
  gleich('Synchro-Phase: Die verworfenen Blöcke stehen bei den ausgelassenen Terminen', ausgelassen.filter((a) => a.grund.startsWith('Datum für')).map((a) => a.zahl), ['Block GKULISSEQ', 'Block GKULISSES'])
  const vorher = ausgelassen.length
  gleich('ohne Titel wird nichts gemeldet, Bestand und Tag des Abrufs bleiben', [ladeCrDub(new Map()).scrapedAt, ladeCrDub(new Map()).serien.length, ausgelassen.length - vorher], ['2026-12-21T05:00:00Z', 7, 0])
}

/** Ein Sammeldatum, das der gemerkte Wochentakt ablöst, behält seine Quelle und bekommt die Fundstelle dazu; der Beleg der Uhrzeit steht dahinter. */
async function sammeldatum(): Promise<void> {
  const { legeTermineAn } = await import('./bau/09-4-4-termine.ts')
  const alt = { slug: 'kulisse', titleId: 900501, platform: 'crunchyroll', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-04-04', lastEpisodeDate: '2026-04-04' }, sources: ['https://example.org/alt'] } as unknown as Release
  const termin = { titleId: 900501, firstEpisodeDate: '2020-11-18', lastEpisodeDate: '2020-11-25', episodeCount: 2, rhythmus: 'weekly' as const, blockName: 'Block', datiert: 2, beobachtet: {}, tagQuellen: [`${ADRESSE}A.de.json.gz`], zeitQuelle: 'https://example.org/woche' }
  const releases = [alt]
  const titles = new Map([900501, 900502].map((id) => [id, { id, titleEn: 'Kulisse', streams: [{ platform: 'crunchyroll', url: 'https://example.org/serie' }] } as unknown as Title]))
  legeTermineAn([termin, { ...termin, titleId: 900502 }], { titles, anisearch: {}, releases })
  gleich('Sammeldatum abgelöst: Tag, alte Quelle, Fundstelle, Beleg der Uhrzeit', [alt.schedule.firstEpisodeDate, alt.sources], ['2020-11-18', ['https://example.org/alt', `${ADRESSE}A.de.json.gz`, 'https://example.org/woche']])
  gleich('neuer Termin: Seite, Fundstelle, Beleg der Uhrzeit', releases[1]?.sources, ['https://example.org/serie', `${ADRESSE}A.de.json.gz`, 'https://example.org/woche'])
}

/** Der ganze Abruf als Prozess: `fetch` antwortet wie Crunchyrolls CMS, geschrieben werden Bestand und Gedächtnis. */
function abrufLauf(): void {
  const ordner = mkdtempSync(join(tmpdir(), 'cr-spaetester-lauf-'))
  mkdirSync(join(ordner, 'data'))
  mkdirSync(join(ordner, 'public/data'), { recursive: true })
  /* Weit vor jeder Wiedervorlage, damit der Lauf die Serie an jedem Tag neu liest. */
  const alt = serie('GKULISSE9', [D15, D15], '2026-01-05')
  const lies = (name: string) => JSON.parse(readFileSync(join(ordner, 'data', name), 'utf8'))
  writeFileSync(join(ordner, 'public/data/titles.json'), JSON.stringify([{ id: 900401, streams: [{ platform: 'crunchyroll', url: alt.url }] }]))
  writeFileSync(join(ordner, 'data/crunchyroll-dub.json'), JSON.stringify({ scrapedAt: '', serien: [alt] }))
  const fremd = { seriesId: 'GFREMD', verfuegbarAb: D15, fund: 'schon da' }
  writeFileSync(join(ordner, 'data/cr-spaetester-termin.json'), JSON.stringify({ folgen: { 'GFREMD-1': fremd } }))
  const fassung = (n: number) => [{ audio_locale: 'ja-JP', guid: `J${n}`, original: true }, { audio_locale: 'de-DE', guid: `GKULISSE9-${n}` }]
  const antworten = {
    seasons: [{ id: 'S1', title: 'Block', season_number: 1, versions: fassung(0) }],
    episodes: [1, 2].map((n) => ({ id: `J${n}`, episode_number: n, sequence_number: n, versions: fassung(n) })),
    objects: [1, 2].map((n) => ({ id: `GKULISSE9-${n}`, episode_metadata: { audio_locale: 'de-DE', premium_available_date: D02 } })),
  }
  const attrappe = join(ordner, 'fetch.mjs')
  writeFileSync(attrappe, `const a = ${JSON.stringify(antworten)}\nglobalThis.fetch = async (u) => new Response(JSON.stringify({ items: a[/\\/(seasons|episodes|objects)/.exec(new URL(u).pathname)[1]] }))\n`)
  const zugang = JSON.stringify({ land: 'DE', bucket: '/DE/M2/-', policy: 'p', signature: 's', key_pair_id: 'k', gueltig_bis: '2999-01-01T00:00:00Z' })
  const skript = fileURLToPath(new URL('./scrape-crunchyroll-dub.ts', import.meta.url))
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--import', pathToFileURL(attrappe).href, skript, '--pause', '0'], { encoding: 'utf8', timeout: 15_000, windowsHide: true, env: { ...process.env, AK_ROOT: ordner, CR_ZUGANG: zugang } })
  gleich('Abruflauf: endet mit 0', r.status, 0)
  if (r.status) console.error(r.stdout + r.stderr)
  gleich('Abruflauf: das Protokoll nennt die zurückdatierten Folgen', r.stdout.includes('2 deutsche Folgen von GKULISSE9 stehen jetzt früher'), true)
  const roh = readFileSync(join(ordner, 'data', 'cr-spaetester-termin.json'), 'utf8')
  gleich('Abruflauf: ein Feld je Zeile, sonst ändert jeder neue Fund die ganze Datei', roh, JSON.stringify(JSON.parse(roh), null, 2))
  gleich('Abruflauf: der Bestand trägt, was Crunchyroll heute sagt', tageVon(lies('crunchyroll-dub.json').serien[0]), [D02, D02])
  gleich('Abruflauf: das Gedächtnis trägt beide Folgen und behält den Eintrag, der schon da war', lies('cr-spaetester-termin.json'), { folgen: { 'GFREMD-1': fremd, ...Object.fromEntries([1, 2].map((n) => [`GKULISSE9-${n}`, { seriesId: 'GKULISSE9', verfuegbarAb: D15, fund: 'gelesen 2026-01-05' }])) } })
  rmSync(ordner, { recursive: true, force: true })
}

await adressweg()
await synchroPhase()
await sammeldatum()
abrufLauf()
rmSync(wurzel, { recursive: true, force: true })
console.log(fehler ? `\n${fehler} von ${faelle} Fällen verletzt` : `\ncheck-cr-spaetester-termin: ${faelle} Fälle ok`)
process.exit(fehler ? 1 : 0)
