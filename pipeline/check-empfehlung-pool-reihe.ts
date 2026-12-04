/**
 * Zusicherungen zu `einstiegeJeReihe` und `ersterTeil` (`shared/empfehlung-pool.ts`) an erfundenen Titeln:
 * - `einstiegeJeReihe`: je Reihe (`franchiseId`, sonst die eigene Kennung) der früheste Titel nach Jahr, bei Gleichstand nach Kennung;
 *   unbekanntes Jahr (fehlt oder 0) steht hinten; Eingabereihenfolge ist egal.
 * - `ersterTeil`: früheste Hauptstaffel; ohne Staffel der früheste Teil ohne Beiwerk, eigenes Werk und SPECIAL;
 *   sortiert nach Startdatum, sonst Jahr; bei gleicher Zeit gewinnt der erste der Eingabe.
 * Soll-Werte stehen als Literale im Test, nicht aus dem Prüfling. Aufruf: `npm run check:logic`.
 */
import { einstiegeJeReihe, ersterTeil } from '../shared/empfehlung-pool.ts'
import type { FranchiseMember } from '../shared/franchise-typ.ts'
import type { Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Nur die Felder, die die beiden Funktionen lesen. */
function titel(id: number, jpYear: number | undefined, franchiseId?: number): Title {
  return { id, jpYear, franchiseId } as unknown as Title
}
function teil(id: number, format: string, extra: Partial<FranchiseMember> = {}): FranchiseMember {
  return { id, name: `Teil ${id}`, format, ...extra }
}
function einstiege(pool: Title[]): Record<number, number> {
  return Object.fromEntries([...einstiegeJeReihe(pool)].map(([reihe, t]) => [reihe, t.id]))
}
const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

console.log('einstiegeJeReihe')
pruefe('leere Liste: keine Reihe', einstiegeJeReihe([]).size === 0)
{
  const e = einstiege([titel(7, 2015)])
  pruefe('Titel ohne franchiseId ist seine eigene Reihe (Schlüssel = id)', gleich(e, { 7: 7 }), e)
}
{
  const pool = [titel(11, 2020, 10), titel(10, 2018, 10), titel(21, 2019, 20), titel(20, 2022, 20)]
  const e = einstiege(pool)
  pruefe('zwei Reihen mit je zwei Titeln: je Reihe der frühere Titel', gleich(e, { 10: 10, 20: 21 }), e)
  const umgekehrt = einstiege(pool.slice().reverse())
  pruefe('Eingabereihenfolge ändert nichts', gleich(umgekehrt, { 10: 10, 20: 21 }), umgekehrt)
}
{
  const a = einstiege([titel(31, 2021, 30), titel(30, 2021, 30)])
  pruefe('gleiches Jahr: kleinere id gewinnt (größere zuerst)', gleich(a, { 30: 30 }), a)
  const b = einstiege([titel(30, 2021, 30), titel(31, 2021, 30)])
  pruefe('gleiches Jahr: kleinere id gewinnt (kleinere zuerst)', gleich(b, { 30: 30 }), b)
  const c = einstiege([titel(40, 2023, 41), titel(42, 2019, 41)])
  pruefe('Jahr schlägt id (kleinere id, aber späteres Jahr verliert)', gleich(c, { 41: 42 }), c)
}
{
  const a = einstiege([titel(50, undefined, 55), titel(51, 2030, 55)])
  pruefe('Jahr fehlt: steht hinten, ein bekanntes Jahr gewinnt', gleich(a, { 55: 51 }), a)
  const b = einstiege([titel(60, 0, 65), titel(61, 2030, 65)])
  pruefe('Jahr 0 (unbekannt): steht hinten', gleich(b, { 65: 61 }), b)
  const c = einstiege([titel(71, undefined, 70), titel(70, 0, 70)])
  pruefe('beide ohne Jahr: kleinere id gewinnt', gleich(c, { 70: 70 }), c)
}
{
  const e = einstiege([titel(80, 2010), titel(81, 2012, 80), titel(90, 2011)])
  pruefe('franchiseId einer Reihe = id eines Titels ohne franchiseId: gleiche Reihe', gleich(e, { 80: 80, 90: 90 }), e)
  const f = einstiege([titel(100, 2015, 105), titel(105, 2012)])
  pruefe('Einstieg ist der Titel ohne franchiseId, wenn er früher liegt', gleich(f, { 105: 105 }), f)
}

console.log('ersterTeil')
pruefe('leere Liste: undefined', ersterTeil([]) === undefined)
{
  const r = ersterTeil([teil(3, 'TV', { jpStart: '2022-04-01' }), teil(1, 'TV', { jpStart: '2020-04-01' }), teil(2, 'TV', { jpStart: '2021-04-01' })])
  pruefe('Staffeln: früheste nach Startdatum, auch wenn sie nicht zuerst steht', r?.id === 1, r?.id)
}
{
  const r = ersterTeil([teil(2, 'TV', { jpYear: 2018 }), teil(1, 'TV', { jpYear: 2015 })])
  pruefe('Staffeln nur mit Jahr: frühestes Jahr', r?.id === 1, r?.id)
  const s = ersterTeil([teil(2, 'TV', { jpYear: 2019, jpStart: '2019-10-01' }), teil(1, 'TV', { jpYear: 2019, jpStart: '2019-04-01' })])
  pruefe('gleiches Jahr: früheres Startdatum gewinnt', s?.id === 1, s?.id)
}
{
  const r = ersterTeil([teil(1, 'MOVIE', { jpStart: '2010-01-01' }), teil(2, 'TV', { jpStart: '2012-01-01' }), teil(3, 'TV', { jpStart: '2014-01-01' })])
  pruefe('Film vor der ersten Staffel zählt nicht, wenn es Staffeln gibt', r?.id === 2, r?.id)
}
{
  const r = ersterTeil([teil(1, 'TV', { jpStart: '2010-01-01', eigenesWerk: true }), teil(2, 'TV', { jpStart: '2012-01-01' }), teil(3, 'TV', { jpStart: '2014-01-01' })])
  pruefe('eigenes Werk (Ableger-Serie) ist keine Staffel, auch wenn früher', r?.id === 2, r?.id)
}
{
  const r = ersterTeil([teil(1, 'TV', { jpStart: '2010-01-01', beiwerk: true }), teil(2, 'TV', { jpStart: '2012-01-01' }), teil(3, 'TV', { jpStart: '2014-01-01' })])
  pruefe('ein TV mit Beiwerk-Marke bleibt Staffel (Regel von `hauptstaffeln`: jedes TV zählt), hier also früheste', r?.id === 1, r?.id)
}
{
  const r = ersterTeil([teil(5, 'MOVIE', { jpYear: 2008 }), teil(4, 'OVA', { jpYear: 2006 }), teil(6, 'MOVIE', { jpYear: 2012 })])
  pruefe('nur Filme und OVAs: frühester Teil', r?.id === 4, r?.id)
}
{
  const r = ersterTeil([
    teil(1, 'OVA', { jpYear: 2001, beiwerk: true }),
    teil(2, 'SPECIAL', { jpYear: 2002 }),
    teil(3, 'MOVIE', { jpYear: 2003, eigenesWerk: true }),
    teil(4, 'MOVIE', { jpYear: 2006 }),
    teil(5, 'OVA', { jpYear: 2009 }),
  ])
  pruefe('Beiwerk, SPECIAL und eigenes Werk früher: übersprungen, frühester übrige Teil', r?.id === 4, r?.id)
}
pruefe('nur Beiwerk und SPECIAL: undefined', ersterTeil([teil(1, 'SPECIAL', { jpYear: 2001 }), teil(2, 'OVA', { jpYear: 2002, beiwerk: true })]) === undefined)
{
  const r = ersterTeil([teil(2, 'OVA', { jpYear: 2005 }), teil(3, 'ONA', { jpStart: '2010-01-01', episodes: 4 })])
  pruefe('ohne TV zählt ein ONA als Staffel und schlägt eine frühere OVA', r?.id === 3, r?.id)
}
{
  const a = ersterTeil([teil(8, 'TV', { jpStart: '2020-04-01' }), teil(9, 'TV', { jpStart: '2020-04-01' })])
  pruefe('gleiche Ausstrahlungszeit: der erste der Eingabe (8)', a?.id === 8, a?.id)
  const b = ersterTeil([teil(9, 'TV', { jpStart: '2020-04-01' }), teil(8, 'TV', { jpStart: '2020-04-01' })])
  pruefe('gleiche Ausstrahlungszeit, vertauscht: wieder der erste der Eingabe (9)', b?.id === 9, b?.id)
}
{
  const r = ersterTeil([teil(2, 'TV', { jpYear: 2020 }), teil(1, 'TV', {})])
  pruefe('Teil ohne Jahr und Start steht hinten', r?.id === 2, r?.id)
}
{
  const eingabe = [teil(2, 'TV', { jpYear: 2020 }), teil(1, 'TV', { jpYear: 2010 })]
  ersterTeil(eingabe)
  pruefe('die Eingabeliste bleibt unsortiert', eingabe[0]?.id === 2 && eingabe[1]?.id === 1)
}

if (verletzt > 0) {
  console.error(`${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('Alle Zusicherungen erfüllt.')
