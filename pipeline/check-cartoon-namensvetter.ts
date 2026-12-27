/**
 * Cartoons tragen keine Anbieterliste eines gleichnamigen Titels aus einem anderen Jahr (26.12.2026, „Recess“ 1976 mit Disney+ und Apple TV von 1997).
 * Teil 1 prüft die Regel (`lib/cartoon-namensvetter.ts`), Teil 2 den Bau (`schreibeCartoons`) auf einer Kulisse (`AK_ROOT` vor dem Import). Die Form der
 * JustWatch-Einträge ist aus `data/justwatch-audio.json` (Titel -136551, -1546, -13247, -335643, Stand 26.12.2026) abgeschrieben.
 *
 * Aufruf: `npx tsx pipeline/check-cartoon-namensvetter.ts`
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { CartoonEintrag } from './lib/cartoons.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'cartoon-namensvetter-'))
process.env.AK_ROOT = wurzel
let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const eintrag = (tmdbId: number, titleEn: string, jahr: number | undefined, anbieterDe: string[], mehr: Partial<CartoonEintrag> = {}): CartoonEintrag => ({
  id: -tmdbId,
  tmdbId,
  titleEn,
  jahr,
  start: jahr ? `${jahr}-01-01` : undefined,
  episodes: 6,
  genres: ['Animation'],
  anbieterDe,
  land: [],
  studios: [],
  keywords: [],
  geholtAm: '2026-12-25',
  ...mehr,
})
const fehlt = { ohneTreffer: true, angebote: [] }
const fuehrt = (jwId: string, jahr?: number, folgen = 26) => ({ jwId, ...(jahr ? { jahr } : {}), staffeln: [{ nr: 1, folgen, angebote: [] }], angebote: [] })
const staffel = (folgen: number) => ({ staffeln: [{ nr: 1, folgen }] })
const LISTE = ['Disney Plus', 'Apple TV Store']

/** Je Fall die zu prüfende Kennung (900x1) zwischen zwei gleichnamigen, damit nicht der erste Treffer genügt. */
const ROH: CartoonEintrag[] = [
  eintrag(900101, 'Pause Fixture', 1976, LISTE),
  eintrag(900102, 'Pause Fixture', 1998, ['Netflix']),
  eintrag(900103, 'Pause Fixture', 1997, ['Apple TV Store', 'Disney Plus'], { titleDe: 'Große Pause Fixture' }),
  /* Der deutsche Name des einen ist der englische des anderen. */
  eintrag(900111, 'Bear Fixture', 1992, LISTE, { titleDe: 'Eisbär Fixture' }),
  eintrag(900112, 'Eisbär Fixture', 2002, LISTE),
  /* Vier Jahre Abstand: nicht belegt fremd. Fünf Jahre: fremd. */
  eintrag(900121, 'Knapp Fixture', 2000, LISTE),
  eintrag(900122, 'Knapp Fixture', 2004, LISTE),
  eintrag(900131, 'Grenze Fixture', 2000, LISTE),
  eintrag(900132, 'Grenze Fixture', 2005, LISTE),
  /* Eigene Liste, auch nur ein Anbieter mehr oder weniger. */
  eintrag(900141, 'Teil Fixture', 1981, ['Disney Plus']),
  eintrag(900142, 'Teil Fixture', 2021, LISTE),
  /* JustWatch führt den alten Titel selbst. */
  eintrag(900151, 'Beide Fixture', 1987, LISTE),
  eintrag(900152, 'Beide Fixture', 2017, LISTE),
  /* JustWatch verfehlt auch den anderen. */
  eintrag(900161, 'Keiner Fixture', 1987, LISTE),
  eintrag(900162, 'Keiner Fixture', 2017, LISTE),
  /* Ohne Jahr bei JustWatch entscheidet die erste Staffel: 26 Folgen gehören dem Titel von 2018, 11 nicht dem mit 8 (Barbie). */
  eintrag(900171, 'Familie Fixture', 1987, LISTE),
  eintrag(900172, 'Familie Fixture', 2018, LISTE, staffel(26)),
  eintrag(900181, 'Traumhaus Fixture', 2018, LISTE, staffel(8)),
  eintrag(900182, 'Traumhaus Fixture', 2026, LISTE, staffel(8)),
  /* JustWatchs Jahr passt nicht zum anderen, sondern zu diesem. */
  eintrag(900191, 'Jahr Fixture', 1990, LISTE),
  eintrag(900192, 'Jahr Fixture', 2020, LISTE, staffel(26)),
  /* Ohne Jahr oder ohne Anbieter keine Aussage. */
  eintrag(900201, 'Ohne Jahr Fixture', undefined, LISTE),
  eintrag(900202, 'Ohne Jahr Fixture', 2020, LISTE),
  eintrag(900211, 'Leer Fixture', 1990, []),
  eintrag(900212, 'Leer Fixture', 2020, []),
  /* Namen ohne lateinische Buchstaben ergeben keinen Schlüssel und sind nicht „gleich“. */
  eintrag(900221, 'Переменка', 1976, LISTE),
  eintrag(900222, 'Фиксики', 2010, LISTE),
]
const JW: Record<string, object> = {
  '-900101': fehlt,
  '-900102': fuehrt('ts2', 1998),
  '-900103': fuehrt('ts1', 1997),
  '-900111': fehlt,
  '-900112': fuehrt('ts3', 2003),
  '-900121': fehlt,
  '-900122': fuehrt('ts4', 2004),
  '-900131': fehlt,
  '-900132': fuehrt('ts5', 2005),
  '-900141': fehlt,
  '-900142': fuehrt('ts6', 2021),
  '-900151': fuehrt('ts7', 1987),
  '-900152': fuehrt('ts8', 2017),
  '-900161': fehlt,
  '-900162': fehlt,
  '-900171': fehlt,
  '-900172': fuehrt('ts9'),
  '-900181': fehlt,
  '-900182': fuehrt('ts10', undefined, 11),
  '-900191': fehlt,
  '-900192': fuehrt('ts11', 1990),
  '-900201': fehlt,
  '-900202': fuehrt('ts12', 2020),
  '-900211': fehlt,
  '-900212': fuehrt('ts13', 2020),
  '-900221': fehlt,
  '-900222': fuehrt('ts14', 2010),
}
const roh = Object.fromEntries(ROH.map((e) => [String(e.id), e]))
const FREMD: [number, number][] = [[-900101, -900103], [-900111, -900112], [-900131, -900132], [-900171, -900172]]

