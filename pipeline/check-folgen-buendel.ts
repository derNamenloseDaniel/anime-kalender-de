/**
 * Ein aniSearch-Eintrag, zwei Titel (25.12.2026, Cat’s Eye 1983: 73 Folgen an einem Titel mit 36): Die Folgendateien aus dem echten
 * Schreiber `schreibeFolgenDateien`. Geteilt wird nur mit Beleg; je Bedingung ein Gegenfall, in dem nur sie entscheidet.
 * Kulisse über `AK_ROOT`.
 *
 * Aufruf: npx tsx pipeline/check-folgen-buendel.ts
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel: Title[] = []
const zuordnung: Record<number, { anisearchId: number }> = {}
const roh: Record<number, { folgen: unknown[] }> = {}

function neu(id: number, reihe: number, episodes: number, jpYear: number, jpEnd: string): void {
  titel.push({ id, franchiseId: reihe, episodes, jpYear, jpEnd, format: 'TV', streams: [{ platform: 'netflix', url: `https://www.netflix.com/title/${id}`, dub: true }] } as unknown as Title)
}
/** aniSearch-Liste für `id`: Folge i heißt „F i“; `daten` nennt den Tag einzelner Nummern, sonst 1999-01-01. */
function liste(id: number, nummern: number[], daten: Record<number, string>): void {
  zuordnung[id] = { anisearchId: id - 800_000 }
  roh[id - 800_000] = { folgen: nummern.map((nr) => ({ nr, de: `F${nr}`, datum: daten[nr] ?? '1999-01-01' })) }
}
const FUENF = [1, 2, 3, 4, 5]
const NAHT = { 3: '2000-03-01', 5: '2001-03-01' }
/** Ein Bündel aus 3 + 2 Folgen; `s` überschreibt, was am zweiten Titel abweicht. */
function paar(t: number, s: Partial<{ reihe: number; episodes: number; jpYear: number }> = {}, daten: Record<number, string> = NAHT): void {
  neu(t, t, 3, 2000, '2000-03-01')
  liste(t, FUENF, daten)
  neu(t + 1, s.reihe ?? t, s.episodes ?? 2, s.jpYear ?? 2001, '2001-03-01')
}

/* Folge-Titel dahinter (zweimal) und davor. */
paar(900_010)
paar(900_020)
neu(900_031, 900_030, 3, 2010, '2010-06-01')
neu(900_030, 900_030, 2, 2011, '2011-06-01')
liste(900_030, FUENF, { 3: '2010-06-01', 5: '2011-06-01' })
/* Gegenfälle. */
paar(900_040, {}, { 3: '2000-02-28', 5: '2001-03-01' }) // Naht-Datum ist nicht das Ende
paar(900_050, { reihe: 900_059 }) // andere Reihe
paar(900_060, { episodes: 3 }) // Folgenzahl passt nicht zum Überschuss
paar(900_070, { jpYear: 1999 }) // beginnt vor dem Ende des ersten
paar(900_080) // zwei passende Titel
neu(900_082, 900_080, 2, 2002, '2002-01-01')
paar(900_090) // der zweite hat einen eigenen Eintrag
liste(900_091, [1, 2], {})
neu(900_100, 900_100, 3, 2000, '2000-03-01') // Lücke in den Nummern
liste(900_100, [1, 2, 3, 4, 6], NAHT)
neu(900_101, 900_100, 2, 2001, '2001-03-01')
paar(900_110) // zwei Listen beanspruchen denselben Titel
neu(900_112, 900_110, 3, 2000, '2000-03-01')
liste(900_112, FUENF, NAHT)
neu(900_121, 900_120, 3, 2010, '2010-06-01') // davor, aber die letzte Zeile trägt nicht das Ende
neu(900_120, 900_120, 2, 2011, '2011-06-01')
liste(900_120, FUENF, { 3: '2010-06-01', 5: '2011-05-01' })
neu(900_131, 900_130, 3, 2010, '2010-06-01') // davor, aber die Naht trägt nicht das Ende des ersten
neu(900_130, 900_130, 2, 2011, '2011-06-01')
liste(900_130, FUENF, { 3: '2010-05-01', 5: '2011-06-01' })

/* Der zweite Titel nutzt seine Zeilen auch für die Quellen danach: Wikipedia-Versatz und englische Vergleichstitel. */
neu(900_140, 900_140, 3, 2000, '2000-03-01')
liste(900_140, [1, 2, 3, 4, 5, 6], NAHT)
neu(900_141, 900_140, 3, 2001, '2001-03-01')
titel.at(-1)!.streams = []

