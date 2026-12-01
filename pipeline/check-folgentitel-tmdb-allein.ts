/**
 * Zusicherungen zu `tmdbAlleinStaffel` (Auftrag folgentitel-tmdb-0112): Eine TMDB-Serie, die nur einem unserer Titel gehört und genau eine
 * Staffel mit unserer Folgenzahl hat, liefert die deutschen Titel auch bei Untertitel im Namen oder weit abweichendem Beginnjahr
 * (Yosuga no Sora, Regina Regenbogen). Sonst bleibt alles wie in `tmdbFolgentitel`.
 * Aufruf: `npm run check:logic`.
 */
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import { mitFremdTiteln, type TitelQuellen } from './bau/folgentitel-stufen.ts'
import { alleinInhaber, tmdbAlleinStaffel } from './bau/folgentitel-tmdb-allein.ts'
import type { TmdbFolge } from './bau/folgentitel-tmdb.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ID = 900021
const serie = (extra: object = {}) => ({ id: ID, format: 'TV', jpYear: 1990, episodes: 8, streams: [], titleDe: 'Beispielreihe', titleRomaji: 'Beispielreihe', ...extra }) as unknown as Title
const staffel = (s: number, n: number, start: string, titel = (i: number) => `A${s}-${i}`): TmdbFolge[] =>
  Array.from({ length: n }, (_, i) => ({ s, e: i + 1, titel: titel(i + 1), en: `English ${s}-${i + 1}`, datum: i === 0 ? start : `${start.slice(0, 4)}-12-31` }))
const quellen = (folgen: TmdbFolge[], allein = true, nameDe = 'Beispielreihe'): TitelQuellen => ({
  crSerien: new Map(),
  tmdbFolgen: { [ID]: { folgen, nameDe } },
  tmdbNamen: { [ID]: { nameDe } },
  tmdbAllein: allein ? new Set([ID]) : undefined,
  kitsu: {},
  rtlplus: {},
  hand: {},
})
const direkt = (t: Title, folgen: TmdbFolge[], vorhanden = new Map<number, string>(), nameDe = 'Beispielreihe', nummern = [1, 2, 3, 4, 5, 6, 7, 8]) =>
  tmdbAlleinStaffel(t, undefined, { folgen, nameDe }, nummern, vorhanden)
const benannt = (f: { de?: string }[] | undefined) => f?.filter((x) => x.de).length

console.log('\nBeginnjahr weicht ab, Serie gehört allein diesem Titel')
for (const [start, was] of [['1984-12-13', '6 Jahre früher (Regina Regenbogen)'], ['1994-10-01', '4 Jahre später']] as const) {
  pruefe(`${was}: alle 8 Titel`, benannt(mitFremdTiteln(serie(), undefined, quellen(staffel(1, 8, start)))) === 8)
  pruefe(`${was}: ohne Alleininhaber nichts (wie bisher)`, mitFremdTiteln(serie(), undefined, quellen(staffel(1, 8, start), false)) === undefined)
}
pruefe('ein Jahr Abstand gibt schon `tmdbFolgentitel`, die Stufe ändert nichts daran', benannt(mitFremdTiteln(serie(), undefined, quellen(staffel(1, 8, '1991-04-01'), false))) === 8)

console.log('\nUntertitel im eigenen Namen')
for (const zusatz of ['Beispielreihe: Der lange Untertitel', 'Beispielreihe：Der lange Untertitel']) {
  const t = serie({ titleDe: zusatz, titleRomaji: zusatz })
  pruefe(`„${zusatz}“ gegen TMDB „Beispielreihe“, Jahr gleich: Titel`, benannt(mitFremdTiteln(t, undefined, quellen(staffel(1, 8, '1990-04-01')))) === 8)
  pruefe(`„${zusatz}“ ohne Alleininhaber: nichts`, mitFremdTiteln(t, undefined, quellen(staffel(1, 8, '1990-04-01'), false)) === undefined)
}
pruefe('anderer Name vor dem Doppelpunkt: nichts', mitFremdTiteln(serie({ titleDe: 'Andere Reihe: Teil', titleRomaji: 'Andere Reihe: Teil' }), undefined, quellen(staffel(1, 8, '1990-04-01'))) === undefined)

