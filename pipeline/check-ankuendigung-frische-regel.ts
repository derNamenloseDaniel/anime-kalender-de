/**
 * Zusicherungen zu `check-ankuendigung-frische-bestand.ts` und `lib/ankuendigung-frische.ts` (DD-20, künftiger Termin ohne Quelle der
 * letzten 90 Tage): erst die Regel mit Fixtures (zwei Glieder je Rolle), dann die Wache als eigener Prozess gegen eine Wegwerf-Wurzel
 * (`AK_ROOT`) mit festem `--heute`. Kennungen ab 900000, kein Bestand, keine Uhr.
 * Aufruf: npx tsx pipeline/check-ankuendigung-frische-regel.ts
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { liesMarken } from '../tools/quarantaene.mjs'
import type { Release } from '../shared/types.ts'
import { ankuendigungOhneFrischeQuelle, FRISCHE_TAGE, trenneGealtert } from './lib/ankuendigung-frische.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const HEUTE = '2026-12-18'
// 90 Tage vor HEUTE = 2026-09-19 (Grenztag, noch frisch); 2026-09-18 ist 91 Tage her.
const GRENZE = '2026-09-19'
const VOR_GRENZE = '2026-09-18'
const termin = (n: number, quellen: Record<string, unknown>[] | undefined, extra: Record<string, unknown> = {}): Release =>
  ({ slug: `probe-${n}`, titleId: 900000 + n, name: `Probe ${n}`, platform: 'netflix', releaseType: 'weekly', schedule: { firstEpisodeDate: '2027-02-01' }, sources: ['a', 'b'].slice(0, quellen?.length ?? 0), ...(quellen ? { quellen } : {}), ...extra }) as unknown as Release
const slugs = (r: Release[]): string[] => ankuendigungOhneFrischeQuelle(r, HEUTE).treffer.map((x) => x.slug)

console.log('Regel: künftiger Termin, den nichts mehr bestätigt')
{
  pruefe('Rot A: einzige Quelle 91 Tage alt', slugs([termin(1, [{ gesehenAm: VOR_GRENZE }])]).join() === 'probe-1' && FRISCHE_TAGE === 90)
  pruefe('Rot B: Termin ganz ohne Quellenangaben', slugs([termin(2, undefined)]).join() === 'probe-2')
  pruefe('Rot C: „aktuell“, aber zuletzt vor dem Grenztag gesehen', slugs([termin(3, [{ stand: 'aktuell', aktualisiertAm: '2026-08-01', gesehenAm: VOR_GRENZE }])]).join() === 'probe-3')
  pruefe('Rot D: Stand „angekuendigt“ rettet nicht, auch mit frischem gesehenAm', slugs([termin(4, [{ stand: 'angekuendigt', aktualisiertAm: '2026-08-01', gesehenAm: '2026-11-01' }])]).join() === 'probe-4')
  pruefe('Rot E: aktualisiertAm schlägt ein frisches gesehenAm', slugs([termin(5, [{ aktualisiertAm: '2026-08-27', gesehenAm: '2026-11-01' }])]).join() === 'probe-5')
  const gemischt = slugs([termin(6, [{ gesehenAm: VOR_GRENZE }]), termin(7, [{ gesehenAm: '2026-12-01' }]), termin(8, [{ gesehenAm: '2026-01-01' }, { veroeffentlichtAm: '2026-02-01' }])])
  pruefe('nur die alten schlagen an, auch bei drei Terminen (jüngste Quelle zählt)', gemischt.join() === 'probe-6,probe-8', gemischt)
  const m = ankuendigungOhneFrischeQuelle([termin(9, [{ gesehenAm: '2026-07-01' }, { veroeffentlichtAm: '2026-08-01' }], { platform: 'adn' })], HEUTE).treffer[0]
  pruefe('Treffer nennt Slug, Name, Anbieter, Termin, jüngste Quelle und Quellenzahl', m?.slug === 'probe-9' && m.name === 'Probe 9' && m.platform === 'adn' && m.termin === '2027-02-01' && m.juengste === '2026-08-01' && m.quellen === 2, m)
  const ohne = ankuendigungOhneFrischeQuelle([termin(2, undefined)], HEUTE).treffer[0]
  pruefe('Ohne Quellen fehlt „jüngste“ und die Quellenzahl ist 0', ohne?.juengste === undefined && ohne.quellen === 0, ohne)
}

console.log('\nRegel: bleibt still')
{
  pruefe('Grün A: Quelle genau am Grenztag (90 Tage) ist noch frisch', slugs([termin(1, [{ gesehenAm: GRENZE }])]).length === 0)
  pruefe('Grün B: jüngste von zwei Quellen ist frisch', slugs([termin(2, [{ gesehenAm: '2026-05-01' }, { gesehenAm: '2026-11-20' }])]).length === 0)
  pruefe('Grün C: aktualisiertAm frisch, gesehenAm uralt', slugs([termin(3, [{ aktualisiertAm: '2026-11-01', gesehenAm: '2026-01-01' }])]).length === 0)
  pruefe('Grün D: „aktuell“ mit frischem gesehenAm rettet eine alte Veröffentlichung', slugs([termin(4, [{ stand: 'aktuell', aktualisiertAm: '2026-08-01', gesehenAm: '2026-11-01' }])]).length === 0)
  pruefe('Grün E: „aktuell“ am Grenztag gesehen rettet noch', slugs([termin(5, [{ stand: 'aktuell', aktualisiertAm: '2026-08-01', gesehenAm: GRENZE }])]).length === 0)
  pruefe('Grün F: Termin heute oder vergangen ist nicht mehr „künftig“', slugs([termin(6, [{ gesehenAm: '2026-01-01' }], { schedule: { firstEpisodeDate: HEUTE } }), termin(7, [{ gesehenAm: '2026-01-01' }], { schedule: { firstEpisodeDate: '2026-10-01' } })]).length === 0)
  pruefe('Grün G: widerlegte Termine sind erledigt', slugs([termin(8, [{ gesehenAm: '2026-01-01' }], { widerlegt: { am: '2026-11-01' } }), termin(9, undefined, { widerlegt: { am: '2026-11-01' } })]).length === 0)
  const gez = ankuendigungOhneFrischeQuelle([termin(1, [{ gesehenAm: '2026-01-01' }]), termin(2, [{ gesehenAm: HEUTE }]), termin(3, [{ gesehenAm: '2026-01-01' }], { widerlegt: { am: HEUTE } }), termin(4, [{ gesehenAm: '2026-01-01' }], { schedule: { firstEpisodeDate: HEUTE } })], HEUTE)
  pruefe('geprueft zählt nur künftige, nicht widerlegte Termine (2 von 4)', gez.geprueft === 2 && gez.treffer.length === 1, gez)
}

console.log('\nRegel: nur gealtert oder eine Quelle verloren')
{
  const ALT = { aktualisiertAm: '2026-08-05', gesehenAm: '2026-08-06' }
  const AKTUELL = { ...ALT, stand: 'aktuell', gesehenAm: '2026-09-10' }
  const trenne = (jetzt: Release[], vorher: Release[]) => {
    const { gealtert, verloren } = trenneGealtert(ankuendigungOhneFrischeQuelle(jetzt, HEUTE).treffer, jetzt, vorher)
    return `${gealtert.map((t) => t.slug).join()}|${verloren.map((t) => t.slug).join()}`
  }
  pruefe('gleiche Quellen wie ausgeliefert: gealtert', trenne([termin(1, [ALT]), termin(2, [ALT])], [termin(2, [ALT]), termin(1, [ALT])]) === 'probe-1,probe-2|')
  pruefe('neuer Termin mit alter Quelle: Fehler, der gealterte daneben nicht', trenne([termin(1, [ALT]), termin(2, [ALT])], [termin(1, [ALT])]) === 'probe-1|probe-2')
  pruefe('frischere Quelle verloren: Fehler', trenne([termin(1, [ALT])], [termin(1, [ALT, { gesehenAm: '2026-12-01' }])]) === '|probe-1')
  pruefe('frischere Quelle verloren, sie stand vor der alten: Fehler', trenne([termin(1, [ALT])], [termin(1, [{ gesehenAm: '2026-12-01' }, ALT])]) === '|probe-1')
  pruefe('jüngere Quelle dazu, aber noch zu alt: gealtert', trenne([termin(1, [ALT, { gesehenAm: '2026-09-01' }])], [termin(1, [ALT])]) === 'probe-1|')
  pruefe('Sichtung der aktuellen Quelle verloren: Fehler', trenne([termin(1, [ALT])], [termin(1, [AKTUELL])]) === '|probe-1')
  pruefe('Sichtung zählt nur bei „aktuell“', trenne([termin(1, [ALT])], [termin(1, [{ ...AKTUELL, stand: 'ueberholt' }])]) === 'probe-1|')
  pruefe('ohne jede Quelle nie gealtert', trenne([termin(1, undefined), termin(2, [])], [termin(1, undefined), termin(2, [])]) === '|probe-1,probe-2')
  pruefe('alle Quellen verloren: Fehler', trenne([termin(1, undefined)], [termin(1, [ALT])]) === '|probe-1')
}

console.log('\nWache als Prozess (Wegwerf-Wurzel)')
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'ankuendigung-frische-'))
try {
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  const lauf = (releases: unknown[], args: string[] = ['--heute', HEUTE], ereignis: Record<string, string> = {}): { status: number | null; ausgabe: string } => {
    writeFileSync(join(wurzel, 'public/data/releases.json'), JSON.stringify(releases))
    const r = spawnSync(process.execPath, [join(repo, 'node_modules/tsx/dist/cli.mjs'), join(repo, 'pipeline/check-ankuendigung-frische-bestand.ts'), ...args], {
      encoding: 'utf8',
      timeout: 120_000,
      windowsHide: true,
      env: { ...process.env, GITHUB_EVENT_NAME: '', AK_ROOT: wurzel, ...ereignis },
    })
    return { status: r.status, ausgabe: `${r.stdout}${r.stderr}` }
  }
  const alt = [{ gesehenAm: '2026-03-01' }]
  const frisch = [{ gesehenAm: '2026-12-01' }]
  const rot = lauf([termin(1, alt), termin(2, frisch), termin(3, undefined)])
  pruefe('Rot: Exit 1, ✖-Zeile mit Slug, Zähler 2, der Nachbar probe-2 bleibt still', rot.status === 1 && rot.ausgabe.includes('VERSTÖSSE: 2') && rot.ausgabe.includes('✖ ankuendigung-frische') && rot.ausgabe.includes('probe-1') && rot.ausgabe.includes('probe-3') && !rot.ausgabe.includes('probe-2'), rot.ausgabe)
  pruefe('Ohne Git sagt die Wache, dass sie nichts vergleichen kann', rot.ausgabe.includes('Ausgelieferter Stand nicht lesbar'), rot.ausgabe)
  const marken = liesMarken(rot.ausgabe)
  pruefe('Rot: Marke je betroffenem Titel (900001, 900003), keine für den Nachbarn', marken.map((x) => x.titleId).sort().join() === '900001,900003' && marken.every((x) => x.pruefung === 'ankuendigung-frische' && x.grund.includes('2027-02-01')), marken)
  const gruen = lauf([termin(1, frisch), termin(2, [{ stand: 'aktuell', aktualisiertAm: '2026-03-01', gesehenAm: '2026-12-10' }]), termin(3, alt, { schedule: { firstEpisodeDate: '2026-10-01' } })])
  pruefe('Grün: Exit 0, keine Marke, Zähler der geprüften und aller Termine in der Ergebniszeile', gruen.status === 0 && liesMarken(gruen.ausgabe).length === 0 && gruen.ausgabe.includes('2 künftige Termine') && gruen.ausgabe.includes('von 3') && gruen.ausgabe.includes('VERSTÖSSE: 0'), gruen.ausgabe)
  // Der ausgelieferte Stand steht in Git: dieselben Termine mit denselben Quellen, probe-2 hatte eine frischere.
  const git = (...args: string[]) => execFileSync('git', ['-C', wurzel, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { timeout: 60_000, windowsHide: true, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] })
  lauf([termin(1, alt), termin(2, [{ gesehenAm: '2026-11-01' }]), termin(4, frisch)])
  git('init', '-q')
  git('add', 'public')
  git('commit', '-qm', 'Stand')
  const gealtert = lauf([termin(1, alt), termin(4, frisch)])
  pruefe('Nur gealtert: Exit 0, Slug genannt, keine Marke', gealtert.status === 0 && gealtert.ausgabe.includes('VERSTÖSSE: 0') && gealtert.ausgabe.includes('Nur gealtert') && gealtert.ausgabe.includes('probe-1') && gealtert.ausgabe.includes('jeder andere hat') && liesMarken(gealtert.ausgabe).length === 0, gealtert.ausgabe)
  const verloren = lauf([termin(1, alt), termin(2, alt), termin(3, alt)])
  pruefe('Quelle verloren und neu ohne Quelle: rot, nur diese beiden', verloren.status === 1 && verloren.ausgabe.includes('VERSTÖSSE: 2') && liesMarken(verloren.ausgabe).map((x) => x.titleId).join() === '900002,900003', verloren.ausgabe)
  pruefe('Ohne gealterten Termin kein Hinweis', !lauf([termin(1, frisch)]).ausgabe.includes('gealtert'))
  // Ein PR, der selbst Erzeugnisse mitbringt: `HEAD` (Merge-Commit) trägt schon den Verlust, die Basis (erster Elternteil) noch nicht.
  git('checkout', '-q', '-b', 'pr')
  const mitVerlust = [termin(1, alt), termin(2, alt), termin(4, frisch)]
  lauf(mitVerlust)
  git('commit', '-qam', 'PR mit Erzeugnissen')
  git('checkout', '-q', '-')
  git('commit', '-q', '--allow-empty', '-m', 'Basis weiter')
  const basis = git('rev-parse', 'HEAD').trim()
  git('merge', '-q', '--no-ff', '-m', 'Merge', 'pr')
  const imPr = lauf(mitVerlust, ['--heute', HEUTE], { GITHUB_EVENT_NAME: 'pull_request', GITHUB_SHA: git('rev-parse', 'HEAD').trim() })
  pruefe('PR-Ereignis: Verlust in den Erzeugnissen des PR ist rot, verglichen wird mit der PR-Basis', imPr.status === 1 && imPr.ausgabe.includes('VERSTÖSSE: 1') && liesMarken(imPr.ausgabe)[0]?.titleId === 900002 && imPr.ausgabe.includes(`Stand (${basis.slice(0, 10)})`), imPr.ausgabe)
  const imBau = lauf(mitVerlust, ['--heute', HEUTE], { GITHUB_EVENT_NAME: 'workflow_dispatch', GITHUB_SHA: git('rev-parse', 'HEAD').trim() })
  pruefe('Bestandsbau und Datenläufe: Vergleich mit HEAD', imBau.status === 0 && imBau.ausgabe.includes('Stand (HEAD)'), imBau.ausgabe)
  const gegenprobe = lauf(mitVerlust, ['--heute', HEUTE], { GITHUB_EVENT_NAME: 'pull_request', GITHUB_SHA: basis })
  pruefe('Gegenprobe auf der Basis (HEAD ist nicht der geprüfte Commit): Vergleich mit HEAD', gegenprobe.status === 0 && gegenprobe.ausgabe.includes('Stand (HEAD)'), gegenprobe.ausgabe)
  rmSync(join(wurzel, '.git'), { recursive: true, force: true })
  const spaeter = lauf([termin(1, frisch, { schedule: { firstEpisodeDate: '2027-12-01' } })], ['--heute', '2027-06-01'])
  pruefe('--heute wird gelesen: dieselbe Quelle ist ein halbes Jahr später zu alt', spaeter.status === 1 && spaeter.ausgabe.includes('probe-1'), spaeter.ausgabe)
  const schief = lauf([termin(1, frisch)], ['--heute', 'gestern'])
  pruefe('Ein unlesbares --heute ist rot, nicht still', schief.status === 1 && schief.ausgabe.includes('--heute'), schief.ausgabe)
  // Ohne --heute gilt der heutige Tag: Termine im Jahr 2101 sind immer künftig, Quellen von 2099 immer frisch, von 2020 immer alt.
  const fern = { schedule: { firstEpisodeDate: '2101-01-01' } }
  const ohneArg = lauf([termin(1, [{ gesehenAm: '2020-01-01' }], fern), termin(2, [{ gesehenAm: '2099-01-01' }], fern)], [])
  pruefe('Ohne --heute rechnet die Wache mit dem heutigen Tag: alte Quelle rot, Quelle aus 2099 still', ohneArg.status === 1 && ohneArg.ausgabe.includes('VERSTÖSSE: 1') && ohneArg.ausgabe.includes('probe-1') && !ohneArg.ausgabe.includes('probe-2'), ohneArg.ausgabe)
  pruefe('Die ✖-Zeile nennt Name, Anbieter, Slug, Termin, jüngste Quelle und Quellenzahl', rot.ausgabe.includes('✖ ankuendigung-frische: Probe 1 (netflix, probe-1): Termin 2027-02-01, jüngste Quelle 2026-03-01 (1 Quelle(n))') && rot.ausgabe.includes('jüngste Quelle ohne Datum (0 Quelle(n))'), rot.ausgabe)
  const leer = lauf([])
  pruefe('Leere Terminliste ist rot, nicht grün', leer.status === 1 && leer.ausgabe.includes('nichts zu prüfen'), leer.ausgabe)
  const blind = lauf([termin(1, alt, { schedule: { firstEpisodeDate: '2026-10-01' } }), termin(2, alt, { widerlegt: { am: '2026-11-01' } })])
  pruefe('Ohne einen einzigen künftigen Termin ist die Prüfung blind und rot', blind.status === 1 && blind.ausgabe.includes('blind'), blind.ausgabe)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt')
