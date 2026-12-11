/**
 * Test des Laufwerkzeugs `tools/reihen-vergleich.mjs`. Die Rechnung dahinter (`reihen-vergleich-logik.mjs`) prüft `reihen-vergleich.test.mjs`; hier geht es um den Lauf:
 * Stände aus zwei Commits lesen (`git show`), `shared/titles.ts` aus dem jeweiligen Commit entpacken (`git archive`, Ablage `$TMPDIR/reihen-vergleich/<sha12>/`)
 * und mit `tsx` laden, Exit 0/1/2, die Ausgabe (Zusammenfassung, `+`/`-`/`~`, Schlusszeile, `--json`) und der Cache der Ablage.
 * Der Test baut ein Wegwerf-Repo mit drei Commits (echtes git, kein Netz): c1 = Daten A mit Beschriftung „Staffel n“, c2 = dieselben Daten, Beschriftung „Season n“
 * (Regeländerung bei unveränderten Daten), c3 = Daten B (eine Reihe weg, eine neu), Beschriftung wie c1. Die Ablage liegt in einem Wegwerf-`TMPDIR`.
 * Aufruf: node tools/reihen-vergleich-lauf.test.mjs
 */
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}

/** Titelmodul-Ersatz im Commit: Beschriftung „<Präfix> <Position>“, Stand „<Position>/<Anzahl>“. */
const titelModul = (praefix) => `export const reihenVertreter = (g: { id: number; name: string }[]) => g[0]
export const ohneStaffelEins = (n: string) => n
export const reihenAnfang = (kopf: string) => kopf
export const hauptstaffeln = <T>(g: T[]) => g
export const staffelBeschriftungen = (g: { id: number }[]) => new Map(g.map((m, i) => [m.id, '${praefix} ' + (i + 1)]))
export const staffelStaende = (g: { id: number }[]) => new Map(g.map((m, i) => [m.id, { staffel: i + 1, von: g.length }]))
`
const reihe = (a, b, name) => [{ id: a, name }, { id: b, name: `${name} 2` }]
const datenA = { 1: reihe(1, 2, 'Alpha'), 5: reihe(5, 6, 'Beta') }
const datenB = { 1: reihe(1, 2, 'Alpha'), 9: reihe(9, 10, 'Gamma') }
const kurz = (sha) => sha.slice(0, 12)