console.log('\nAlleininhaber')
pruefe('zwei Titel an einer TMDB-Serie: keiner ist Alleininhaber', alleinInhaber({ 1: { tmdbId: 5 }, 2: { tmdbId: 5 } }).size === 0)
const gemischt = alleinInhaber({ 1: { tmdbId: 5 }, 2: { tmdbId: 5 }, 3: { tmdbId: 6 }, 4: {}, 5: { tmdbId: 7 } })
pruefe('eigene Serie: Alleininhaber; Titel ohne Kennung nie', [...gemischt].sort().join() === '3,5', [...gemischt])

console.log('\nWas die Regel nicht lockert')
const fs8 = staffel(1, 8, '1984-12-13')
pruefe('zwei TMDB-Staffeln (eine davon mit unserer Folgenzahl): nichts', direkt(serie(), [...fs8, ...staffel(2, 8, '1985-12-13')]) === undefined)
pruefe('TMDB-Staffel mit 7 statt 8 Folgen: nichts', direkt(serie(), staffel(1, 7, '1984-12-13')) === undefined)
pruefe('TMDB-Staffel mit 9 statt 8 Folgen: nichts', direkt(serie(), staffel(1, 9, '1984-12-13')) === undefined)
pruefe('Nummernlücke (Folge 4 fehlt): nichts', direkt(serie(), fs8.filter((f) => f.e !== 4)) === undefined)
pruefe('anderer Seriennamen bei TMDB: nichts', direkt(serie(), fs8, undefined, 'Etwas ganz anderes') === undefined)
const mitDoppelpunkt = serie({ titleDe: 'Beispielreihe: Der lange Untertitel', titleRomaji: 'Beispielreihe: Der lange Untertitel' })
pruefe('TMDB führt den Untertitel selbst im Namen: voller Name gleicht', direkt(mitDoppelpunkt, fs8, undefined, 'Beispielreihe: Der lange Untertitel')?.size === 8)
pruefe('ohne TMDB-Eintrag: nichts, kein Absturz', tmdbAlleinStaffel(serie(), 'Beispielreihe', undefined, [1, 2, 3, 4, 5, 6, 7, 8], new Map()) === undefined)
pruefe('TMDB-Eintrag ohne Folgen: nichts, kein Absturz', tmdbAlleinStaffel(serie(), 'Beispielreihe', { nameDe: 'Beispielreihe' }, [1, 2, 3, 4, 5, 6, 7, 8], new Map()) === undefined)
pruefe('OVA: nichts', direkt(serie({ format: 'OVA' }), fs8) === undefined)
pruefe('unter sechs Folgen: nichts', direkt(serie({ episodes: 5 }), staffel(1, 5, '1984-12-13')) === undefined)
pruefe('genau sechs Folgen (Grenze): Titel', direkt(serie({ episodes: 6 }), staffel(1, 6, '1984-12-13'))?.size === 6)
pruefe('nur die gefragten Nummern kommen (1 bis 6 von 8)', direkt(serie(), fs8, undefined, 'Beispielreihe', [1, 2, 3, 4, 5, 6])?.size === 6)
pruefe('nur Platzhalter („Folge N“) bei TMDB: nichts', direkt(serie(), staffel(1, 8, '1984-12-13', (i) => `Folge ${i}`)) === undefined)
pruefe('TMDB-Titel gleich dem englischen: nichts', direkt(serie(), fs8.map((f) => ({ ...f, titel: f.en as string }))) === undefined)
pruefe('ein einzelner Titel ohne Übersetzung bleibt ohne Titel, die übrigen kommen', direkt(serie(), fs8.map((f) => (f.e === 3 ? { ...f, titel: f.en as string } : f)))?.size === 7)

