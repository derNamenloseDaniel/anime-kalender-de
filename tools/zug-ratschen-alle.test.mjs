/**
 * Test: alle neun Grenzdateien des Bestandsbaus mit ihren echten Wächtern (tools/zug-ratschen.mjs). Der „Bestandsbau“ ruft auf main dieselben Befehle mit
 * `--festschreiben` auf wie tools/commit-data.sh und committet das Ergebnis. Ein Zug ohne neue Verstöße fährt, einer mit genau einem Verstoß je Wächter nicht.
 * Dauer rund 30 s, darum getrennt von tools/zug-abfahrt-ratschen.test.mjs. Aufruf: node tools/zug-ratschen-alle.test.mjs
 */
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { holeBotStand } from './zug-abfahrt.mjs'
import { npmErsatz, nurLinux, paketeAusRepo, welt } from './zug-ratschen-kulisse.mjs'

nurLinux('zug-ratschen-alle.test')

const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}
const wurzel = mkdtempSync(path.join(os.tmpdir(), 'zug-ratschen-alle-'))
// Nie im Repo stehen: ein falsch gestartetes `npm ci` leerte sonst dessen node_modules (26.12.2026, Mutant ohne cwd).
process.chdir(wurzel)
npmErsatz(path.join(wurzel, 'npm'))
const zeile = (o) => `${JSON.stringify(o, null, 2)}\n`
const HAND = path.posix.join('data', 'erstausgabe-von-hand.yaml')
const daten = (name) => path.posix.join('public', 'data', name)
const VIEL = { funktionen: 9999, dateien: 9999, ketten: 9999 }

/** Grenzdatei → Wächter samt Aufruf von `--festschreiben`, Ausgangsgrenze (reichlich) und eine Datei, die genau einen Verstoß bringt. */
const FAELLE = {
  'tools/umfang-grenzen.json': {
    skript: 'tools/umfang-pruefen.mjs',
    alt: { ueberlaenge: { pipeline: VIEL, shared: VIEL, 'web/src': VIEL, tools: VIEL } },
    verstoss: { 'web/src/kette.ts': 'export let a = 1; a = 2\n' },
  },
  'tools/design-klassen-grenzen.json': { skript: 'tools/design-klassen.mjs', alt: { vorkommen: { 'Hex in .ts': 999, 'Hex in .tsx': 999 } }, verstoss: { 'web/src/farbe.ts': "export const f = '#123456'\n" } },
  'tools/shared-ungetestet-grenzen.json': {
    skript: 'tools/shared-ungetestet.mjs',
    alt: { gesamt: 999, unberuehrt: 999, libGesamt: 9999, libUnberuehrt: 9999 },
    verstoss: { 'shared/neu.ts': 'export function neu900() {\n  return 1\n}\n' },
  },
  'tools/detektiv-ungetestet-grenze.json': {
    skript: 'tools/detektiv-ungetestet.mjs',
    alt: { gesamt: 9 },
    verstoss: { 'tools/daten-detektiv/regeln-neu.ts': "export function regelNeu() {\n  return regel('DD-90002', 1)\n}\n" },
  },
  'tools/stumme-pfade-grenzen.json': { skript: 'tools/stumme-pfade.mjs', alt: { code: { 'tools/stumm.mjs': 1 }, workflows: {} }, verstoss: { 'tools/stumm.mjs': 'try {\n  JSON.parse(1)\n} catch {}\n' } },
  'tools/uhr-in-tests-grenzen.json': {
    skript: 'tools/uhr-in-tests.mjs',
    alt: { erlaubt: 9, erlaubtIndirekt: 9, erlaubtVorgabe: 9, erlaubtLaufzeit: 9, erlaubtPipeline: 99, erlaubtIntern: 99 },
    verstoss: { 'tools/uhr.test.mjs': 'export const jetzt = new Date()\n' },
  },
  'tools/heute-utc-grenzen.json': { skript: 'tools/heute-utc.mjs', alt: { erlaubt: 9 }, verstoss: { 'tools/tag.mjs': 'export const tag = () => new Date().toISOString().slice(0, 10)\n' } },
  'tools/kalender-plausibilitaet-grenzen.json': {
    skript: 'pipeline/check-kalender-plausibilitaet-bestand.ts',
    alt: { vorkommen: { terminOhneBeleg: 1 }, bekannt: { terminOhneBeleg: ['alt'] } },
    verstoss: { [daten('releases.json')]: zeile([{ titleId: 900001, slug: 'ohne-quelle', schedule: { firstEpisodeDate: '2026-12-01' } }]) },
  },
  'tools/erstausgabe-abruf-grenze.json': {
    skript: 'pipeline/check-erstausgabe-ankuendigung-bestand.ts',
    alt: { erlaubt: 9 },
    verstoss: { [HAND]: "- anilistId: 900001\n  title: 'Beispiel'\n  von: '2026-01-01'\n  sources:\n    - https://example.invalid/a\n" },
  },
}
const GRENZEN = Object.keys(FAELLE)

