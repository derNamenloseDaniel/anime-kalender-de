/**
 * Zusicherungen zu `check-geteilt-vermerk-bestand.ts` und `lib/geteilt-vermerk.ts` (DD-18, `sharedWith` am Weg): erst die Regel mit Fixtures (zwei Glieder
 * und mehr je Rolle), dann die Wache als eigener Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`). Kennungen ab 900000, kein Bestand, keine Uhr.
 * Aufruf: npx tsx pipeline/check-geteilt-vermerk-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { StreamLink, Title } from '../shared/types.ts'
import { geteiltVermerkAbweichungen } from './lib/geteilt-vermerk.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const CR = 'https://www.crunchyroll.com/de/series/PROBE900001/probe'
const CR2 = 'https://www.crunchyroll.com/de/series/PROBE900002/probe'
const weg = (url: string, platform = 'crunchyroll', sharedWith?: number): StreamLink => ({ platform, url, zugang: 'abo', ...(sharedWith ? { sharedWith } : {}) }) as unknown as StreamLink
const titel = (n: number, streams: StreamLink[]): Title => ({ id: 900000 + n, slug: `probe-${n}`, titleDe: `Probe ${n}`, streams }) as unknown as Title
const stand = (titles: Title[]): string[] => geteiltVermerkAbweichungen(titles).abweichungen.map((a) => `${a.titleId}:${a.ist}:${a.steht ?? '-'}`)

console.log('Regel: Vermerk falsch')
{
  const cafe = stand([titel(1, [weg(CR)]), titel(2, [weg(CR)])])
  pruefe('Rot A: zwei Staffeln auf einer Seite ohne Vermerk (Café Terrace): beide Wege gemeldet, ist 2, steht nichts', cafe.join() === '900001:2:-,900002:2:-', cafe)
  const zahl = stand([titel(3, [weg(CR, 'crunchyroll', 2)]), titel(4, [weg(CR, 'crunchyroll', 2)]), titel(5, [weg(CR, 'crunchyroll', 2)])])
  pruefe('Rot B: drei teilen, der Vermerk sagt 2 (Code Geass): alle drei gemeldet, ist 3', zahl.join() === '900003:3:2,900004:3:2,900005:3:2', zahl)
  const einzeln = stand([titel(6, [weg(CR, 'crunchyroll', 2)]), titel(7, [weg(CR2)])])
  pruefe('Rot C: Vermerk ohne Teiler (Rest nach entferntem Weg): gemeldet, ist 1, steht 2; der Nachbar bleibt still', einzeln.join() === '900006:1:2', einzeln)
  const halb = stand([titel(8, [weg(CR, 'crunchyroll', 2)]), titel(9, [weg(CR)])])
  pruefe('Rot D: nur einer der zwei Wege trägt den Vermerk (Iruma-kun): der ohne Vermerk wird gemeldet, der mit Vermerk nicht', halb.join() === '900009:2:-', halb)
  const prime = stand([titel(10, [weg('https://www.amazon.de/dp/B0PROBE900?tag=x-21', 'primevideo')]), titel(11, [weg('https://www.amazon.de/gp/video/detail/B0PROBE900', 'primevideo')])])
  pruefe('Rot E: Prime in zwei Schreibweisen ist eine Adresse (richten wie der Bau): beide ohne Vermerk gemeldet', prime.join() === '900010:2:-,900011:2:-', prime)
}

console.log('\nRegel: bleibt still')
{
  const gleich = stand([titel(1, [weg(CR, 'crunchyroll', 2)]), titel(2, [weg(CR, 'crunchyroll', 2)])])
  pruefe('Grün A: zwei Titel, Vermerk 2 an beiden', gleich.length === 0, gleich)
  const drei = stand([titel(3, [weg(CR, 'crunchyroll', 3)]), titel(4, [weg(CR, 'crunchyroll', 3)]), titel(5, [weg(CR, 'crunchyroll', 3), weg(CR2)])])
  pruefe('Grün B: drei Titel, Vermerk 3; ein Titel mit zweitem, nicht geteiltem Weg ohne Vermerk', drei.length === 0, drei)
  const einer = stand([titel(6, [weg(CR)]), titel(7, [weg(CR2)])])
  pruefe('Grün C: jeder Titel mit eigener Adresse, kein Vermerk', einer.length === 0, einer)
  const zweiWege = stand([titel(8, [weg(CR), weg(`${CR}/`), weg(CR)])])
  pruefe('Grün D: ein Titel mit derselben Adresse mehrfach teilt nichts (zählt Titel, nicht Wege)', zweiWege.length === 0, zweiWege)
  const plattform = stand([titel(9, [weg(CR, 'crunchyroll')]), titel(10, [weg(CR, 'netflix')])])
  pruefe('Grün E: gleiche Adresse bei anderer Plattform teilt nichts', plattform.length === 0, plattform)
  const ohne = stand([titel(11, [weg('')]), titel(12, [weg('')]), titel(13, [])])
  pruefe('Grün F: Wege ohne Adresse und Titel ohne Wege zählen nicht', ohne.length === 0, ohne)
  const prime = stand([titel(14, [weg('https://www.amazon.de/dp/B0PROBE901?tag=x-21', 'primevideo', 2)]), titel(15, [weg('https://www.amazon.de/gp/video/detail/B0PROBE901', 'primevideo', 2)])])
  pruefe('Grün G: Prime in zwei Schreibweisen mit Vermerk 2', prime.length === 0, prime)
}

console.log('\nRegel: Zähler')
{
  const m = geteiltVermerkAbweichungen([titel(1, [weg(CR), weg('')]), titel(2, [weg(CR)]), titel(3, [])])
  pruefe('geprueft zählt nur Wege mit Adresse (2), Abweichungen 2', m.geprueft === 2 && m.abweichungen.length === 2, m)
  pruefe('die Abweichung trägt Kennung, Plattform und Adresse', m.abweichungen[0].titleId === 900001 && m.abweichungen[0].platform === 'crunchyroll' && m.abweichungen[0].url === CR, m.abweichungen[0])
  const leer = geteiltVermerkAbweichungen([])
  pruefe('leere Liste: 0 geprüft, keine Abweichung', leer.geprueft === 0 && leer.abweichungen.length === 0, leer)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'geteilt-vermerk-'))
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  const lauf = (titles: unknown[]): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(titles))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-geteilt-vermerk-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const rot = lauf([titel(1, [weg(CR)]), titel(2, [weg(CR)]), titel(3, [weg(CR2, 'crunchyroll', 2)]), titel(4, [weg(CR2, 'crunchyroll', 2)]), titel(5, [weg('https://example.invalid/e', 'netflix', 2)])])
  pruefe('Rot: Exit 1, Zähler 3, ✖-Zeilen für 900001, 900002 und 900005; das Paar mit richtigem Vermerk bleibt still',
    rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 3') && rot.ausgabe.includes('✖ geteilt-vermerk: Titel 900001,') && rot.ausgabe.includes('Titel 900002,') && rot.ausgabe.includes('Titel 900005, netflix-Adresse https://example.invalid/e: 1 Titel im Bestand teilen sie, sharedWith sagt 2')
      && !rot.ausgabe.includes('Titel 900003') && !rot.ausgabe.includes('Titel 900004'), rot.ausgabe)
  pruefe('Rot: der fehlende Vermerk heißt „nichts“, der falsche nennt seine Zahl', rot.ausgabe.includes('2 Titel im Bestand teilen sie, sharedWith sagt nichts') && rot.ausgabe.includes('1 Titel im Bestand teilen sie, sharedWith sagt 2'), rot.ausgabe)
  pruefe('Rot: keine Titelmarke (der Titel bleibt im Bestand)', !rot.ausgabe.includes('quarantaene') && !rot.ausgabe.includes('QUARANTAENE'), rot.ausgabe)
  const gruen = lauf([titel(1, [weg(CR, 'crunchyroll', 2)]), titel(2, [weg(CR, 'crunchyroll', 2)]), titel(3, [weg(CR2)])])
  pruefe('Grün: Exit 0, 3 Wege geprüft, keine Abweichung', gruen.status === 0 && gruen.ausgabe.includes('an 3 Wegen mit Adresse') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const leer = lauf([])
  pruefe('Leere Titelliste ist rot, nicht grün', leer.status === 1 && leer.ausgabe.includes('nichts zu prüfen') && leer.ausgabe.includes('VERSTÖSSE: 1'), leer.ausgabe)
  const blind = lauf([titel(1, [weg(CR)]), titel(2, [weg(CR2)])])
  pruefe('Kein Weg trägt sharedWith: die Prüfung ist blind und rot (nicht „0 Abweichungen“)', blind.status === 1 && blind.ausgabe.includes('blind') && blind.ausgabe.includes('VERSTÖSSE: 1'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