console.log('\nGegenprobe der Nummern')
const stimmt = new Map([[1, 'A1-1'], [2, 'A1-2'], [3, 'A1-3']])
const verschoben = new Map([[1, 'A1-2'], [2, 'A1-3'], [3, 'A1-4']])
pruefe('vorhandene Titel stimmen mit TMDB überein: alle 8', direkt(serie(), fs8, stimmt)?.size === 8)
pruefe('vorhandene Titel stehen bei TMDB eine Nummer weiter (verschoben): nichts', direkt(serie(), fs8, verschoben) === undefined)
const fremdeUebersetzung = new Map([[1, 'Ganz anders'], [2, 'Noch anders'], [3, 'A1-3']])
pruefe('weniger als die Hälfte der vorhandenen Titel gleicht TMDB (andere Übersetzung, Bobobo-bo): nichts', direkt(serie(), fs8, fremdeUebersetzung) === undefined)
pruefe('genau die Hälfte gleicht, keiner steht woanders: Titel', direkt(serie(), fs8, new Map([[1, 'A1-1'], [2, 'Ganz anders']]))?.size === 8)
const verlauf = (daten: (string | null)[]) => fs8.map((f, i) => ({ ...f, datum: daten[i] }))
const tage = ['1984-12-13', '1984-12-20', '1984-12-27', '1985-01-03', '1985-01-10', '1985-01-17', '1985-01-24', '1985-01-31']
pruefe('ohne vorhandene Titel: Sendedaten steigen mit der Nummer: Titel', direkt(serie(), verlauf(tage))?.size === 8)
pruefe('ohne vorhandene Titel: Sendedaten fallen irgendwo: nichts', direkt(serie(), verlauf([...tage.slice(0, 4), '1984-01-01', ...tage.slice(5)])) === undefined)
pruefe('ohne vorhandene Titel: letzte Folge ohne Datum: nichts', direkt(serie(), verlauf([...tage.slice(0, 7), null])) === undefined)
pruefe('ohne vorhandene Titel: erste Folge ohne Datum: nichts', direkt(serie(), verlauf([null, ...tage.slice(1)])) === undefined)
pruefe('ohne vorhandene Titel: gar kein Sendedatum (noch nicht ausgestrahlt): nichts', direkt(serie(), verlauf(tage.map(() => null))) === undefined)
pruefe('mit vorhandenen Titeln zählt das Sendedatum nicht', direkt(serie(), verlauf([...tage.slice(0, 4), '1984-01-01', ...tage.slice(5)]), stimmt)?.size === 8)

console.log('\nVorhandenes bleibt')
const mitDrei = [1, 2, 3].map((nr) => ({ nr, de: `A1-${nr} Langfassung` as string | undefined })).concat([4, 5, 6, 7, 8].map((nr) => ({ nr, de: undefined })))
const r = mitFremdTiteln(serie(), mitDrei, quellen(staffel(1, 8, '1984-12-13')))
pruefe('aniSearch-Titel bleiben, TMDB füllt die Lücke', r?.[0].de === 'A1-1 Langfassung' && r?.[2].de === 'A1-3 Langfassung' && r?.[3].de === 'A1-4' && benannt(r) === 8, r?.map((x) => x.de))

const zeilen = (titel: (string | undefined)[]) => titel.map((de, i) => ({ nr: i + 1, ...(de ? { de } : {}) }))
const ohneLuecke = mitFremdTiteln(serie(), zeilen(['A1-2', 'A1-3', 'A1-4', undefined, undefined, undefined, undefined, undefined]), quellen(staffel(1, 8, '1984-12-13')))
pruefe('vorhandene Titel stehen bei TMDB eine Nummer weiter: die Stufe füllt nichts', benannt(ohneLuecke) === 3, ohneLuecke?.map((x) => x.de))
const kurz = mitFremdTiteln(serie(), zeilen(['A1-1', 'A1-2', 'A1-3', 'A1-4', 'A1-5']), quellen(staffel(1, 8, '1984-12-13')))
pruefe('Liste kürzer als die Folgenzahl (5 von 8): TMDB liefert 6 bis 8 nach', benannt(kurz) === 8 && kurz?.length === 8, kurz?.map((x) => x.de))

console.log('\nVerdrahtung im Bau (`ladeTitelQuellen`, Kulisse als `AK_ROOT`)')
const wurzel = mkdtempSync(join(tmpdir(), 'tmdb-allein-'))
mkdirSync(join(wurzel, 'data'))
writeFileSync(join(wurzel, 'data', 'tmdb-titles.json'), JSON.stringify({ 900021: { tmdbId: 77 }, 900022: { tmdbId: 78 }, 900023: { tmdbId: 78 }, 900024: {}, 900025: { tmdbId: 79 } }))
const kind = execFileSync(process.execPath, ['--import', 'tsx', '--eval', "import('./pipeline/bau/folgentitel-stufen.ts').then((m) => console.log(JSON.stringify([...(m.ladeTitelQuellen().tmdbAllein ?? [])])))"], {
  env: { ...process.env, AK_ROOT: wurzel },
  encoding: 'utf8',
  timeout: 60_000,
})
rmSync(wurzel, { recursive: true, force: true })
pruefe('der Bau trägt die Alleininhaber in die Quellen ein', kind.trim() === '[900021,900025]', kind.trim())

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\ncheck-folgentitel-tmdb-allein: alle Zusicherungen erfüllt')