const BASIS = {
  'shared/alt.ts': 'export function alt900() {\n  return 1\n}\n',
  'tools/daten-detektiv/regeln-alt.ts': "export function regelAlt() {\n  return regel('DD-90001', 1)\n}\n",
  'tools/alt.test.mjs': "export const genannt = [alt900, 'DD-90001']\n",
  'tools/stumm.mjs': 'export const nichts = 1\n',
  [HAND]: '[]\n',
  [path.posix.join('data', 'curated', '.gitkeep')]: '',
  ...Object.fromEntries(['titles', 'releases', 'events', 'news'].map((n) => [daten(`${n}.json`), '[]\n'])),
  [path.posix.join('data', 'urteile.json')]: '{}\n',
}

/** Ausgangsgrenze; bei den stummen Pfaden dürfen die mitkopierten echten Dateien ihre Altfälle behalten. */
const altVon = (g, kopiert) => (g === 'tools/stumme-pfade-grenzen.json' ? { workflows: {}, code: { ...Object.fromEntries(kopiert.map((p) => [p, 9])), ...FAELLE[g].alt.code } } : FAELLE[g].alt)

/** Wie `grenzen_festschreiben` in tools/commit-data.sh: jeder Wächter senkt seine Datei im Klon. */
function festschreiben(klon) {
  paketeAusRepo(klon)
  for (const { skript } of Object.values(FAELLE)) {
    const vorspann = skript.endsWith('.ts') ? ['--import', 'tsx'] : []
    const env = { ...process.env, GITHUB_EVENT_NAME: '', GITHUB_BASE_REF: '', NODE_OPTIONS: '' }
    execFileSync(process.execPath, [...vorspann, skript, '--festschreiben'], { cwd: klon, encoding: 'utf8', env, timeout: 120_000, stdio: ['ignore', 'pipe', 'pipe'] })
  }
  rmSync(path.join(klon, 'node_modules'))
}

/** Fahrt mit `zug`, während der Kette senkt der Bestandsbau alle neun Grenzen; danach die Abfahrt. */
function fahre(name, zug) {
  const w = welt(path.join(wurzel, name), {
    waechter: [...Object.values(FAELLE).map((f) => f.skript), 'eslint.stumm.config.js', 'tsconfig.json'],
    basis: (kopiert) => ({ ...BASIS, ...Object.fromEntries(GRENZEN.map((g) => [g, zeile({ _hinweis: 'Kulisse', ...altVon(g, kopiert) })])) }),
    zug,
  })
  const vorher = w.aufMain({}, { vorher: () => festschreiben(w.klon) })
  const geaendert = w.git(['diff', '--name-only', 'main~1', 'main']).trim().split('\n').sort()
  return { w, vorher, geaendert, r: holeBotStand(w.zaehlend, w.kopf) }
}

{
  const { w, vorher, geaendert, r } = fahre('haelt', { 'tools/neu.mjs': 'export const eins = 1\n' })
  pruefe('Kulisse: der Bestandsbau hat genau die neun Grenzdateien gesenkt', geaendert.join() === [...GRENZEN].sort().join(), geaendert)
  pruefe('Zug ohne neuen Verstoß → Abfahrt, alle neun nachgerechnet', r.art === 'geholt' && [...(r.grenzen ?? [])].sort().join() === [...GRENZEN].sort().join(), r)
  pruefe('main steht auf dem Merge und trägt die gesenkten Grenzen', w.ref('refs/heads/main') !== vorher && w.inhalt('main', GRENZEN[6]) === readFileSync(path.join(w.klon, GRENZEN[6]), 'utf8') && JSON.parse(w.inhalt('main', GRENZEN[6])).erlaubt === 0)
}
{
  const { w, vorher, r } = fahre('reisst', Object.assign({}, ...GRENZEN.map((g) => FAELLE[g].verstoss)))
  pruefe('ein Verstoß je Wächter → keine Abfahrt, main unverändert, kein Push', r.art === 'nein' && w.pushes.length === 0 && w.ref('refs/heads/main') === vorher, r)
  for (const g of GRENZEN) pruefe(`${g}: der Grund nennt sie`, r.grund?.includes(`${g}: `) && !r.grund.split(`${g}: `)[1].startsWith('Wächter ohne Urteil'), r.grund)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length > 0) {
  console.error(`zug-ratschen-alle.test: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('zug-ratschen-alle.test: alle Fälle grün')
