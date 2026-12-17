/**
 * Zusicherungen zu `check-news-verweise-bestand.ts` und `lib/news-verweise.ts` (DD-17, Meldung ohne ihr Release): erst die Regel mit
 * Fixtures (zwei Glieder je Rolle), dann die Wache als eigener Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`). Kennungen ab 900000, kein Bestand.
 * Aufruf: npx tsx pipeline/check-news-verweise-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { NewsEintrag, NewsMeldung, Release } from '../shared/types.ts'
import { meldungenOhneRelease } from './lib/news-verweise.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const rel = (titleId: number): Release => ({ slug: `auto-${titleId}-netflix`, titleId, name: `Probe ${titleId}` }) as unknown as Release
const meldung = (titleId: number, extra: Partial<NewsMeldung> = {}): NewsMeldung =>
  ({ art: 'angekuendigt', release: `auto-${titleId}-netflix`, datum: '2026-12-01', ...extra }) as unknown as NewsMeldung
const eintrag = (titelId: number, meldungen: NewsMeldung[]): NewsEintrag =>
  ({ am: '2026-12-01', titelId, titel: `Probe ${titelId}`, slug: `probe-${titelId}`, meldungen }) as unknown as NewsEintrag
const fehlend = (n: NewsEintrag[], r: Release[]): string[] => meldungenOhneRelease(n, r).map((t) => `${t.titelId}:${t.release}`)

console.log('\nRegel: Meldung ohne ihr Release')
{
  const nur = [rel(900001)]
  pruefe('Rot A: Release fehlt im Bestand', fehlend([eintrag(900002, [meldung(900002)])], nur).join() === '900002:auto-900002-netflix')
  pruefe('Rot B: zweite Meldung desselben Eintrags mit fehlendem Release', fehlend([eintrag(900001, [meldung(900001), meldung(900001, { release: 'auto-900001-weg' })])], nur).join() === '900001:auto-900001-weg')
  const gemischt = fehlend([eintrag(900001, [meldung(900001)]), eintrag(900003, [meldung(900003)]), eintrag(900002, [meldung(900002)])], [rel(900001), rel(900002)])
  pruefe('nur der Eintrag in der Mitte schlägt an, die Nachbarn bleiben still', gemischt.join() === '900003:auto-900003-netflix', gemischt)
  const t = meldungenOhneRelease([eintrag(900002, [meldung(900002, { art: 'neu' })])], nur)[0]
  pruefe('Treffer nennt Kennung, Titel, Art und Slug', t?.titelId === 900002 && t.titel === 'Probe 900002' && t.art === 'neu' && t.release === 'auto-900002-netflix', t)
}

console.log('\nRegel: bleibt still')
{
  const nur = [rel(900001)]
  pruefe('Grün A: Release steht im Bestand', fehlend([eintrag(900001, [meldung(900001)])], nur).length === 0)
  pruefe('Grün B: Meldung ohne Release-Feld', fehlend([eintrag(900002, [meldung(900002, { release: undefined })])], nur).length === 0)
  pruefe('Grün C: abgelöste Meldung behält den alten Slug (Verlauf)', fehlend([eintrag(900002, [meldung(900002, { ersetzt: { datum: '2026-12-08' } })])], nur).length === 0)
  pruefe('Grün D: zurückgezogene Meldung behält den alten Slug (Verlauf)', fehlend([eintrag(900002, [meldung(900002, { zurueckgezogen: { grund: 'Quelle widerlegt' } })])], nur).length === 0)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'news-verweise-'))
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  const lauf = (releases: unknown[], news: unknown[]): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    writeFileSync(join(wurzel, 'public/data/news.json'), JSON.stringify(news))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-news-verweise-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const rot = lauf([rel(900001), rel(900002)], [eintrag(900001, [meldung(900001)]), eintrag(900003, [meldung(900003)]), eintrag(900004, [meldung(900004)])])
  pruefe('Rot: Exit 1, ✖-Zeile mit Kennung, Zähler 2', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ news-verweis') && rot.ausgabe.includes('(900003)') && rot.ausgabe.includes('auto-900004-netflix') && !rot.ausgabe.includes('(900001)'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: Marke je betroffenem Titel (900003, 900004), keine für den Nachbarn 900001', marken.map((m) => m.titleId).sort().join() === '900003,900004' && marken.every((m) => m.pruefung === 'news-verweis' && m.grund.includes('auto-')), marken)
  const gruen = lauf([rel(900001), rel(900002)], [eintrag(900001, [meldung(900001)]), eintrag(900002, [meldung(900002), meldung(900002, { release: 'alt', ersetzt: {} })])])
  pruefe('Grün: Exit 0, keine Marke, Zähler der Meldungen und Termine in der Ergebniszeile', gruen.status === 0 && liesMarken(gruen.ausgabe).length === 0 && gruen.ausgabe.includes('(3 in 2 Einträgen)') && gruen.ausgabe.includes('2 Terminen') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const leerNews = lauf([rel(900001)], [])
  pruefe('Leere Meldungsliste ist rot, nicht grün', leerNews.status === 1 && leerNews.ausgabe.includes('nichts zu prüfen'), leerNews.ausgabe)
  const leerRel = lauf([], [eintrag(900001, [meldung(900001)])])
  pruefe('Leere Terminliste ist rot, nicht grün', leerRel.status === 1 && leerRel.ausgabe.includes('nichts zu prüfen'), leerRel.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
