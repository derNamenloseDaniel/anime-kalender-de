/**
 * Zusicherungen zu `lib/lebenszeichen-warnung.ts` (Regel DD-10 am Bestand) und zum Prüfskript `check-lebenszeichen-bestand.ts`:
 * die Auswahl (Wochenreihe, läuft, 60-Tage-Grenze), die Warnzeile samt Kürzung, und der Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`):
 * Exit 0 auch mit Treffern, `⚠ WARNUNG`-Zeile nur mit Treffer. Heute ist fest 2026-12-04, Grenze 2026-10-05.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Release } from '../shared/types.ts'
import { lebenszeichenStand, WARNUNG_SLUGS } from './lib/lebenszeichen-warnung.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-04'
const lauf = (slug: string, schedule: Record<string, unknown> = {}, extra: Record<string, unknown> = {}): Release =>
  ({ slug, name: `Name ${slug}`, platform: 'primevideo', releaseType: 'weekly', titleId: 900001, schedule: { firstEpisodeDate: '2026-08-01', lastEpisodeDate: '2027-02-01', ...schedule }, ...extra }) as unknown as Release

console.log('\nLäuft ohne Lebenszeichen: Auswahl')
{
  const s = lebenszeichenStand([
    lauf('alt-a', { observed: { 1: '2026-09-04' } }),
    lauf('alt-b', { observed: { 1: '2026-10-04' } }),
    lauf('frisch-a', { observed: { 1: '2026-10-05' } }),
    lauf('frisch-b', { observed: { 1: '2026-12-01' } }),
    lauf('film-a', { observed: { 1: '2026-01-01' } }, { releaseType: 'movie' }),
    lauf('film-b', { observed: { 1: '2026-01-02' } }, { releaseType: 'batch' }),
    lauf('fertig-a', { lastEpisodeDate: '2026-09-01', observed: { 1: '2026-08-01' } }),
    lauf('fertig-b', { lastEpisodeDate: '2026-10-01', observed: { 1: '2026-08-02' } }),
    lauf('spaet-a', { firstEpisodeDate: '2027-01-08' }),
    lauf('spaet-b', { firstEpisodeDate: '2027-02-05' }),
    lauf('neu-a', { firstEpisodeDate: '2026-10-05' }),
    lauf('neu-b', { firstEpisodeDate: '2026-12-01' }),
  ], HEUTE)
  pruefe('Treffer: nur die zwei Reihen mit Beobachtung vor der Grenze (4.10. und 4.9.), in Bestandsreihenfolge', JSON.stringify(s.slugs) === JSON.stringify(['alt-a', 'alt-b']), s.slugs)
  pruefe('Nenner: Wochenreihen mit Status läuft (alt ×2, frisch ×2, neu ×2), nicht Film, Batch, Fertige, Künftige', s.geprueft === 6, s.geprueft)
  pruefe('Reihe ohne Beobachtung zählt erst, wenn der Start vor der Grenze liegt (neu-a: Start genau 5.10. = Grenze, neu-b: 1.12.)', !s.slugs.includes('neu-a') && !s.slugs.includes('neu-b'), s.slugs)
  pruefe('die Warnzeile nennt Zahl, Nenner und beide Slugs', s.zeile.startsWith('⚠ WARNUNG Läuft ohne Lebenszeichen: 2 von 6 ') && s.zeile.includes('(alt-a, alt-b)'), s.zeile)
  const alt = lebenszeichenStand([lauf('ohne-a', {}, { tvLetzteSichtung: '2026-11-30' }), lauf('ohne-b', { firstEpisodeDate: '2026-09-01' })], HEUTE)
  pruefe('ohne jede Beobachtung: Start 1.9. trifft, TV-Sichtung am 30.11. rettet', JSON.stringify(alt.slugs) === JSON.stringify(['ohne-b']), alt.slugs)
}

console.log('\nLäuft ohne Lebenszeichen: Warnzeile')
{
  const viele = Array.from({ length: WARNUNG_SLUGS + 2 }, (_, i) => lauf(`r${i}`, { observed: { 1: '2026-09-01' } }))
  const s = lebenszeichenStand(viele, HEUTE)
  pruefe('mehr als die Kürzungsgrenze: die Zeile nennt genau fünf Slugs und „…“, das Ergebnis alle sieben', s.slugs.length === 7 && s.zeile.includes('(r0, r1, r2, r3, r4, …)') && !s.zeile.includes('r5'), s.zeile)
  const genau = lebenszeichenStand(viele.slice(0, WARNUNG_SLUGS), HEUTE)
  pruefe('genau fünf Treffer: kein „…“', genau.zeile.includes('(r0, r1, r2, r3, r4)') && !genau.zeile.includes('…'), genau.zeile)
  const keiner = lebenszeichenStand([lauf('frisch-a', { observed: { 1: '2026-12-01' } }), lauf('frisch-b', { observed: { 1: '2026-11-01' } })], HEUTE)
  pruefe('ohne Treffer: leere Zeile, Zahl 2 geprüft', keiner.zeile === '' && keiner.geprueft === 2 && keiner.slugs.length === 0, keiner)
}

console.log('\nLäuft ohne Lebenszeichen: Prüfskript als Prozess')
{
  const repo = fileURLToPath(new URL('..', import.meta.url))
  const wurzel = mkdtempSync(join(tmpdir(), 'lebenszeichen-'))
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  // Daten, die an jedem Tag gleich ausfallen: Start 2020, Ende 2999 (läuft immer); Beobachtung 2020/2021 (immer älter als 60 Tage) bzw. 2998/2999 (nie).
  const lang = (slug: string, jahr: string) => lauf(slug, { firstEpisodeDate: '2020-01-01', lastEpisodeDate: '2999-12-31', observed: { 1: `${jahr}-01-01` } })
  const fuehre = (releases: Release[]): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-lebenszeichen-bestand.ts')], {
      cwd: wurzel,
      env: { ...process.env, AK_ROOT: wurzel },
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  try {
    const mit = fuehre([lang('alt-eins', '2020'), lang('alt-zwei', '2021'), lang('frisch-eins', '2999'), lang('frisch-zwei', '2998')])
    pruefe('mit Treffern: Exit 0, genau eine Warnzeile mit beiden alten Slugs, ohne die frischen', mit.status === 0 && (mit.ausgabe.match(/⚠ WARNUNG Läuft ohne Lebenszeichen: 2 von 4 /g) ?? []).length === 1 && mit.ausgabe.includes('(alt-eins, alt-zwei)') && !mit.ausgabe.includes('frisch'), mit.ausgabe)
    pruefe('die Ergebniszeile nennt Zahl der Treffer und VERSTÖSSE: 0', mit.ausgabe.includes('(Wochenreihen, 4 geprüft): 2') && mit.ausgabe.includes('VERSTÖSSE: 0'), mit.ausgabe)
    const ohne = fuehre([lang('frisch-eins', '2999'), lang('frisch-zwei', '2998')])
    pruefe('ohne Treffer: Exit 0, keine Warnzeile, Zahl 0', ohne.status === 0 && !ohne.ausgabe.includes('⚠ WARNUNG') && ohne.ausgabe.includes('(Wochenreihen, 2 geprüft): 0'), ohne.ausgabe)
    pruefe('ohne Treffer: nur die Ergebnis- und die Schlusszeile, auch keine leere Zeile dazwischen', ohne.ausgabe.trimEnd().split('\n').length === 2, ohne.ausgabe)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-lebenszeichen-warnung: OK')
