/**
 * Zusicherungen zu `check-premiere-erstausgabe-bestand.ts` und `lib/premiere-erstausgabe.ts` (DD-11, „Premiere“ gegen die deutsche
 * Erstausgabe laut aniSearch, SAO-Fehlerklasse): erst die Regel mit Fixtures (zwei Glieder je Rolle), dann die Wache als eigener Prozess
 * gegen eine Wegwerf-Wurzel (`AK_ROOT`). Kennungen ab 900000, kein Bestand.
 * Aufruf: npx tsx pipeline/check-premiere-erstausgabe-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Release, Title } from '../shared/types.ts'
import { PREMIERE_ABSTAND_JAHRE, premiereGegenErstausgabe } from './lib/premiere-erstausgabe.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, deErstausgabe?: Record<string, unknown>): Title => ({ id, titleEn: `Probe ${id}`, slug: `probe-${id}`, ...(deErstausgabe ? { deErstausgabe } : {}) }) as unknown as Title
const ALT = { von: '2003-06-19', synchro: true }
const termin = (titleId: number, platform: string, datum: string, extra: Record<string, unknown> = {}): Release =>
  ({ slug: `probe-${titleId}-${platform}`, titleId, name: `Probe ${titleId}`, platform, releaseType: 'weekly', schedule: { firstEpisodeDate: datum }, ...extra }) as unknown as Release
const slugs = (t: Title[], r: Release[]): string[] => premiereGegenErstausgabe(t, r).treffer.map((x) => x.slug)

console.log('Regel: Termin gilt als Start, die deutsche Fassung lief längst')
{
  pruefe('Rot A: Disney+-Termin 2026, Erstausgabe 2003, ohne dateMeaning', slugs([titel(900001, ALT)], [termin(900001, 'disneyplus', '2026-08-18')]).join() === 'probe-900001-disneyplus')
  pruefe('Rot B: Erstausgabe nur als Zeitraum („2005–2007“): das erste Jahr zählt', slugs([titel(900002, { zeitraum: '2005–2007', synchro: true })], [termin(900002, 'netflix', '2026-09-01')]).join() === 'probe-900002-netflix')
  pruefe('Rot C: genau zwei Jahre Abstand sind schon Treffer', slugs([titel(900003, { von: '2024-03-01', synchro: true })], [termin(900003, 'crunchyroll', '2026-03-01')]).join() === 'probe-900003-crunchyroll' && PREMIERE_ABSTAND_JAHRE === 2)
  const gemischt = slugs([titel(900001, ALT), titel(900004, ALT)], [termin(900001, 'netflix', '2026-01-01', { dateMeaning: 'available-from' }), termin(900004, 'netflix', '2026-01-01'), termin(900001, 'adn', '2026-02-01')])
  pruefe('nur die ungekennzeichneten Termine schlagen an, auch bei zwei Titeln', gemischt.join() === 'probe-900004-netflix,probe-900001-adn', gemischt)
  const m = premiereGegenErstausgabe([titel(900001, { ...ALT, publisher: 'Probe Verlag' })], [termin(900001, 'netflix', '2026-08-18')]).treffer[0]
  pruefe('Treffer nennt Slug, Name, Kennung, Anbieter, Termin, Erstausgabe und Herausgeber', m?.slug === 'probe-900001-netflix' && m.name === 'Probe 900001' && m.titleId === 900001 && m.platform === 'netflix' && m.termin === '2026-08-18' && m.erstausgabe === '2003-06-19' && m.publisher === 'Probe Verlag', m)
}

console.log('\nRegel: bleibt still')
{
  const t = [titel(900001, ALT)]
  pruefe('Grün A: dateMeaning available-from (Katalogaufnahme „im Angebot ab“)', slugs(t, [termin(900001, 'disneyplus', '2026-08-18', { dateMeaning: 'available-from' })]).length === 0)
  pruefe('Grün B: Kino (Wiederaufführung) und TV (Wiederholung) behaupten keine Premiere', slugs(t, [termin(900001, 'kino', '2026-08-18'), termin(900001, 'tv', '2026-08-19')]).length === 0)
  pruefe('Grün C: Disc ist kein Streaming-Start', slugs(t, [termin(900001, 'amazon', '2026-08-18', { releaseType: 'disc' })]).length === 0)
  pruefe('Grün D: Termin mit `herkunft` oder `note` ist erklärt', slugs(t, [termin(900001, 'netflix', '2026-08-18', { herkunft: 'x' }), termin(900001, 'adn', '2026-08-18', { note: 'x' })]).length === 0)
  pruefe('Grün E: nur ein Jahr Abstand ist ein echter Neustart (Wiederholung der Fassung)', slugs([titel(900005, { von: '2025-06-01', synchro: true })], [termin(900005, 'netflix', '2026-08-18')]).length === 0)
  pruefe('Grün F: Erstausgabe ohne Synchro-Marke, ohne Eintrag oder Titel fehlt', slugs([titel(900006, { von: '2003-06-19' }), titel(900007)], [termin(900006, 'netflix', '2026-08-18'), termin(900007, 'netflix', '2026-08-18'), termin(900008, 'netflix', '2026-08-18')]).length === 0)
  pruefe('Grün G: Erstausgabe mit Synchro-Marke, aber ohne Jahr (weder von noch Zeitraum) bleibt still', slugs([titel(900010, { synchro: true })], [termin(900010, 'netflix', '2026-08-18')]).length === 0)
  const gez = premiereGegenErstausgabe([titel(900001, ALT)], [termin(900001, 'netflix', '2026-08-18', { dateMeaning: 'available-from' }), termin(900001, 'kino', '2026-08-18'), termin(900009, 'netflix', '2026-08-18')])
  pruefe('geprueft zählt nur Termine, auf die die Regel zutreffen kann', gez.geprueft === 0 && premiereGegenErstausgabe(t, [termin(900001, 'netflix', '2026-08-18'), termin(900001, 'adn', '2026-08-18', { herkunft: 'x' })]).geprueft === 2, gez)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'premiere-erstausgabe-'))
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  const lauf = (titles: unknown[], releases: unknown[]): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titles))
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-premiere-erstausgabe-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const titles = [titel(900001, ALT), titel(900002, ALT), titel(900003, ALT)]
  const rot = lauf(titles, [termin(900001, 'netflix', '2026-08-18'), termin(900002, 'disneyplus', '2026-08-18', { dateMeaning: 'available-from' }), termin(900003, 'adn', '2026-08-18')])
  pruefe('Rot: Exit 1, ✖-Zeile mit Kennung, Zähler 2, der Nachbar 900002 bleibt still', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ premiere-erstausgabe') && rot.ausgabe.includes('(900001,') && rot.ausgabe.includes('(900003,') && !rot.ausgabe.includes('(900002,'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: Marke je betroffenem Titel (900001, 900003), keine für den Nachbarn', marken.map((x) => x.titleId).sort().join() === '900001,900003' && marken.every((x) => x.pruefung === 'premiere-erstausgabe' && x.grund.includes('2003-06-19')), marken)
  const gruen = lauf(titles, [termin(900001, 'netflix', '2026-08-18', { dateMeaning: 'available-from' }), termin(900002, 'kino', '2026-08-18'), termin(900003, 'adn', '2026-08-18', { dateMeaning: 'available-from' })])
  pruefe('Grün: Exit 0, keine Marke, Zähler der Titel, geprüften Termine und aller Termine in der Ergebniszeile', gruen.status === 0 && liesMarken(gruen.ausgabe).length === 0 && gruen.ausgabe.includes('3 Titel mit belegter') && gruen.ausgabe.includes('0 Termine ohne') && gruen.ausgabe.includes('von 3') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const leerTitel = lauf([], [termin(900001, 'netflix', '2026-08-18')])
  pruefe('Leere Titelliste ist rot, nicht grün', leerTitel.status === 1 && leerTitel.ausgabe.includes('nichts zu prüfen'), leerTitel.ausgabe)
  const leerTermine = lauf(titles, [])
  pruefe('Leere Terminliste ist rot, nicht grün', leerTermine.status === 1 && leerTermine.ausgabe.includes('nichts zu prüfen'), leerTermine.ausgabe)
  const blind = lauf([titel(900001)], [termin(900001, 'netflix', '2026-08-18')])
  pruefe('Ohne einen einzigen Titel mit Erstausgabe ist die Prüfung blind und rot', blind.status === 1 && blind.ausgabe.includes('blind'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