async function regel(): Promise<void> {
  console.log('\ncartoonsMitFremderListe (Recess, Yakari, Sylvanian Families und Barbie nachgebaut):')
  const { cartoonsMitFremderListe, ohneFremdeAnbieter } = await import('./lib/cartoon-namensvetter.ts')
  const { hatAufnahmeBeleg } = await import('./lib/cartoon-aufnahme.ts')
  const { anbieterMenge } = await import('./lib/tmdb-angebote-kopie.ts')
  gleich('Anbieterlisten: Reihenfolge, Schreibweise und Doppel zählen nicht, Videoload ist MagentaTV', anbieterMenge(['Netflix', 'Videoload', 'Apple TV Store', 'NETFLIX', 'MagentaTV']), 'appletvstore|magentatv|netflix')
  gleich('nur Titel mit der Liste eines gleichnamigen aus anderem Jahr, den JustWatch führt', [...cartoonsMitFremderListe(roh, JW)], FREMD)
  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  const aus = ohneFremdeAnbieter(roh, JW)
  const nichts = ohneFremdeAnbieter({ '-900102': roh['-900102']! }, JW)
  console.log = alt
  gleich('die Liste ist leer, der Rest des Eintrags bleibt', aus['-900101'], { ...roh['-900101'], anbieterDe: [], anbieterFremd: true })
  gleich('der andere Titel behält seine Liste', aus['-900103'], roh['-900103'])
  gleich('der gelesene Stand bleibt unverändert', roh['-900101']!.anbieterDe, LISTE)
  gleich('ein Titel ohne Sender und Studio bleibt trotzdem im Bestand', [hatAufnahmeBeleg(aus['-900101']!), hatAufnahmeBeleg({ ...aus['-900101']!, anbieterFremd: undefined })], [true, false])
  gleich('Baulog nennt Zahl und Paare', zeilen[0]?.includes('4 Cartoon-Anbieterlisten verworfen, sie gehören einem gleichnamigen Titel: -900101 (von -900103), -900111 (von -900112)'), true)
  gleich('Baulog ohne Fund', [zeilen[1]?.endsWith('0 Cartoon-Anbieterlisten verworfen, sie gehören einem gleichnamigen Titel'), nichts['-900102'] === roh['-900102']], [true, true])
}

async function bau(): Promise<void> {
  console.log('\nschreibeCartoons:')
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'cartoons.json'), JSON.stringify(roh))
  writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify(JW))
  /* Beim Laden liest `bau/grundlagen.ts` diese Handdatei; leer genügt. */
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  const { schreibeCartoons } = await import('./bau/nebendateien.ts')
  schreibeCartoons()
  const titel = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'cartoons.json'), 'utf8')) as { id: number; streams: { platform: string }[] }[]
  const wege = (id: number) => titel.find((t) => t.id === id)?.streams.map((s) => s.platform)
  gleich('der alte Titel steht da, ohne Disney+; der von 1997 behält es', [wege(-900101), wege(-900103)], [[], ['disneyplus']])
  gleich('Barbie-Fall und nahe Jahre behalten ihre Anbieter', [wege(-900181), wege(-900121)], [['disneyplus'], ['disneyplus']])
}

try {
  await regel()
  await bau()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