paar(900_150, { jpYear: 2000 }) // der zweite beginnt im selben Jahr, in dem der erste endet
/* Beide enden am selben Tag: Die Reihenfolge ist nicht belegt. */
neu(900_160, 900_160, 3, 2000, '2000-03-01')
liste(900_160, FUENF, { 2: '2000-03-01', 5: '2000-03-01' })
neu(900_161, 900_160, 2, 1999, '2000-03-01')
/* Zwei Titel an einem aniSearch-Eintrag: ein Bündel bleibt ohne Liste. */
neu(900_170, 900_170, 5, 2000, '2000-03-01')
neu(900_171, 900_170, 5, 2000, '2000-03-01')
liste(900_170, FUENF, {})
zuordnung[900_171] = zuordnung[900_170]!

const wurzel = mkdtempSync(join(tmpdir(), 'folgen-buendel-'))
process.env.AK_ROOT = wurzel
try {
  mkdirSync(join(wurzel, 'data/cache'), { recursive: true })
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data/curated'), { recursive: true })
  writeFileSync(join(wurzel, 'data/anisearch.json'), JSON.stringify(zuordnung))
  writeFileSync(join(wurzel, 'data/anisearch-folgen.json'), JSON.stringify(roh))
  const wiki = [4, 5, 6].map((n) => ({ nr: 100 + n, dt: `F${n}`, ead: '2001-01-01' }))
  writeFileSync(join(wurzel, 'data/wikipedia-folgen.json'), JSON.stringify({ titel: { 900141: { folgen: wiki } } }))
  writeFileSync(join(wurzel, 'data/tmdb-folgen.json'), JSON.stringify({ 900141: { folgen: [4, 5, 6].map((n) => ({ en: `F${n}` })) } }))
  writeFileSync(join(wurzel, 'data/folgen-hinweise.yaml'), '[]\n')
  writeFileSync(join(wurzel, 'data/kino-ankuendigungen.yaml'), '[]\n') // liest `grundlagen.ts` beim Import
  const { schreibeFolgenDateien } = await import('./bau/folgen-dateien.ts')
  schreibeFolgenDateien(titel, [])

  type Datei = { f: [number, string][]; de: [number, number][] }
  /** „1F1 2F2|1-2“: Zeilen und deutsche Bereiche; „–“ ohne Datei. */
  const kurz = (id: number): string => {
    const pfad = join(wurzel, 'public/data/folgen', `${id}.json`)
    if (!existsSync(pfad)) return '–'
    const d = JSON.parse(readFileSync(pfad, 'utf8')) as Datei
    return `${d.f.map((z) => `${z[0]}${z[1]}`).join(' ')}|${d.de.map((b) => b.join('-')).join(',')}`
  }
  const erwarte = (name: string, id: number, soll: string): void => pruefe(name, kurz(id) === soll, kurz(id))
  const GANZ = '1F1 2F2 3F3 4F4 5F5|1-5'

  for (const t of [900_010, 900_020]) {
    erwarte(`${t}: der erste Titel behält nur seine 3 Folgen, deutsch 1–3`, t, '1F1 2F2 3F3|1-3')
    erwarte(`${t}: der zweite bekommt die Folgen 4 und 5 als 1 und 2`, t + 1, '1F4 2F5|1-2')
  }
  erwarte('davor: der spätere Titel behält die letzten 2 Folgen, neu gezählt', 900_030, '1F4 2F5|1-2')
  erwarte('davor: der frühere bekommt die ersten 3', 900_031, '1F1 2F2 3F3|1-3')
  erwarte('der zweite: Wikipedia-Versatz über seine Zeilen belegt, seine Titel gelten nicht als unübersetzt', 900_141, '1F4 2F5 3F6|1-3')
  erwarte('Beginn im Jahr des Endes: geteilt', 900_151, '1F4 2F5|1-2')
  erwarte('bleibt ganz: beide Enden am selben Tag', 900_160, GANZ)
  for (const id of [900_161, 900_170, 900_171]) erwarte(`${id}: bekommt keine Liste`, id, '–')
  const gegen: [string, number][] = [
    ['Naht-Datum ist nicht das Ende', 900_040], ['anderer Titel gehört nicht zur Reihe', 900_050], ['Folgenzahl passt nicht', 900_060],
    ['zweiter Titel beginnt früher', 900_070], ['zwei passende Titel', 900_080], ['zweiter hat eigenen Eintrag', 900_090],
    ['davor: letzte Zeile nicht am Ende', 900_120], ['davor: Naht nicht am Ende des ersten', 900_130],
  ]
  for (const [name, id] of gegen) erwarte(`bleibt ganz: ${name}`, id, GANZ)
  erwarte('bleibt ganz: Lücke in den Nummern', 900_100, '1F1 2F2 3F3 4F4 6F6|1-6')
  erwarte('bleibt ganz: erste von zwei Listen um denselben Titel', 900_110, GANZ)
  erwarte('bleibt ganz: zweite von zwei Listen um denselben Titel', 900_112, GANZ)
  for (const id of [900_041, 900_059, 900_061, 900_071, 900_081, 900_111]) erwarte(`${id}: bekommt keine Liste`, id, '–')
  erwarte('der eigene Eintrag des zweiten bleibt', 900_091, '1F1 2F2|1-2')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nOK')
