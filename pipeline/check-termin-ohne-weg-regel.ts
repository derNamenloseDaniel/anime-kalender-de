/**
 * Zusicherungen zu `check-termin-ohne-weg-bestand.ts` und `lib/termin-ohne-weg.ts` (DD-19, Termin bei einem Anbieter ohne Weg dorthin):
 * erst die Regel mit Fixtures (zwei Glieder je Rolle), dann die Wache als eigener Prozess gegen eine Wegwerf-Wurzel (`AK_ROOT`).
 * Kennungen ab 900000, kein Bestand. Termine liegen 2020 (vergangen) oder 2099 (künftig), die Wache liest die echte Uhr.
 * Aufruf: npx tsx pipeline/check-termin-ohne-weg-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Release, Title } from '../shared/types.ts'
import { STREAM_PLATTFORMEN, terminOhneWeg } from './lib/termin-ohne-weg.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-06-01'
const weg = (platform: string): Record<string, unknown> => ({ platform, url: `https://example.org/${platform}`, language: 'de' })
const titel = (id: number, wege: string[], extra: Record<string, unknown> = {}): Title =>
  ({ id, titleEn: `Probe ${id}`, slug: `probe-${id}`, streams: wege.map(weg), ...extra }) as unknown as Title
const termin = (titleId: number, platform: string, datum = '2020-05-01', extra: Record<string, unknown> = {}): Release =>
  ({ slug: `probe-${titleId}-${platform}`, titleId, name: `Probe ${titleId}`, platform, releaseType: 'weekly', schedule: { firstEpisodeDate: datum }, ...extra }) as unknown as Release
const keine = (): undefined => undefined
const slugs = (t: Title[], r: Release[], marke: (x: Title) => string | undefined = keine): string[] => terminOhneWeg(t, r, HEUTE, marke).treffer.map((x) => x.slug)

console.log('Regel: Termin bei einem Anbieter, zu dem der Titel keinen Weg hat')
{
  pruefe('Rot A: Termin bei ADN, Titel nur bei Netflix', slugs([titel(900001, ['netflix'])], [termin(900001, 'adn')]).join() === 'probe-900001-adn')
  pruefe('Rot B: Termin bei Prime, Titel ganz ohne Weg', slugs([titel(900002, [])], [termin(900002, 'primevideo')]).join() === 'probe-900002-primevideo')
  pruefe('Rot C: Aniverse-Kanal ohne Beleg der deutschen Fassung (aniSearch nur „p“ geplant)', slugs([titel(900003, [])], [termin(900003, 'primevideo', '2020-05-01', { kanal: 'Aniverse' })], () => 'p').join() === 'probe-900003-primevideo')
  const gemischt = slugs([titel(900001, ['adn']), titel(900004, ['adn'])], [termin(900001, 'adn'), termin(900004, 'netflix'), termin(900001, 'joyn')])
  pruefe('nur die Termine ohne Weg schlagen an, auch bei zwei Titeln', gemischt.join() === 'probe-900004-netflix,probe-900001-joyn', gemischt)
  const m = terminOhneWeg([titel(900001, [], { entfernteStreams: [{ ...weg('adn'), entferntAm: '2026-03-02' }] })], [termin(900001, 'adn')], HEUTE, keine).treffer[0]
  pruefe('Treffer nennt Slug, Name, Kennung, Anbieter, Termin und den Tag der Entfernung', m?.slug === 'probe-900001-adn' && m.name === 'Probe 900001' && m.titleId === 900001 && m.platform === 'adn' && m.termin === '2020-05-01' && m.entferntAm === '2026-03-02', m)
  pruefe('Anbieterliste enthält Streaming, aber weder Kino, TV noch Disc', STREAM_PLATTFORMEN.has('adn') && STREAM_PLATTFORMEN.has('joyn') && !STREAM_PLATTFORMEN.has('kino') && !STREAM_PLATTFORMEN.has('tv'))
}

console.log('\nRegel: bleibt still')
{
  const t = [titel(900001, ['adn'])]
  pruefe('Grün A: Titel hat einen Weg zum Anbieter des Termins', slugs(t, [termin(900001, 'adn')]).length === 0)
  pruefe('Grün B: der Termin trägt eine eigene Adresse (platformUrl)', slugs([titel(900002, [])], [termin(900002, 'netflix', '2020-05-01', { platformUrl: 'https://example.org/n' })]).length === 0)
  pruefe('Grün C: widerlegter Termin zählt nicht', slugs([titel(900002, [])], [termin(900002, 'netflix', '2020-05-01', { widerlegt: { am: '2020-06-01', grund: 'x', gemeldet: false } })]).length === 0)
  pruefe('Grün D: künftiger Termin zählt nicht, der Starttag selbst schon', slugs([titel(900002, [])], [termin(900002, 'netflix', '2099-01-01')]).length === 0 && slugs([titel(900002, [])], [termin(900002, 'netflix', HEUTE)]).length === 1)
  pruefe('Grün E: Kino, TV und Disc sind keine Streaming-Termine', slugs([titel(900002, [])], [termin(900002, 'kino'), termin(900002, 'tv'), termin(900002, 'amazon', '2020-05-01', { releaseType: 'disc' })]).length === 0)
  pruefe('Grün F: Termin ohne Titel im Bestand bleibt still', slugs(t, [termin(900009, 'adn')]).length === 0)
  const kanal = (extra: Record<string, unknown> = {}): Release => termin(900003, 'primevideo', '2020-05-01', { kanal: 'aniverse', ...extra })
  pruefe('Grün G: Aniverse-Kanal mit deutscher Erstausgabe (synchro) ist gewollt', slugs([titel(900003, [], { deErstausgabe: { von: '2020-01-01', synchro: true } })], [kanal()]).length === 0)
  pruefe('Grün H: Aniverse-Kanal mit aniSearch „d“ oder „c“ ist gewollt, auch groß geschrieben', slugs([titel(900003, [])], [kanal()], () => 'd').length === 0 && slugs([titel(900003, [])], [kanal({ kanal: 'Aniverse' })], () => 'c').length === 0)
  pruefe('Grün I: andere Kanäle sind nicht ausgenommen', slugs([titel(900003, [], { deErstausgabe: { synchro: true } })], [kanal({ kanal: 'Crunchyroll' })], () => 'd').length === 1)
  const z = terminOhneWeg([titel(900001, ['adn'])], [termin(900001, 'adn'), termin(900001, 'kino'), termin(900001, 'adn', '2099-01-01'), termin(900001, 'adn', '2020-05-01', { widerlegt: { am: 'x', grund: 'x', gemeldet: false } })], HEUTE, keine)
  pruefe('geprueft zählt nur vergangene, nicht widerlegte Streaming-Termine', z.geprueft === 1, z)
  const k = terminOhneWeg([titel(900003, [])], [termin(900003, 'primevideo', '2020-05-01', { kanal: 'aniverse' })], HEUTE, () => 'd')
  pruefe('ausgenommene Kanal-Termine zählen nicht als geprüft', k.geprueft === 0 && k.treffer.length === 0, k)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'termin-ohne-weg-'))
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'), { recursive: true })
  const lauf = (titles: unknown[], releases: unknown[], marken: Record<string, string> = {}, ids: Record<string, string> = {}): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titles))
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    writeFileSync(join(wurzel, 'data/anisearch-dubs.json'), JSON.stringify(marken))
    writeFileSync(join(wurzel, 'data/anisearch-dub-ids.json'), JSON.stringify(ids))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-termin-ohne-weg-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const titles = [titel(900001, ['netflix']), titel(900002, ['adn']), titel(900003, [])]
  const rot = lauf(titles, [termin(900001, 'adn'), termin(900002, 'adn'), termin(900003, 'primevideo')])
  pruefe('Rot: Exit 1, ✖-Zeile mit Kennung, Zähler 2, der Nachbar 900002 bleibt still', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ termin-ohne-weg') && rot.ausgabe.includes('(900001,') && rot.ausgabe.includes('(900003,') && !rot.ausgabe.includes('(900002,'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: Marke je betroffenem Titel (900001, 900003), keine für den Nachbarn', marken.map((x) => x.titleId).sort().join() === '900001,900003' && marken.every((x) => x.pruefung === 'termin-ohne-weg' && x.grund.includes('2020-05-01')), marken)
  const gruen = lauf(titles, [termin(900001, 'netflix'), termin(900002, 'adn'), termin(900003, 'primevideo', '2020-05-01', { platformUrl: 'https://example.org/p' })])
  pruefe('Grün: Exit 0, keine Marke, Zähler der geprüften und aller Termine in der Ergebniszeile', gruen.status === 0 && liesMarken(gruen.ausgabe).length === 0 && gruen.ausgabe.includes('3 vergangene Streaming-Termine') && gruen.ausgabe.includes('von 3') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  const kanal = termin(900003, 'primevideo', '2020-05-01', { kanal: 'Aniverse' })
  const ohneMarke = lauf(titles, [termin(900002, 'adn'), kanal])
  const mitMarke = lauf(titles, [termin(900002, 'adn'), kanal], { '900003': 'd' })
  pruefe('Marken-Datei der Wurzel wird gelesen: ohne Marke rot für 900003, mit Marke „d“ grün', ohneMarke.status === 1 && ohneMarke.ausgabe.includes('(900003,') && mitMarke.status === 0, [ohneMarke.ausgabe, mitMarke.ausgabe])
  const ueberId = lauf([titel(900002, ['adn']), titel(900003, [], { anisearchId: 77 })], [termin(900002, 'adn'), kanal], {}, { '77': 'c' })
  pruefe('Marke über die aniSearch-Kennung (dub-ids) nimmt den Kanal-Termin aus; Marke „p“ dort nicht', ueberId.status === 0 && lauf([titel(900002, ['adn']), titel(900003, [], { anisearchId: 77 })], [termin(900002, 'adn'), kanal], {}, { '77': 'p' }).status === 1, ueberId.ausgabe)
  const leerTitel = lauf([], [termin(900001, 'adn')])
  pruefe('Leere Titelliste ist rot, nicht grün', leerTitel.status === 1 && leerTitel.ausgabe.includes('nichts zu prüfen'), leerTitel.ausgabe)
  const leerTermine = lauf(titles, [])
  pruefe('Leere Terminliste ist rot, nicht grün', leerTermine.status === 1 && leerTermine.ausgabe.includes('nichts zu prüfen'), leerTermine.ausgabe)
  const blind = lauf(titles, [termin(900001, 'kino'), termin(900002, 'adn', '2099-01-01')])
  pruefe('Ohne einen einzigen vergangenen Streaming-Termin ist die Prüfung blind und rot', blind.status === 1 && blind.ausgabe.includes('blind'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
