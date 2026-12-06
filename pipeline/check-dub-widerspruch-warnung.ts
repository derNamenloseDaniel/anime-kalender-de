/**
 * Zusicherungen zu `lib/dub-widerspruch-warnung.ts` (Regel DD-12 am Bestand) und zum Prüfskript `check-dub-widerspruch-bestand.ts`:
 * die Auswahl (MotN ganze Staffel, CR-Katalog „kein Deutsch“, Handbeleg und Urteil darüber, Teilbereiche), der Nenner, die Warnzeile samt Kürzung
 * und das Skript als Prozess in einer Wegwerf-Wurzel (`AK_ROOT`, liest nie den echten Bestand): Exit 0, Ergebniszeile, Schlusszeile, Warnzeile nur mit Treffer.
 * Fixture-Bestand, Kennungen ab 900000.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Bestand } from '../tools/daten-detektiv/laden.ts'
import { dubWiderspruchStand, dubWiderspruchZeilen, WARNUNG_WEGE } from './lib/dub-widerspruch-warnung.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const NF = (id: number) => `https://www.netflix.com/title/${id}`
const CR = (id: string) => `https://www.crunchyroll.com/series/${id}`
const weg = (platform: string, url: string, extra: Record<string, unknown> = {}) => ({ platform, url, dub: true, ...extra })
const titel = (id: number, streams: unknown[]) => ({ id, titleDe: `T${id}`, jpYear: 2020, episodes: 12, streams })
const motn = (titleId: number, platform: string, von: number, bis: number, deutsch = false) => ({ titleId, platform, deutsch, von, bis, stand: '2026-11-01' })
const serie = (seriesId: string, deutschImAngebot = false) => ({ seriesId, deutschImAngebot, staffeln: [{ name: 'Staffel 1', deutsch: 0, folgen: 12 }] })
const bestand = (titles: unknown[], motnTonspur: unknown[] = [], crDub: unknown[] = [], dubConfirmed = new Map<string, boolean>(), urteile = new Map<string, Set<string>>()): Bestand =>
  ({ titles, motnTonspur, crDub, dubConfirmed, urteile }) as unknown as Bestand

console.log('\nDD-12 Warnung: Auswahl')
{
  const s = dubWiderspruchStand(bestand(
    [
      titel(900001, [weg('netflix', NF(900001))]), // MotN ganze Staffel
      titel(900002, [weg('netflix', NF(900002))]),
      titel(900003, [weg('crunchyroll', CR('S900003'))]), // CR-Katalog ohne Deutsch
      titel(900004, [weg('crunchyroll', CR('S900004'))]),
      titel(900005, [weg('netflix', NF(900005))]), // Handbeleg darüber
      titel(900006, [weg('netflix', NF(900006))]),
      titel(900007, [weg('netflix', NF(900007))]), // gemessenes Urteil „deutsch“ darüber
      titel(900008, [weg('netflix', NF(900008))]),
      titel(900009, [weg('netflix', NF(900009))]), // MotN nur Teilbereich
      titel(900010, [weg('netflix', NF(900010))]),
      titel(900011, [weg('netflix', NF(900011), { dub: false })]), // Weg ohne „DE ✓“
      titel(900012, [weg('netflix', NF(900012), { dub: false })]),
      titel(900013, [weg('netflix', NF(900013))]), // keine Zweitquelle
      titel(900014, [weg('netflix', NF(900014))]),
      titel(900015, [weg('crunchyroll', CR('S900015'))]), // CR bietet Deutsch an
      titel(900016, [weg('crunchyroll', CR('S900016'))]),
    ],
    [
      motn(900001, 'netflix', 1, 12), motn(900002, 'netflix', 1, 12),
      motn(900005, 'netflix', 1, 12), motn(900006, 'netflix', 1, 12),
      motn(900007, 'netflix', 1, 12), motn(900008, 'netflix', 1, 12),
      motn(900009, 'netflix', 1, 6), motn(900010, 'netflix', 3, 12),
      motn(900011, 'netflix', 1, 12), motn(900012, 'netflix', 1, 12),
    ],
    [serie('S900003'), serie('S900004'), serie('S900015', true), serie('S900016', true)],
    new Map([['900005|netflix', true], ['900006|netflix', true]]),
    new Map([['900007|netflix', new Set(['deutsch'])], ['900008|netflix', new Set(['deutsch'])]]),
  ))
  pruefe('Treffer: die zwei MotN-Wege und die zwei CR-Wege, in Bestandsreihenfolge', JSON.stringify(s.wege) === JSON.stringify(['900001|netflix', '900002|netflix', '900003|crunchyroll', '900004|crunchyroll']), s.wege)
  pruefe('Nenner: jeder Weg mit Haken und Zweitquelle (je 2 Treffer MotN, Treffer CR, Handbeleg, Urteil, Teilbereich, CR-Deutsch) = 12, nicht Weg ohne Haken oder ohne Zweitquelle', s.geprueft === 12, s.geprueft)
  pruefe('die Warnzeile nennt Zahl, Nenner und alle vier Wege', s.zeile.startsWith('⚠ WARNUNG Weg „deutsch“ gegen Zweitquelle: 4 von 12 ') && s.zeile.includes('(900001|netflix, 900002|netflix, 900003|crunchyroll, 900004|crunchyroll)'), s.zeile)
  const frei = dubWiderspruchStand(bestand([titel(900021, [weg('netflix', NF(900021))]), titel(900022, [weg('netflix', NF(900022))])], [motn(900021, 'netflix', 1, 12, true), motn(900022, 'netflix', 1, 12, true)]))
  pruefe('ohne Treffer (MotN sagt Deutsch): leere Zeile, 2 geprüft', frei.zeile === '' && frei.geprueft === 2 && frei.wege.length === 0, frei)
}

console.log('\nDD-12 Warnung: Kürzung')
{
  const viele = (n: number) => bestand(
    Array.from({ length: n }, (_, i) => titel(900100 + i, [weg('netflix', NF(900100 + i))])),
    Array.from({ length: n }, (_, i) => motn(900100 + i, 'netflix', 1, 12)),
  )
  const sieben = dubWiderspruchStand(viele(WARNUNG_WEGE + 2))
  pruefe('mehr als die Kürzungsgrenze: die Zeile nennt genau fünf Wege und „…“, das Ergebnis alle sieben', sieben.wege.length === 7 && sieben.zeile.includes('(900100|netflix, 900101|netflix, 900102|netflix, 900103|netflix, 900104|netflix, …)') && !sieben.zeile.includes('900105'), sieben.zeile)
  const fuenf = dubWiderspruchStand(viele(WARNUNG_WEGE))
  pruefe('genau fünf Treffer: kein „…“', fuenf.zeile.includes('900104|netflix)') && !fuenf.zeile.includes('…'), fuenf.zeile)
  const zeilen = dubWiderspruchZeilen(viele(2))
  pruefe('Ausgabezeilen: Ergebnis und eingerückte Warnung (die Schlusszeile druckt das Skript)', zeilen.length === 2 && zeilen[0] === 'Weg „deutsch“ gegen Zweitquelle (2 Wege geprüft): 2' && zeilen[1]!.startsWith('  ⚠ WARNUNG '), zeilen)
  const leer = dubWiderspruchZeilen(viele(0))
  pruefe('ohne Treffer: nur die Ergebniszeile', leer.length === 1 && leer[0] === 'Weg „deutsch“ gegen Zweitquelle (0 Wege geprüft): 0', leer)
}

console.log('\nDD-12 Warnung: Prüfskript als Prozess (Wegwerf-Wurzel)')
{
  const repo = fileURLToPath(new URL('..', import.meta.url))
  const wurzel = mkdtempSync(join(tmpdir(), 'dub-widerspruch-'))
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  const fuehre = (deutsch: boolean): { status: number | null; ausgabe: string; zeilen: string[] } => {
    writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify([titel(900301, [weg('netflix', NF(900301))]), titel(900302, [weg('netflix', NF(900302))])]))
    writeFileSync(join(wurzel, 'data/motn-tonspur.json'), JSON.stringify([motn(900301, 'netflix', 1, 12, deutsch), motn(900302, 'netflix', 1, 12, deutsch)]))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-dub-widerspruch-bestand.ts')], { cwd: wurzel, env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 120_000, windowsHide: true })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}`, zeilen: `${r.stdout}`.trimEnd().split('\n') }
  }
  try {
    const mit = fuehre(false)
    pruefe('mit Treffern: Exit 0, Ergebniszeile „2 Wege geprüft“ und Zahl 2, genau eine Warnzeile mit beiden Wegen, Schlusszeile VERSTÖSSE: 0',
      mit.status === 0 && mit.zeilen[0] === 'Weg „deutsch“ gegen Zweitquelle (2 Wege geprüft): 2' && mit.zeilen.filter((z) => z.includes('⚠ WARNUNG')).length === 1 && mit.ausgabe.includes('(900301|netflix, 900302|netflix)') && mit.zeilen[mit.zeilen.length - 1] === 'VERSTÖSSE: 0', mit.ausgabe)
    const ohne = fuehre(true)
    pruefe('ohne Treffer: Exit 0, Zahl 0, keine Warnzeile, nur Ergebnis- und Schlusszeile',
      ohne.status === 0 && ohne.zeilen.length === 2 && ohne.zeilen[0] === 'Weg „deutsch“ gegen Zweitquelle (2 Wege geprüft): 0' && !ohne.ausgabe.includes('⚠ WARNUNG') && ohne.zeilen[1] === 'VERSTÖSSE: 0', ohne.ausgabe)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\ncheck-dub-widerspruch-warnung: OK')
