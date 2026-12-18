/**
 * Zusicherungen zu `check-release-folgen-bestand.ts` und `lib/release-folgen.ts` (DD-02, Termin nennt mehr Folgen als der Titel hat,
 * 86 bei ADN 08.10.2026): erst die Regel und die Ratsche mit Fixtures (zwei Glieder je Rolle), dann die Wache als eigener Prozess
 * gegen eine Wegwerf-Wurzel (`AK_ROOT`). Kennungen ab 900000, kein Bestand.
 * Aufruf: npx tsx pipeline/check-release-folgen-regel.ts
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Release, Title } from '../shared/types.ts'
import { ratsche, releaseFolgenUeberTitel } from './lib/release-folgen.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const titel = (id: number, episodes?: number): Title => ({ id, titleEn: `Probe ${id}`, slug: `probe-${id}`, ...(episodes === undefined ? {} : { episodes }) }) as unknown as Title
const termin = (titleId: number, platform: string, episodeCount: number | undefined, extra: Record<string, unknown> = {}, schedule: Record<string, unknown> = {}): Release =>
  ({ slug: `probe-${titleId}-${platform}`, titleId, name: `Probe ${titleId}`, platform, releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-08-18', ...(episodeCount === undefined ? {} : { episodeCount }), ...schedule }, ...extra }) as unknown as Release
const slugs = (t: Title[], r: Release[]): string[] => releaseFolgenUeberTitel(t, r).treffer.map((x) => x.slug)

console.log('Regel: Termin nennt mehr Folgen als der Titel')
{
  pruefe('Rot A: 23 Folgen auf einem Titel mit 11 (86 bei ADN)', slugs([titel(900001, 11)], [termin(900001, 'adn', 23)]).join() === 'probe-900001-adn')
  pruefe('Rot B: eine Folge zu viel (13 auf 12) ist schon ein Treffer', slugs([titel(900002, 12)], [termin(900002, 'primevideo', 13)]).join() === 'probe-900002-primevideo')
  pruefe('Rot C: angenommene Folgenzahl eines TV-Termins zählt auch', slugs([titel(900003, 24)], [termin(900003, 'tv', 28, {}, { episodeCountAssumed: true })]).join() === 'probe-900003-tv')
  const gemischt = slugs([titel(900001, 11), titel(900004, 12)], [termin(900001, 'adn', 11), termin(900004, 'netflix', 24), termin(900001, 'primevideo', 12)])
  pruefe('nur die Termine über der Titelzahl schlagen an, auch bei zwei Titeln', gemischt.join() === 'probe-900004-netflix,probe-900001-primevideo', gemischt)
  const m = releaseFolgenUeberTitel([titel(900001, 11)], [termin(900001, 'adn', 23, { herkunft: 'Sammelartikel' }, { episodeCountAssumed: true })]).treffer[0]
  pruefe('Treffer nennt Slug, Name, Kennung, Anbieter, beide Zahlen, Annahme und Herkunft', m?.slug === 'probe-900001-adn' && m.name === 'Probe 900001' && m.titleId === 900001 && m.platform === 'adn' && m.folgen === 23 && m.titelFolgen === 11 && m.angenommen === true && m.herkunft === 'Sammelartikel', m)
}

console.log('\nRegel: bleibt still')
{
  const t = [titel(900001, 12)]
  pruefe('Grün A: genau so viele Folgen wie der Titel', slugs(t, [termin(900001, 'adn', 12)]).length === 0)
  pruefe('Grün B: weniger Folgen (laufende Staffel)', slugs(t, [termin(900001, 'adn', 6), termin(900001, 'netflix', 1)]).length === 0)
  pruefe('Grün C: Disc (eine Box trägt mehrere Staffeln)', slugs(t, [termin(900001, 'amazon', 24, { releaseType: 'disc' })]).length === 0)
  pruefe('Grün D: Teilbereich einer längeren Serie (firstEpisodeNumber)', slugs(t, [termin(900001, 'adn', 24, {}, { firstEpisodeNumber: 13 }), termin(900001, 'netflix', 20, {}, { firstEpisodeNumber: 5 })]).length === 0)
  pruefe('Grün E: Titel ohne Folgenzahl oder Titel fehlt', slugs([titel(900005), titel(900006, 0)], [termin(900005, 'adn', 24), termin(900006, 'adn', 24), termin(900007, 'adn', 24)]).length === 0)
  pruefe('Grün F: Termin ohne Folgenzahl', slugs(t, [termin(900001, 'adn', undefined), termin(900001, 'netflix', 0)]).length === 0)
  const g = releaseFolgenUeberTitel([titel(900001, 12), titel(900005)], [termin(900001, 'adn', 24), termin(900001, 'netflix', 6), termin(900005, 'adn', 24), termin(900001, 'amazon', 24, { releaseType: 'disc' }), termin(900001, 'tv', undefined)])
  pruefe('geprueft zählt nur Termine mit Folgenzahl an Titeln mit Folgenzahl, ohne Disc', g.geprueft === 2 && g.treffer.length === 1, g)
}

console.log('\nRatsche')
{
  const a = releaseFolgenUeberTitel([titel(900001, 11), titel(900002, 12)], [termin(900001, 'adn', 23), termin(900002, 'netflix', 24)]).treffer
  const r = ratsche(a, { 'probe-900001-adn': 'Grund', 'probe-900009-adn': 'Grund' })
  pruefe('neu: nur der Fund, der nicht in der Liste steht', r.neu.map((x) => x.slug).join() === 'probe-900002-netflix', r.neu)
  pruefe('veraltet: nur der Eintrag, den kein Fund mehr trifft', r.veraltet.join() === 'probe-900009-adn', r.veraltet)
  const leer = ratsche(a, {})
  pruefe('ohne Liste ist jeder Fund neu, nichts veraltet', leer.neu.length === 2 && leer.veraltet.length === 0, leer)
  const alle = ratsche(a, { 'probe-900001-adn': 'a', 'probe-900002-netflix': 'b' })
  pruefe('alle bekannt: nichts neu, nichts veraltet', alle.neu.length === 0 && alle.veraltet.length === 0, alle)
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'release-folgen-'))
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  mkdirSync(join(wurzel, 'tools'), { recursive: true })
  const lauf = (titles: unknown[], releases: unknown[], bekannt: Record<string, string>): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(titles))
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    writeFileSync(join(wurzel, 'tools/release-folgen-bekannt.json'), JSON.stringify(bekannt))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-release-folgen-bestand.ts')], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const titles = [titel(900001, 11), titel(900002, 12), titel(900003, 24)]
  const rot = lauf(titles, [termin(900001, 'adn', 23), termin(900002, 'netflix', 12), termin(900003, 'primevideo', 30)], {})
  pruefe('Rot: Exit 1, ✖-Zeile mit Kennung, Zähler 2, der Nachbar 900002 bleibt still', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ release-folgen') && rot.ausgabe.includes('(900001,') && rot.ausgabe.includes('(900003,') && !rot.ausgabe.includes('(900002,'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: Marke je betroffenem Titel (900001, 900003), keine für den Nachbarn', marken.map((x) => x.titleId).sort().join() === '900001,900003' && marken.every((x) => x.pruefung === 'release-folgen' && x.grund.includes('Folgen')), marken)
  const teil = lauf(titles, [termin(900001, 'adn', 23), termin(900003, 'primevideo', 30)], { 'probe-900001-adn': 'Grund' })
  pruefe('Rot trotz Ratsche: nur der unbekannte Fund 900003 schlägt an, Zähler 1, eine Marke', teil.status === 1 && teil.ausgabe.includes('VERSTÖSSE: 1') && teil.ausgabe.includes('(900003,') && !teil.ausgabe.includes('(900001,') && liesMarken(teil.ausgabe).length === 1, teil.ausgabe)
  const bekannt = lauf(titles, [termin(900001, 'adn', 23), termin(900003, 'primevideo', 30)], { 'probe-900001-adn': 'Grund', 'probe-900003-primevideo': 'Grund' })
  pruefe('Grün: beide Funde in der Ratsche, Exit 0, keine Marke, Zähler in der Ergebniszeile', bekannt.status === 0 && liesMarken(bekannt.ausgabe).length === 0 && bekannt.ausgabe.includes('2 Termine mit Folgenzahl') && bekannt.ausgabe.includes('2 über der Titelzahl') && bekannt.ausgabe.includes('VERSTÖSSE: 0'), bekannt.ausgabe)
  const alt = lauf(titles, [termin(900001, 'adn', 11)], { 'probe-900001-adn': 'Grund', 'probe-900002-netflix': 'Grund' })
  pruefe('Veralteter Eintrag: Exit 0, aber ⚠ WARNUNG mit beiden Schlüsseln der Liste, die nichts treffen', alt.status === 0 && alt.ausgabe.includes('⚠ WARNUNG Release-Folgen: 2 Einträge') && alt.ausgabe.includes('probe-900001-adn, probe-900002-netflix'), alt.ausgabe)
  const leerTitel = lauf([], [termin(900001, 'adn', 23)], {})
  pruefe('Leere Titelliste ist rot, nicht grün', leerTitel.status === 1 && leerTitel.ausgabe.includes('nichts zu prüfen'), leerTitel.ausgabe)
  const leerTermine = lauf(titles, [], {})
  pruefe('Leere Terminliste ist rot, nicht grün', leerTermine.status === 1 && leerTermine.ausgabe.includes('nichts zu prüfen'), leerTermine.ausgabe)
  const blind = lauf([titel(900001), titel(900002)], [termin(900001, 'adn', 23), termin(900002, 'netflix', 12)], {})
  pruefe('Ohne einen Termin an einem Titel mit Folgenzahl ist die Prüfung blind und rot', blind.status === 1 && blind.ausgabe.includes('blind'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