const repo = mkdtempSync(join(tmpdir(), 'reihen-lauf-'))
const ablageWurzel = mkdtempSync(join(tmpdir(), 'reihen-ablage-'))
const git = (...a) => execFileSync('git', ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8', timeout: 60000, windowsHide: true }).trim()
const schreibe = (pfad, text) => {
  mkdirSync(dirname(join(repo, pfad)), { recursive: true })
  writeFileSync(join(repo, pfad), text)
}
const stand = (praefix, franchises) => {
  schreibe('shared/titles.ts', titelModul(praefix))
  schreibe('public/data/franchises.json', JSON.stringify(franchises))
  const titel = Object.values(franchises).flat().map((m) => ({ id: m.id, titleDe: m.name }))
  schreibe('public/data/titles.json', JSON.stringify(titel))
  git('add', 'shared', 'public')
  git('commit', '-q', '-m', `stand ${praefix}`)
  return git('rev-parse', 'HEAD')
}
const lauf = (...args) => spawnSync(process.execPath, [join(repo, 'tools/reihen-vergleich.mjs'), ...args], {
  cwd: repo,
  encoding: 'utf8',
  timeout: 120000,
  windowsHide: true,
  env: { ...process.env, TMPDIR: ablageWurzel, TMP: ablageWurzel, TEMP: ablageWurzel },
})

try {
  git('init', '-q')
  mkdirSync(join(repo, 'tools'))
  copyFileSync(join(hier, 'reihen-vergleich.mjs'), join(repo, 'tools/reihen-vergleich.mjs'))
  copyFileSync(join(hier, 'reihen-vergleich-logik.mjs'), join(repo, 'tools/reihen-vergleich-logik.mjs'))
  symlinkSync(resolve(hier, '../node_modules'), join(repo, 'node_modules'), 'dir')
  const c1 = stand('Staffel', datenA)
  const c2 = stand('Season', datenA)
  const c3 = stand('Staffel', datenB)

  // Ein halb entpackter Ordner (Abbruch) wird vor dem Entpacken entfernt.
  mkdirSync(join(ablageWurzel, 'reihen-vergleich', kurz(c1)), { recursive: true })
  writeFileSync(join(ablageWurzel, 'reihen-vergleich', kurz(c1), 'rest.txt'), 'halb')

  const gleich = lauf(c1, c1)
  pruefe('gleicher Stand: Exit 0 und Zeile „gleich“ mit beiden Kurzhashes', gleich.status === 0 && gleich.stdout.trim() === `gleich: 2 Reihen, ${kurz(c1)} gegen ${kurz(c1)}`, [gleich.status, gleich.stdout, gleich.stderr])
  pruefe('halber Ordner entfernt, Titelmodul entpackt', !existsSync(join(ablageWurzel, 'reihen-vergleich', kurz(c1), 'rest.txt')) && existsSync(join(ablageWurzel, 'reihen-vergleich', kurz(c1), 'shared/titles.ts')) && !existsSync(join(ablageWurzel, 'reihen-vergleich', kurz(c1), 'shared.tar')))

  const regel = lauf(c1, c2)
  const z = regel.stdout.split('\n')
  pruefe('Regeländerung bei gleichen Daten: Exit 1', regel.status === 1, [regel.status, regel.stderr])
  pruefe('Zusammenfassung: 0 neu, 0 weg, 2 geändert, 0 gleich', z[0] === 'Reihen: 0 neu, 0 weg, 2 geändert, 0 gleich', z)
  pruefe('Reihe 1: Beschriftung „Staffel 1“ wird „Season 1“, mit dem Namen des Glieds', z.some((l) => l.startsWith('  ~ 1 Alpha: ') && l.includes('beschriftung „Alpha“: "Staffel 1" → "Season 1"') && l.includes('beschriftung „Alpha 2“: "Staffel 2" → "Season 2"')), z)
  pruefe('Schlusszeile: VERSCHIEDEN mit Kandidat gegen Basis', z.includes(`VERSCHIEDEN — ${kurz(c2)} gegen ${kurz(c1)}`), z)

  const daten = lauf(c1, c3)
  const zd = daten.stdout.split('\n')
  pruefe('Datenänderung: Exit 1, eine Reihe neu, eine weg, eine gleich', daten.status === 1 && zd[0] === 'Reihen: 1 neu, 1 weg, 0 geändert, 1 gleich', [daten.status, zd[0]])
  pruefe('neue und entfernte Reihe mit Schlüssel, Name und Zahl der Titel', zd.includes('  + 9 Gamma (2 Titel)') && zd.includes('  - 5 Beta (2 Titel)'), zd)

  const jsonGleich = lauf(c1, c1, '--json')
  const jg = JSON.parse(jsonGleich.stdout)
  // Befund (Stand des Werkzeugs): `{ basis, kandidat, gleich, ...v }` — das Feld `gleich` des Vergleichs (Zahl gleicher Reihen) überschreibt den Wahrheitswert. Maßgeblich ist der Exit-Code.
  pruefe('--json bei gleichem Stand: Exit 0, volle Hashes, keine neuen, entfernten, geänderten Reihen, Zahl gleicher Reihen 2', jsonGleich.status === 0 && jg.gleich === 2 && jg.basis === c1 && jg.kandidat === c1 && jg.neu.length + jg.weg.length + jg.geaendert.length === 0, [jsonGleich.status, jsonGleich.stdout])
  const jsonVerschieden = lauf('--json', c1, c3)
  const jv = JSON.parse(jsonVerschieden.stdout)
  pruefe('--json (Schalter vor den Hashes): Exit 1, neu 9, weg 5, eine gleiche Reihe, Basis c1, Kandidat c3', jsonVerschieden.status === 1 && jv.gleich === 1 && jv.basis === c1 && jv.kandidat === c3 && jv.neu[0]?.schluessel === '9' && jv.weg[0]?.schluessel === '5', [jsonVerschieden.status, jsonVerschieden.stdout])

  const unbekannt = lauf('nirgends', c1)
  pruefe('unbekannte Basis: Exit 2 mit klarer Meldung statt Stacktrace', unbekannt.status === 2 && unbekannt.stderr.trim() === 'Unbekannte Referenz „nirgends“ — erwartet wird ein Commit, Branch oder Tag dieses Repos.', [unbekannt.status, unbekannt.stderr])
  const unbekanntKandidat = lauf(c1, 'auch-nirgends')
  pruefe('unbekannter Kandidat: Exit 2', unbekanntKandidat.status === 2 && unbekanntKandidat.stderr.includes('„auch-nirgends“'), [unbekanntKandidat.status, unbekanntKandidat.stderr])

  // Vorgabe: origin/main gegen HEAD.
  const ohneVorgabe = lauf()
  pruefe('ohne Argumente und ohne origin/main: Exit 2, die Meldung nennt origin/main', ohneVorgabe.status === 2 && ohneVorgabe.stderr.includes('„origin/main“'), [ohneVorgabe.status, ohneVorgabe.stderr])
  git('update-ref', 'refs/remotes/origin/main', c1)
  const vorgabe = lauf()
  pruefe('Vorgabe origin/main gegen HEAD (c1 gegen c3): Exit 1, Schlusszeile Kandidat HEAD gegen Basis', vorgabe.status === 1 && vorgabe.stdout.includes(`VERSCHIEDEN — ${kurz(c3)} gegen ${kurz(c1)}`), [vorgabe.status, vorgabe.stdout, vorgabe.stderr])

  // Nur eine Reihe weg, nur eine Reihe neu: jede der beiden Änderungen allein macht den Stand verschieden.
  const c4 = stand('Staffel', { 1: reihe(1, 2, 'Alpha') })
  const nurWeg = lauf(c1, c4)
  pruefe('nur eine Reihe weg: Exit 1, „- 5 Beta (2 Titel)“', nurWeg.status === 1 && nurWeg.stdout.includes('Reihen: 0 neu, 1 weg, 0 geändert, 1 gleich') && nurWeg.stdout.includes('  - 5 Beta (2 Titel)'), [nurWeg.status, nurWeg.stdout])
  const nurNeu = lauf(c4, c1)
  pruefe('nur eine Reihe neu: Exit 1, „+ 5 Beta (2 Titel)“', nurNeu.status === 1 && nurNeu.stdout.includes('Reihen: 1 neu, 0 weg, 0 geändert, 1 gleich') && nurNeu.stdout.includes('  + 5 Beta (2 Titel)'), [nurNeu.status, nurNeu.stdout])

  // Ein vollständig entpackter Ordner wird wiederverwendet: ein Eingriff in die Ablage wirkt beim nächsten Lauf.
  writeFileSync(join(ablageWurzel, 'reihen-vergleich', kurz(c1), 'shared/titles.ts'), titelModul('Cache'))
  const cache = lauf(c1, c3)
  pruefe('Cache: der vollständige Ordner wird nicht neu entpackt (Beschriftung „Cache 1“ aus der Ablage)', cache.status === 1 && cache.stdout.includes('"Cache 1" → "Staffel 1"') && readFileSync(join(ablageWurzel, 'reihen-vergleich', kurz(c1), 'shared/titles.ts'), 'utf8').includes('Cache'), [cache.status, cache.stdout, cache.stderr])
} finally {
  rmSync(repo, { recursive: true, force: true })
  rmSync(ablageWurzel, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`${fehler.length} Prüfung(en) gerissen.`)
  process.exit(1)
}
console.log('reihen-vergleich-lauf: ok')
