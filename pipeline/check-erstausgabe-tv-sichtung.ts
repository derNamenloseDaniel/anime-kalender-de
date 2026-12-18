/**
 * Eine Sichtung im TV-Programm (Termin aus `releasesAusTvProgramm`, erkennbar an `tvLetzteSichtung`) verdrängt aniSearchs deutsche Erstausgabe nicht
 * (`uebernehmeAnisearchErstausgabe`, 17.12.2026, N-446): Das Special 8963 „Yuna & Stitch: Kampf der Gigantchen“ (aniSearch: 02.08.2010, The Walt Disney
 * Company, synchronisiert) bekam mit seiner Sichtung vom 15.11.2026 einen eigenen Starttag, verlor dadurch `deErstausgabe` und brach im PR-Datenbau
 * die Zusicherung „Belegstärke high ohne starke oder zwei mittlere Quellen“. Andere eigene Termine verdrängen weiter.
 * Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`); der Sprachblock ist Kulisse. Aufruf: `npm run check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'erstausgabe-tv-sichtung-'))
process.env.AK_ROOT = wurzel

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const block = (verlag: string) => ({ info: { languages: [{ language: 'Deutsch', released: '02.08.2010', publisher: [verlag], dubbed: true }, { language: 'Japanisch', released: '26.06.2009' }] } })
const [SICHT_DISNEY, SICHT_NETFLIX, STREAM, ANGEKUENDIGT, GEMISCHT, RTL_WOCHE] = [900801, 900802, 900803, 900804, 900805, 900806]

try {
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'anisearch.json'), JSON.stringify({
    [SICHT_DISNEY]: block('The Walt Disney Company'),
    [SICHT_NETFLIX]: block('Netflix'),
    [STREAM]: block('The Walt Disney Company'),
    [ANGEKUENDIGT]: block('The Walt Disney Company'),
    [GEMISCHT]: block('The Walt Disney Company'),
    [RTL_WOCHE]: block('The Walt Disney Company'),
  }))
  writeFileSync(join(wurzel, 'data', 'anisearch-ids-hand.yaml'), '')
  const { uebernehmeAnisearchErstausgabe } = await import('./bau/09-5-0-erstausgabe.ts')
  const titel = (id: number) => ({ id, jpYear: 2009, format: 'SPECIAL', episodes: 1, streams: [], keywords: [], genres: [] })
  const titles = new Map([SICHT_DISNEY, SICHT_NETFLIX, STREAM, ANGEKUENDIGT, GEMISCHT, RTL_WOCHE].map((id) => [id, titel(id)]))
  const tv = (titleId: number, sichtung: boolean) => ({ titleId, platform: 'tv', slug: `t-${titleId}`, schedule: { firstEpisodeDate: '2026-11-15' }, ...(sichtung ? { tvLetzteSichtung: '2026-11-15' } : {}) })
  const stream = (titleId: number) => ({ titleId, platform: 'disneyplus', slug: `s-${titleId}`, schedule: { firstEpisodeDate: '2026-11-20' } })
  /* RTL+-Wochentermin: trägt `tvLetzteSichtung` als Tag der jüngsten Folge (`shared/types.ts`), ist aber ein Stream-Termin. */
  const rtlWoche = { titleId: RTL_WOCHE, platform: 'rtlplus', slug: `r-${RTL_WOCHE}`, schedule: { firstEpisodeDate: '2026-11-15' }, tvLetzteSichtung: '2026-11-15' }
  const releases = [tv(SICHT_DISNEY, true), tv(SICHT_NETFLIX, true), stream(STREAM), tv(ANGEKUENDIGT, false), tv(GEMISCHT, true), stream(GEMISCHT), rtlWoche]
  uebernehmeAnisearchErstausgabe({ releases: releases as never, titles: titles as never })
  const erst = (id: number) => (titles.get(id) as unknown as { deErstausgabe?: { von?: string; synchro?: boolean } }).deErstausgabe
  pruefe('Sichtung im Programm (Verlag Disney) verdrängt die Erstausgabe nicht: 2010-08-02, synchronisiert', erst(SICHT_DISNEY)?.von === '2010-08-02' && erst(SICHT_DISNEY)?.synchro === true, erst(SICHT_DISNEY))
  pruefe('Sichtung im Programm (Verlag Netflix) verdrängt die Erstausgabe nicht', erst(SICHT_NETFLIX)?.von === '2010-08-02', erst(SICHT_NETFLIX))
  pruefe('Stream-Termin desselben Dienstes verdrängt weiter', erst(STREAM) === undefined, erst(STREAM))
  pruefe('angekündigter TV-Termin ohne Sichtung verdrängt weiter', erst(ANGEKUENDIGT) === undefined, erst(ANGEKUENDIGT))
  pruefe('Sichtung plus Stream-Termin: der Stream-Termin verdrängt', erst(GEMISCHT) === undefined, erst(GEMISCHT))
  pruefe('RTL+-Wochentermin mit Tag der jüngsten Folge verdrängt weiter (kein TV)', erst(RTL_WOCHE) === undefined, erst(RTL_WOCHE))
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log(verletzt ? `\nErstausgabe und TV-Sichtung: ${verletzt} Fälle rot` : '\nErstausgabe und TV-Sichtung: alle Fälle grün')
if (verletzt) process.exit(1)
