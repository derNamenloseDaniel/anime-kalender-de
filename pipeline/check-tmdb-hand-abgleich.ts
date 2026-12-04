/**
 * Abgleich der TMDB-Handzuordnungen gegen AniList (`lib/tmdb-hand-abgleich.ts`, CLI `tools/tmdb-hand-abgleich.ts`): reine Funktionen
 * mit Fixtures (Kennungen ab 900000), dazu der Bericht des CLI. Läuft in `check:logic`.
 */
import { bericht } from '../tools/tmdb-hand-abgleich.ts'
import { datumAbweichung, gleicheAb, nameGleich, tmdbStarts, type Eingabe } from './lib/tmdb-hand-abgleich.ts'

let verletzt = 0
let faelle = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  faelle++
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const folge = (s: number, e: number, datum: string | null) => ({ s, e, datum })
const gut: Eingabe = {
  eintraege: [{ anilistId: 900001, tmdbId: 5 }],
  anilist: { 900001: { title: { romaji: 'Dragon Ball Z' }, episodes: 2, startDate: { year: 2020, month: 4, day: 10 } } },
  tmdbTitel: { 900001: { nameDe: 'Dragonball Z' } },
  tmdbFolgen: { 900001: { tmdbId: 5, folgen: [folge(0, 1, '2019-01-01'), folge(1, 1, '2020-04-12'), folge(1, 2, '2020-04-19'), folge(2, 1, '2021-04-01')] } },
}
const mit = (teil: Partial<Eingabe>): Eingabe => ({ ...gut, ...teil })

console.log('\nTMDB-Handabgleich: Namen')
pruefe('Schreibweise ohne Leerzeichen gleich', nameGleich('Dragon Ball Z', 'Dragonball Z'))
pruefe('Teilstring ab 4 Zeichen gleich', nameGleich('Kakegurui', 'Kakegurui xx'))
pruefe('Teilstring unter 4 Zeichen nicht gleich', !nameGleich('Ore', 'Ore no Imouto'))
pruefe('leer ist nie gleich', !nameGleich('', 'x'))
pruefe('japanischer Name vergleichbar', nameGleich('ドラゴンボール超', 'ドラゴンボール超 ビルス'))

console.log('\nTMDB-Handabgleich: Datum')
pruefe('Jahr ±1 gilt', !datumAbweichung('2020', '2021-01-05') && datumAbweichung('2020', '2022-01-05'))
pruefe('Monat gleich/anders', !datumAbweichung('2020-04', '2020-04-30') && datumAbweichung('2020-04', '2020-05-01'))
pruefe('31 Tage ok, 32 Tage Abweichung', !datumAbweichung('2020-04-10', '2020-05-11') && datumAbweichung('2020-04-10', '2020-05-12'))
pruefe('Staffelstarts: Staffel 0 und Datumslose zählen nicht, sortiert', JSON.stringify(tmdbStarts([folge(2, 1, '2021-01-01'), folge(0, 1, '2000-01-01'), folge(1, 2, '2020-02-01'), folge(1, 1, '2020-01-01'), folge(3, 1, null)])) === '["2020-01-01","2021-01-01"]')

console.log('\nTMDB-Handabgleich: Abgleich')
{
  const b = gleicheAb(gut)
  pruefe('passender Eintrag: keine Abweichung, je Feld eins geprüft', b.abweichungen.length === 0 && b.geprueft.Name === 1 && b.geprueft.Startdatum === 1 && b.geprueft.Folgenzahl === 1, b)
}
{
  const b = gleicheAb(mit({ tmdbTitel: { 900001: { nameDe: 'Ganz Anders' } } }))
  pruefe('Name abweichend mit beiden Werten', b.abweichungen.length === 1 && b.abweichungen[0]!.feld === 'Name' && b.abweichungen[0]!.tmdb === 'Ganz Anders' && b.abweichungen[0]!.anilist === 'Dragon Ball Z', b.abweichungen)
}
{
  const b = gleicheAb(mit({ anilist: { 900001: { title: { romaji: 'Dragon Ball Z' }, episodes: 2, startDate: { year: 2015, month: 4, day: 10 } } } }))
  pruefe('Start vor allen Staffelstarts: Abweichung', b.abweichungen.length === 1 && b.abweichungen[0]!.feld === 'Startdatum' && b.abweichungen[0]!.anilist === '2015-04-10', b.abweichungen)
}
{
  const b = gleicheAb(mit({ anilist: { 900001: { title: { romaji: 'Dragon Ball Z' }, episodes: 2, startDate: { year: 2021, month: 4, day: 2 } } } }))
  pruefe('Start passt zu Staffel 2: keine Abweichung', b.abweichungen.length === 0, b.abweichungen)
}
{
  const b = gleicheAb(mit({ anilist: { 900001: { title: { romaji: 'Dragon Ball Z' }, episodes: 7, startDate: { year: 2020, month: 4, day: 10 } } } }))
  pruefe('Folgenzahl weder Summe noch Staffel: Abweichung mit Zahlen', b.abweichungen.length === 1 && b.abweichungen[0]!.feld === 'Folgenzahl' && b.abweichungen[0]!.anilist === '7' && b.abweichungen[0]!.tmdb.startsWith('3 '), b.abweichungen)
}
{
  const b = gleicheAb(mit({ anilist: { 900001: { title: { romaji: 'Dragon Ball Z' }, episodes: 1, startDate: { year: 2020, month: 4, day: 10 } } } }))
  pruefe('Folgenzahl gleich einer Staffel (1 von 2+1): keine Abweichung', b.abweichungen.length === 0, b.abweichungen)
}
{
  const b = gleicheAb(mit({ tmdbFolgen: { 900001: { tmdbId: 99, folgen: [folge(1, 1, '1990-01-01')] } } }))
  pruefe('Folgen einer anderen TMDB-Kennung zählen nicht: unprüfbar statt Abweichung', b.abweichungen.length === 0 && b.unpruefbar.Startdatum === 1 && b.unpruefbar.Folgenzahl === 1, b)
}
{
  const b = gleicheAb(mit({ eintraege: [{ anilistId: 900001, ohne: true }, { anilistId: 900002, tmdbId: 6 }] }))
  pruefe('ohne-Zeile und Titel ohne AniList-Daten sind gezählt, nicht geprüft', b.ohneEintrag[0] === 900001 && b.ohneAnilist[0] === 900002 && b.geprueft.Name === 0, b)
}
{
  const b = gleicheAb(mit({ anilist: { 900001: { title: { romaji: 'Dragon Ball Z' }, episodes: null, startDate: {} } } }))
  pruefe('Fehlende AniList-Zahl und -Datum: unprüfbar, keine Abweichung', b.abweichungen.length === 0 && b.unpruefbar.Folgenzahl === 1 && b.unpruefbar.Startdatum === 1, b)
}

console.log('\nTMDB-Handabgleich: Bericht')
{
  const z = bericht(gleicheAb(mit({ tmdbTitel: { 900001: { nameDe: 'Ganz Anders' } } })))
  pruefe('Bericht nennt Titel, Feld und beide Werte in einer Zeile', z.some((l) => l.includes('900001 Dragon Ball Z') && l.includes('| Name |') && l.includes('AniList: Dragon Ball Z') && l.includes('TMDB: Ganz Anders')), z)
  pruefe('Bericht nennt Zahl der Abweichungen', z[0] === '1 Abweichung(en)', z[0])
}

console.log(`\nTMDB-Handabgleich: ${faelle} Fälle, ${verletzt} verletzt`)
process.exit(verletzt ? 1 : 0)
