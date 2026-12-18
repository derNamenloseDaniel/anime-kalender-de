/**
 * Zusicherungen zu `check-jw-ton-ohne-weg-bestand.ts` und `lib/jw-ton-ohne-weg.ts` (DD-08, Titel ohne Weg und Termin, JustWatch nennt deutschen
 * Ton): erst die Regel und das Urteil mit Fixtures (zwei Glieder und mehr je Rolle), dann die Wache als eigener Prozess gegen eine Wegwerf-Wurzel
 * (`AK_ROOT`). Kennungen ab 900000, kein Bestand, keine Uhr.
 * Aufruf: npx tsx pipeline/check-jw-ton-ohne-weg-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Title } from '../shared/types.ts'
import { jwTonNeuGegenBekannt, jwTonOhneWeg, type JwAngebote } from './lib/jw-ton-ohne-weg.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (n: number, extra: Record<string, unknown> = {}): Title => ({ id: 900000 + n, slug: `probe-${n}`, titleDe: `Probe ${n}`, streams: [], ...extra }) as unknown as Title
const angebot = (anbieter: string, audio?: string[]) => ({ anbieter, ...(audio ? { audio } : {}) })
const jw = (n: number, ...a: Array<ReturnType<typeof angebot>>): JwAngebote => ({ [String(900000 + n)]: { angebote: a } })
const ids = (t: Title[], r: Array<{ titleId: number }>, j: JwAngebote): string[] => jwTonOhneWeg(t, r, j).treffer.map((x) => x.slug)

console.log('Regel: Titel ohne Weg, JustWatch kennt de-Ton')
{
  pruefe('Rot A: nichts da, ein Anbieter mit de', ids([titel(1)], [], jw(1, angebot('Netflix', ['de', 'ja']))).join() === 'probe-1')
  pruefe('Rot B: leere watchLinks zählen als kein Weg', ids([titel(2, { watchLinks: [] })], [], jw(2, angebot('Prime', ['de']))).join() === 'probe-2')
  pruefe('Rot C: Release gehört einem anderen Titel, der Kandidat bleibt', ids([titel(3)], [{ titleId: 900099 }], jw(3, angebot('Prime', ['de']))).join() === 'probe-3')
  const m = jwTonOhneWeg([titel(4)], [], jw(4, angebot('Netflix', ['de']), angebot('Netflix', ['de']), angebot('Prime', ['ja']), angebot('Disney+', ['ja', 'de'])))
  pruefe('Treffer nennt Kennung, Slug, Namen und je Anbieter mit de einmal (Netflix, Disney+), nicht den japanischen', m.treffer[0].id === 900004 && m.treffer[0].name === 'Probe 4' && m.treffer[0].anbieter.join() === 'Netflix,Disney+', m)
  const namen = jwTonOhneWeg([titel(5, { titleDe: undefined, titleRomaji: 'Romaji 5' })], [], jw(5, angebot('A', ['de'])))
  pruefe('Name fällt auf Romaji zurück', namen.treffer[0].name === 'Romaji 5', namen)
  const englisch = jwTonOhneWeg([titel(6, { titleDe: undefined, titleEn: 'English 6' }), titel(7, { titleDe: undefined })], [], { ...jw(6, angebot('A', ['de'])), ...jw(7, angebot('A', ['de'])) })
  pruefe('Name fällt auf Englisch, zuletzt auf die Kennung (als Text) zurück', englisch.treffer[0].name === 'English 6' && englisch.treffer[1].name === '900007', englisch)
}

console.log('\nRegel: bleibt still')
{
  const de = (n: number) => jw(n, angebot('Netflix', ['de']))
  pruefe('Grün A: ein Stream ist ein Weg', ids([titel(1, { streams: [{ platform: 'Prime', url: 'https://p/1' }] })], [], de(1)).length === 0)
  pruefe('Grün B: ein Weglink ist ein Weg', ids([titel(2, { watchLinks: [{ platform: 'Netflix', url: 'https://n/2' }] })], [], de(2)).length === 0)
  pruefe('Grün C: ein Termin im Bestand', ids([titel(3)], [{ titleId: 900003 }], de(3)).length === 0)
  pruefe('Grün D: Angebotsstart gesetzt', ids([titel(4, { angebotSeit: '2026-10-01' })], [], de(4)).length === 0)
  pruefe('Grün E: JustWatch nur japanisch oder ohne Tonangabe', ids([titel(5), titel(6)], [], { ...jw(5, angebot('A', ['ja'])), ...jw(6, angebot('A')) }).length === 0)
  pruefe('Grün F: ohne Befund und mit Befund ohne Angebote', ids([titel(7), titel(8)], [], { '900008': {} }).length === 0)
  const z = jwTonOhneWeg([titel(1), titel(2, { streams: [{ platform: 'P', url: 'u' }] }), titel(3), titel(4)], [{ titleId: 900003 }], jw(1, angebot('A', ['de'])))
  pruefe('geprueft zählt nur Titel ohne Weg und Termin (2 von 4), Treffer 1', z.geprueft === 2 && z.treffer.length === 1, z)
}

console.log('\nUrteil: bekannt beim Detektiv')
{
  const t = jwTonOhneWeg([titel(1), titel(2), titel(3)], [], { ...jw(1, angebot('A', ['de'])), ...jw(2, angebot('A', ['de'])), ...jw(3, angebot('A', ['de'])) }).treffer
  const alle = jwTonNeuGegenBekannt(t, new Set())
  pruefe('Rot A: ohne Bekannt-Liste ist jeder Fund neu (3)', alle.neu.length === 3 && alle.vomDetektiv === 0, alle)
  const teil = jwTonNeuGegenBekannt(t, new Set(['900001', '900003']))
  pruefe('Rot B: Bekannt-Liste nimmt 900001 und 900003 aus, 900002 bleibt neu', teil.neu.map((x) => x.id).join() === '900002' && teil.vomDetektiv === 2, teil)
  const still = jwTonNeuGegenBekannt(t, new Set(['900001', '900002', '900003', '900009']))
  pruefe('Grün A: alles bekannt, ein fremder Schlüssel stört nicht', still.neu.length === 0 && still.vomDetektiv === 3, still)
  const leer = jwTonNeuGegenBekannt([], new Set(['900001']))
  pruefe('Grün B: ohne Funde nichts neu', leer.neu.length === 0 && leer.vomDetektiv === 0, leer)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'jw-ton-ohne-weg-'))
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  const lauf = (titles: unknown[], releases: unknown[], justwatch: JwAngebote, detektiv: Record<string, unknown> | null): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(titles))
    writeFileSync(join(wurzel, 'public', 'data', 'releases.json'), JSON.stringify(releases))
    writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify(justwatch))
    writeFileSync(join(wurzel, 'data', 'detektiv-bekannt.json'), JSON.stringify(detektiv ? { 'DD-08': detektiv } : {}))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-jw-ton-ohne-weg-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const de = { ...jw(1, angebot('Netflix', ['de'])), ...jw(2, angebot('Prime', ['de'])), ...jw(3, angebot('Prime', ['de'])), ...jw(5, angebot('Prime', ['de'])) }
  const rot = lauf([titel(1), titel(2), titel(3), titel(4), titel(5, { streams: [{ platform: 'P', url: 'u' }] })], [], de, { '900003': { grund: 'x' } })
  pruefe('Rot: Exit 1, ✖-Zeilen für Probe 1 und Probe 2 mit Anbieter, Zähler 2; Bekannter (3), Titel ohne Befund (4) und Titel mit Stream (5) bleiben still',
    rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ jw-ton-ohne-weg: Probe 1 (probe-1)') && rot.ausgabe.includes('deutschen Ton bei Netflix') && rot.ausgabe.includes('Probe 2 (probe-2)') && !rot.ausgabe.includes('probe-3') && !rot.ausgabe.includes('probe-4') && !rot.ausgabe.includes('probe-5'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: Marke je neuem Fund (900001, 900002), keine für die Nachbarn', marken.map((x) => x.titleId).sort().join() === '900001,900002' && marken.every((x) => x.pruefung === 'jw-ton-ohne-weg'), marken)
  const gruen = lauf([titel(1), titel(2), titel(4)], [], { ...jw(1, angebot('A', ['de'])), ...jw(4, angebot('A', ['ja'])) }, { '900001': { grund: 'x' } })
  pruefe('Grün: Exit 0, keine Marke, Zähler 1 von 3 (1 beim Detektiv)', gruen.status === 0 && liesMarken(gruen.ausgabe).length === 0 && gruen.ausgabe.includes('1 von 3 Titeln') && gruen.ausgabe.includes('1 beim Detektiv') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const ohneListe = lauf([titel(1)], [], jw(1, angebot('A', ['de'])), null)
  pruefe('Ohne Bekannt-Liste ist der Fund rot', ohneListe.status === 1 && ohneListe.ausgabe.includes('VERSTÖSSE: 1'), ohneListe.ausgabe)
  const leer = lauf([], [], jw(1, angebot('A', ['de'])), null)
  pruefe('Leere Titelliste ist rot, nicht grün', leer.status === 1 && leer.ausgabe.includes('nichts zu prüfen'), leer.ausgabe)
  const ohneJw = lauf([titel(1)], [], {}, null)
  pruefe('Ohne JustWatch-Befunde ist die Prüfung rot, nicht grün', ohneJw.status === 1 && ohneJw.ausgabe.includes('nichts zu prüfen'), ohneJw.ausgabe)
  const blind = lauf([titel(1, { streams: [{ platform: 'P', url: 'u' }] }), titel(2, { angebotSeit: '2026-10-01' })], [], { ...jw(1, angebot('A', ['de'])), ...jw(2, angebot('A', ['de'])) }, null)
  pruefe('Ohne einen einzigen Titel ohne Weg ist die Prüfung blind und rot', blind.status === 1 && blind.ausgabe.includes('blind'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
