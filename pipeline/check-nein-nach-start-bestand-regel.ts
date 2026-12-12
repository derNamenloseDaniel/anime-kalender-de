/**
 * Zusicherungen zu `check-nein-nach-start-bestand.ts` und `lib/nein-nach-start-bestand.ts` (Last Boss Queen, 26.11.2026: Handbeleg
 * „nur Originalton“ nach dem Starttag, der Termin blieb unwiderlegt im Kalender): erst die Regel mit Fixtures (zwei Glieder je Rolle),
 * dann die Wache als eigener Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`). Alle Kennungen ab 900000, Stichtag fest, kein Bestand.
 * Aufruf: npx tsx pipeline/check-nein-nach-start-bestand-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Release } from '../shared/types.ts'
import { neinNachStartUnwiderlegt } from './lib/nein-nach-start-bestand.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const STICHTAG = '2026-12-01'
const termin = (titleId: number, extra: Partial<Release> = {}): Release =>
  ({ slug: `auto-${titleId}-primevideo`, name: `Probe ${titleId}`, titleId, platform: 'primevideo', kanal: 'Aniverse', automatisch: true, sprache: 'offen', schedule: { firstEpisodeDate: '2026-11-26' }, sources: ['https://a/'], ...extra }) as unknown as Release
const nein = (anilistId: number, checkedAt: string, extra: Partial<DubCheck> = {}): DubCheck =>
  ({ anilistId, platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/X', dub: false, checkedAt, ...extra }) as DubCheck
const ja = (anilistId: number, checkedAt: string): DubCheck => ({ ...nein(anilistId, checkedAt), dub: true })
const slugs = (r: Release[], b: DubCheck[], tag = STICHTAG): string[] => neinNachStartUnwiderlegt(r, b, tag).map((t) => t.slug)

console.log('\nRegel: unwiderlegter Termin trotz Nein nach dem Start')
{
  pruefe('Rot A: Nein am Tag nach dem Start, Termin unwiderlegt', slugs([termin(900001)], [nein(900001, '2026-11-27')]).join() === 'auto-900001-primevideo')
  pruefe('Rot B: Nein am Stichtag selbst, anderer Anbieter', slugs([termin(900002, { platform: 'netflix', slug: 'auto-900002-netflix' })], [nein(900002, STICHTAG, { platform: 'netflix' })]).join() === 'auto-900002-netflix')
  const gemischt = slugs([termin(900001), termin(900003), termin(900002)], [nein(900001, '2026-11-27'), nein(900003, '2026-11-20')])
  pruefe('nur der Fall mit Nein nach dem Start schlägt an, die Mitte der drei bleibt still', gemischt.join() === 'auto-900001-primevideo', gemischt)
  const treffer = neinNachStartUnwiderlegt([termin(900001)], [nein(900001, '2026-11-27')], STICHTAG)[0]
  pruefe('Treffer nennt Kennung und Namen', treffer?.titleId === 900001 && treffer.name === 'Probe 900001', treffer)
}

console.log('\nRegel: bleibt still')
{
  pruefe('Grün A: Nein vor dem Start (der Ton kann noch kommen)', slugs([termin(900001)], [nein(900001, '2026-11-25')]).length === 0)
  pruefe('Grün B: Kanal-Nein ohne Beleg', slugs([termin(900001)], [nein(900001, '2026-11-27', { kanalOhneBeleg: true })]).length === 0)
  pruefe('Grün C: späteres Ja hebt das Nein auf', slugs([termin(900001)], [nein(900001, '2026-11-27'), ja(900001, '2026-11-29')]).length === 0)
  pruefe('Grün D: schon widerlegt', slugs([termin(900001, { widerlegt: { am: '2026-11-26', grund: 'x', anbieter: 'Prime Video', gemeldet: true } as Release['widerlegt'] })], [nein(900001, '2026-11-27')]).length === 0)
  pruefe('Grün E: Sprache deutsch statt offen', slugs([termin(900001, { sprache: 'de' as Release['sprache'] })], [nein(900001, '2026-11-27')]).length === 0)
  pruefe('Grün F: Termin von Hand (nicht automatisch)', slugs([termin(900001, { automatisch: false })], [nein(900001, '2026-11-27')]).length === 0)
  pruefe('Grün G: Nein nach dem Bau gemessen, kannte der Bau nicht', slugs([termin(900001)], [nein(900001, '2026-12-02')]).length === 0)
  pruefe('Grün H: Nein einer anderen Plattform', slugs([termin(900001)], [nein(900001, '2026-11-27', { platform: 'netflix' })]).length === 0)
  const amStarttag = termin(900004, { schedule: { firstEpisodeDate: STICHTAG } as Release['schedule'] })
  pruefe('Grün I: Start und Bau am selben Tag, Nein vom selben Tag (kann vor dem Anbieterstart gemessen sein)', slugs([amStarttag], [nein(900004, STICHTAG)]).length === 0)
  const tagDanach = termin(900005, { schedule: { firstEpisodeDate: '2026-11-30' } as Release['schedule'] })
  pruefe('Rot C: Start am Vortag des Baus, Nein vom Bautag schlägt an', slugs([tagDanach], [nein(900005, STICHTAG)]).join() === 'auto-900005-primevideo')
  const vorher = [termin(900001)]
  slugs(vorher, [nein(900001, '2026-11-27')])
  pruefe('die Eingabe bleibt unverändert (Regel läuft auf Kopien)', vorher[0]!.widerlegt === undefined)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'nein-start-'))
try {
  mkdirSync(join(wurzel, 'data'))
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  const lauf = (releases: unknown[], belege: string): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'data/dub-confirmed.yaml'), belege)
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    writeFileSync(join(wurzel, 'public/data/meta.json'), JSON.stringify({ generatedAt: `${STICHTAG}T19:00:00.000Z` }))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-nein-nach-start-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const beleg = (id: number, tag: string): string => `- anilistId: ${id}\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/B0FIXTURE${id}\n  dub: false\n  checkedAt: '${tag}'\n  note: Fixture\n`
  const rot = lauf([termin(900001), termin(900002)], beleg(900001, '2026-11-27'))
  pruefe('Rot: Exit 1, Verstoßzeile, Marke für den Titel, Fehler nennt den Slug', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 1') && rot.ausgabe.includes('QUARANTAENE {"titleId":900001,"pruefung":"nein-nach-start-bestand"') && rot.ausgabe.includes('auto-900001-primevideo') && !rot.ausgabe.includes('"titleId":900002'), rot.ausgabe)
  const gruen = lauf([termin(900001), termin(900002)], beleg(900001, '2026-11-25'))
  pruefe('Grün: Exit 0, Zähler der Termine in der Ergebniszeile', gruen.status === 0 && gruen.ausgabe.includes('keiner der 2 Termine') && gruen.ausgabe.includes('VERSTÖSSE: 0') && !gruen.ausgabe.includes('QUARANTAENE '), gruen.ausgabe)
  const nachBau = lauf([termin(900001)], beleg(900001, '2026-12-02'))
  pruefe('Nein erst nach dem Bau (meta.generatedAt) gemessen: Exit 0', nachBau.status === 0 && nachBau.ausgabe.includes('VERSTÖSSE: 0'), nachBau.ausgabe)
  const ohneBelege = lauf([termin(900001)], '[]\n')
  pruefe('Ohne Belege: Exit 0', ohneBelege.status === 0, ohneBelege.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
