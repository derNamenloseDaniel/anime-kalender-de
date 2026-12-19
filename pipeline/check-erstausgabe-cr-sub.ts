/**
 * aniSearchs deutsches Datum „Crunchyroll, synchronisiert“ ist vor dem Express-Dub (29.05.2021) der Sub-Tag, nicht der Synchro-Start
 * (`uebernehmeAnisearchErstausgabe`, N-709, 19.12.2026): „Akashic Records of Bastard Magical Instructor“ (Block 04.04.–20.06.2017, Crunchyroll und
 * Hardball Films, japanischer Start 04.04.2017) und sieben weitere Titel bekamen den japanischen Starttag als deutsche Erstausgabe, weil der Katalog
 * heute einen Crunchyroll-Dub führt. Gemessen an den gespeicherten Abrufen: 8 Titel mit Crunchyroll als erstem Verlag, Datum höchstens 2 Tage neben Japan
 * und vor dem Stichtag. Danach bleibt bei einem Disc-Verlag nur dieser (ohne Datum), sonst entfällt die Erstausgabe.
 * Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`); die Sprachblöcke sind Kulisse. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'erstausgabe-cr-sub-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

type Fall = { id: number; jp: string; de: string; verlage: string[]; dienst: string; ohneDub?: boolean }
const FAELLE: Fall[] = [
  { id: 900901, jp: '05.10.2019', de: '05.10.2019', verlage: ['Crunchyroll'], dienst: 'crunchyroll' },
  { id: 900902, jp: '04.04.2017', de: '04.04.2017', verlage: ['Crunchyroll', 'Hardball Films'], dienst: 'crunchyroll' },
  { id: 900903, jp: '12.06.2021', de: '12.06.2021', verlage: ['Crunchyroll'], dienst: 'crunchyroll' },
  { id: 900904, jp: '29.05.2021', de: '29.05.2021', verlage: ['Crunchyroll'], dienst: 'crunchyroll' },
  { id: 900905, jp: '05.10.2019', de: '20.03.2020', verlage: ['Crunchyroll'], dienst: 'crunchyroll' },
  { id: 900906, jp: '05.01.2018', de: '12.01.2018', verlage: ['Crunchyroll'], dienst: 'crunchyroll' },
  { id: 900907, jp: '05.01.2018', de: '13.01.2018', verlage: ['Crunchyroll'], dienst: 'crunchyroll' },
  { id: 900908, jp: '07.01.2019', de: '07.01.2019', verlage: ['Netflix, Inc.'], dienst: 'netflix' },
  { id: 900909, jp: '28.05.2021', de: '28.05.2021', verlage: ['Crunchyroll'], dienst: 'crunchyroll' },
  { id: 900910, jp: '10.07.2020', de: '10.07.2020', verlage: ['Netflix, Inc.', 'Kazé Deutschland'], dienst: 'netflix' },
  { id: 900911, jp: '05.10.2019', de: '05.10.2019', verlage: ['Crunchyroll'], dienst: 'crunchyroll', ohneDub: true },
  { id: 900912, jp: '08.01.2020', de: '08.01.2020', verlage: ['Crunchyroll'], dienst: 'crunchyroll', ohneDub: true },
]
const block = (f: Fall) => ({ info: { languages: [{ language: 'Deutsch', released: f.de, publisher: f.verlage, dubbed: true }, { language: 'Japanisch', released: f.jp }] } })

try {
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'anisearch.json'), JSON.stringify(Object.fromEntries(FAELLE.map((f) => [f.id, block(f)]))))
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
  const { uebernehmeAnisearchErstausgabe } = await import('./bau/09-5-0-erstausgabe.ts')
  const titel = (f: Fall) => ({
    id: f.id,
    jpYear: Number(f.jp.slice(6)),
    format: 'TV',
    episodes: 12,
    keywords: [],
    genres: [],
    streams: [{ platform: f.dienst, url: `https://example.invalid/${f.id}`, dub: f.ohneDub !== true }],
  })
  const titles = new Map(FAELLE.map((f) => [f.id, titel(f)]))
  uebernehmeAnisearchErstausgabe({ releases: [], titles: titles as never })
  const erst = (id: number) => (titles.get(id) as unknown as { deErstausgabe?: { von?: string; publisher?: string; synchro?: boolean } }).deErstausgabe

  const nurMarke = (id: number) => erst(id)?.von === undefined && erst(id)?.publisher === 'Crunchyroll' && erst(id)?.synchro === true
  pruefe('Crunchyroll allein, Datum = Japan (05.10.2019), Dub im Katalog: ohne Datum, die Synchro-Marke bleibt', nurMarke(900901), erst(900901))
  pruefe('Crunchyroll allein, Datum = Japan (05.10.2019), kein Dub belegt: keine Erstausgabe', erst(900911) === undefined, erst(900911))
  pruefe('Crunchyroll allein, Datum = Japan (08.01.2020), kein Dub belegt: keine Erstausgabe', erst(900912) === undefined, erst(900912))
  pruefe('Crunchyroll und Hardball Films (04.04.2017): nur der Disc-Verlag, ohne Datum', erst(900902)?.publisher === 'Hardball Films' && erst(900902)?.von === undefined && erst(900902)?.synchro === true, erst(900902))
  pruefe('Crunchyroll am 12.06.2021 (nach dem Express-Dub): Datum bleibt', erst(900903)?.von === '2021-06-12' && erst(900903)?.publisher === 'Crunchyroll', erst(900903))
  pruefe('Crunchyroll am Stichtag 29.05.2021: Datum bleibt', erst(900904)?.von === '2021-05-29', erst(900904))
  pruefe('Crunchyroll am Vortag 28.05.2021 (Stichtag minus 1): ohne Datum', nurMarke(900909), erst(900909))
  pruefe('Crunchyroll, Datum 5 Monate nach Japan (20.03.2020): Datum bleibt', erst(900905)?.von === '2020-03-20', erst(900905))
  pruefe('Crunchyroll 7 Tage nach Japan (12.01.2018): ohne Datum', nurMarke(900906), erst(900906))
  pruefe('Crunchyroll 8 Tage nach Japan (13.01.2018): Datum bleibt', erst(900907)?.von === '2018-01-13', erst(900907))
  pruefe('Netflix am japanischen Start 2019, Netflix-Dub belegt: Datum bleibt', erst(900908)?.von === '2019-01-07', erst(900908))
  pruefe('Netflix vor Kazé am japanischen Start 2020, Netflix-Dub belegt: Datum bleibt', erst(900910)?.von === '2020-07-10' && erst(900910)?.publisher === 'Netflix, Inc.', erst(900910))
  const { istCrunchyrollSubDatum } = await import('./lib/anisearch-termine.ts')
  const tag = (s: string) => Date.parse(`${s}T00:00:00Z`)
  pruefe('istCrunchyrollSubDatum: Crunchyroll, 04.04.2017, Japan gleich: ja', istCrunchyrollSubDatum(tag('2017-04-04'), tag('2017-04-04'), 'Crunchyroll') === true)
  pruefe('istCrunchyrollSubDatum: Crunchyroll, 28.05.2021, ein Tag vor Japan: ja', istCrunchyrollSubDatum(tag('2021-05-28'), tag('2021-05-29'), 'Crunchyroll') === true)
  pruefe('istCrunchyrollSubDatum: Stichtag 29.05.2021: nein', istCrunchyrollSubDatum(tag('2021-05-29'), tag('2021-05-29'), 'Crunchyroll') === false)
  pruefe('istCrunchyrollSubDatum: Kazé als erster Verlag: nein', istCrunchyrollSubDatum(tag('2017-04-04'), tag('2017-04-04'), 'Kazé Deutschland') === false)
  pruefe('istCrunchyrollSubDatum: Netflix als erster Verlag: nein', istCrunchyrollSubDatum(tag('2019-01-07'), tag('2019-01-07'), 'Netflix, Inc.') === false)
  pruefe('istCrunchyrollSubDatum: ohne Verlag oder ohne Japan-Tag: nein', istCrunchyrollSubDatum(tag('2017-04-04'), tag('2017-04-04'), undefined) === false && istCrunchyrollSubDatum(tag('2017-04-04'), undefined, 'Crunchyroll') === false)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nErstausgabe und Crunchyroll-Sub-Tag: ${verletzt} Fälle rot` : '\nErstausgabe und Crunchyroll-Sub-Tag: alle Fälle grün')
if (verletzt) process.exit(1)
