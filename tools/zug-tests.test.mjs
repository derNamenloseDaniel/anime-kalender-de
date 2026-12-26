/**
 * Test zu `zug-tests.mjs` mit echtem git und echten Prüfläufen im Wegwerf-Repo. Hauptfall ist der 22.12.2026: PR 7788 (neue Prüfung) und PR 7795 (Datei, die
 * sie mittelbar importiert) haben keine gemeinsame Datei, sind einzeln grün und zusammen rot. Dazu die Wege, auf denen das Tor nicht messen kann.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { neueBuehne, testUmgebung } from './zug-tests-buehne.mjs'
import { PLAETZE } from './zug-tests-lauf.mjs'
import { FRISCH_MS, GEGENPROBE_MS, TESTS_FRIST_MS, fahreImKind, istFrisch, zugTestsTor } from './zug-tests.mjs'

let fehler = 0
let anzahl = 0
function pruefe(name, ok, info = '') {
  anzahl++
  if (ok) return
  fehler++
  console.error(`✗ ${name} ${typeof info === 'string' ? info : JSON.stringify(info)}`)
}

const TOOLS = dirname(fileURLToPath(import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'zug-tests-'))
const COMMIT_ZEIT = 1_796_000_000
const SPAET = (COMMIT_ZEIT * 1000) + 3_600_000
const UMGEBUNG = { ...process.env, GIT_CONFIG_GLOBAL: '/dev/null', GIT_CONFIG_NOSYSTEM: '1', GIT_AUTHOR_NAME: 'a', GIT_AUTHOR_EMAIL: 'a@b', GIT_COMMITTER_NAME: 'a', GIT_COMMITTER_EMAIL: 'a@b', GIT_AUTHOR_DATE: `${COMMIT_ZEIT} +0000`, GIT_COMMITTER_DATE: `${COMMIT_ZEIT} +0000` }
const sh = (ordner, ...args) => execFileSync('git', ['-C', ordner, ...args], { encoding: 'utf8', timeout: 60_000, env: UMGEBUNG, stdio: ['ignore', 'pipe', 'pipe'] }).trim()

/** Commit auf `von` mit `dateien` (Pfad -> Text, null = löschen) als neuer Zweig `zweig`; Rückgabe SHA. */
function commit(ordner, von, zweig, dateien) {
  if (von === null) sh(ordner, 'checkout', '-q', '--orphan', zweig)
  else sh(ordner, 'checkout', '-q', '-B', zweig, von)
  for (const [pfad, text] of Object.entries(dateien)) {
    if (text === null) {
      rmSync(join(ordner, pfad))
      continue
    }
    mkdirSync(dirname(join(ordner, pfad)), { recursive: true })
    writeFileSync(join(ordner, pfad), text)
  }
  sh(ordner, 'add', '-A')
  sh(ordner, 'commit', '-q', '-m', zweig)
  return sh(ordner, 'rev-parse', 'HEAD')
}

const LISTE = 'tools/check-logic-liste.txt'
const pruefung = (importe, bedingung) => `import assert from 'node:assert/strict'\n${importe}\nassert.ok(${bedingung}, 'Seite und Kalender nennen verschiedene Tage')\n`
/** Stand vor beiden PRs: eine Kette Prüfung -> Sicht -> Pille, eine zweite daneben und eine Prüfung ohne Bezug. */
const BASIS = {
  'package.json': JSON.stringify({ type: 'module', scripts: {} }),
  'package-lock.json': '{"fassung":1}',
  '.gitattributes': `${LISTE} merge=union\n`,
  [LISTE]: 'tools/alt.test.ts\ntools/leser.test.ts\n',
  'shared/pille.ts': "export const startTag = (): string => 'stream'\n",
  'shared/zweit.ts': "export const zweiter = (): string => 'a'\n",
  'tools/sicht.ts': "import { startTag } from '../shared/pille.ts'\nexport const sicht = () => startTag()\n",
  'tools/alt.test.ts': pruefung("import { sicht } from './sicht.ts'", 'sicht().length > 0'),
  'tools/ohne-bezug.test.mjs': "console.log('ok')\n",
  // Hängt nur an der Union-Liste, die beide PRs ergänzen: darf nie gewählt werden
  'tools/liste.test.mjs': `console.log('${LISTE}')\n`,
  // Liest eine Datei, die selbst keine Quelle ist
  'tools/daten.json': '{}',
  'tools/leser.test.ts': "import './sicht.ts'\nconsole.log('tools/daten.json')\n",
}
/** Wie PR 7788: neue Prüfungen, die die Sicht lesen. */
const WIE_7788 = {
  [LISTE]: 'tools/alt.test.ts\ntools/rundgang.test.ts\ntools/zweite.test.ts\n',
  'tools/rundgang.test.ts': pruefung("import { sicht } from './sicht.ts'", "sicht() === 'stream'"),
  'tools/zweite.test.ts': pruefung("import { zweiter } from '../shared/zweit.ts'\nimport { sicht } from './sicht.ts'", "zweiter() === 'a' && sicht().length > 0"),
}
/** Wie PR 7795: die Datei zwei Importe tiefer nennt jetzt den Synchro-Start. */
const WIE_7795 = { [LISTE]: 'tools/alt.test.ts\ntools/anderer.test.mjs\n', 'tools/anderer.test.mjs': "console.log('ok')\n", 'shared/pille.ts': "export const startTag = (): string => 'synchro'\n" }

const quelle = join(wurzel, 'quelle')
mkdirSync(quelle)
sh(quelle, 'init', '-q')
// GitHub gibt jeden erreichbaren Commit heraus; ein lokales Repo braucht dafür die Erlaubnis
sh(quelle, 'config', 'uploadpack.allowAnySHA1InWant', 'true')
const basis = commit(quelle, null, 'basis', BASIS)
const pr7788 = commit(quelle, basis, 'pr7788', WIE_7788)
const pr7795 = commit(quelle, basis, 'pr7795', WIE_7795)

/** Pakete der Bühne: ein Ordner mit derselben Paketliste wie der Stand und den Paketen dieses Repos (für tsx). */
const pakete = join(wurzel, 'pakete')
mkdirSync(pakete)
writeFileSync(join(pakete, 'package-lock.json'), BASIS['package-lock.json'])
symlinkSync(join(TOOLS, '..', 'node_modules'), join(pakete, 'node_modules'), 'junction')

let nummer = 0
/** Ein Klon (wie der Checkout des Läufers), in dem zug auf `zug` steht; `flach` = ein Commit tief wie `actions/checkout`. */
function klonen(zug, flach = false) {
  sh(quelle, 'branch', '-f', 'zug', zug)
  const klon = join(wurzel, `klon-${++nummer}`)
  sh(wurzel, 'clone', '-q', '--no-tags', ...(flach ? ['--depth=1', '--single-branch'] : []), '--branch', 'zug', `file://${quelle}`, klon)
  return klon
}
/** Das Tor über einem frischen Klon; Rückgabe { tor, laeufe, buehne }. `fahre` ersetzt den echten Prüflauf. */
function aufbau(zug, kopf, { flach = false, fahre = fahreImKind, jetzt = SPAET, plaetze = 4, installieren, paketeAus = pakete, hinter = 1, git: gitErsatz } = {}) {
  const klon = klonen(zug, flach)
  const git = gitErsatz ?? ((args) => `${execFileSync('git', ['--no-pager', ...args], { cwd: klon, encoding: 'utf8', timeout: 60_000, env: UMGEBUNG, stdio: ['ignore', 'pipe', 'pipe'] })}`)
  const imKlon = (args) => (args[1] === '--git-path' ? join(klon, git(args).trim()) : git(args))
  const vorfahr = sh(quelle, 'merge-base', zug, kopf)
  const gefragt = []
  const gh = (args) => (gefragt.push(args[1]), [hinter, vorfahr, 1, 'x'].join('\n'))
  const ordner = join(wurzel, `buehne-${nummer}`)
  mkdirSync(ordner)
  const buehne = neueBuehne({ git: imKlon, ordner, wurzel: paketeAus, ...(installieren ? { installieren } : {}) })
  const laeufe = []
  const mitSpur = (ort, liste, frist) => {
    laeufe.push({ frist, stand: sh(ort.baum, 'rev-parse', 'HEAD'), pfade: liste.map((p) => p.pfad).sort() })
    return fahre(ort, liste, frist, laeufe.length)
  }
  const ohneBuehne = zugTestsTor({ gh, git: imKlon, getrennt: false, fahre: mitSpur, jetzt: () => jetzt })
  return { tor: zugTestsTor({ gh, git: imKlon, getrennt: false, buehne, fahre: mitSpur, plaetze, jetzt: () => jetzt }), laeufe, buehne, klon, gefragt, ohneBuehne }
}
const text = (u) => u.zeilen.join('\n')

// --- Der Fall 7788/7795 in beiden Reihenfolgen, einmal davon mit flachem Checkout (Nacht-Merger) ----------------------------------------------
{
  const { tor, laeufe, klon, buehne, gefragt } = aufbau(pr7788, pr7795, { flach: true })
  const u = tor(pr7795)
  pruefe('7795 nach 7788: rot, der Grund nennt genau die gebrochene Prüfung', u.art === 'rot' && u.grund === 'auf zug + PR rot, auf zug allein grün: tools/rundgang.test.ts', u)
  pruefe('7795 nach 7788: gelaufen sind nur die zwei Prüfungen, die an beiden PRs hängen, nicht tools/alt.test.ts', laeufe[0]?.pfade.join() === 'tools/rundgang.test.ts,tools/zweite.test.ts', laeufe)
  pruefe('7795 nach 7788: Zählzeile und Fehltext der Prüfung im Protokoll', u.zeilen[0] === '1 von 2 Prüfungen auf zug + PR grün' && u.zeilen[1] === '--- tools/rundgang.test.ts, letzte Zeilen:' && u.zeilen[2].includes('Seite und Kalender nennen verschiedene Tage') && !text(u).includes('⚠'), u.zeilen)
  pruefe('7795 nach 7788: Fristen 240 s, dann je 45 s; ein compare', laeufe.map((l) => l.frist).join() === '240000,45000,45000' && TESTS_FRIST_MS === 240_000 && GEGENPROBE_MS === 45_000 && gefragt.join() === `repos/{owner}/{repo}/compare/zug...${pr7795}`, { laeufe, gefragt })
  pruefe('7795 nach 7788: erst wiederholt, dann auf zug allein', laeufe.length === 3 && laeufe[1].pfade.join() === 'tools/rundgang.test.ts' && laeufe[0].stand === laeufe[1].stand && laeufe[1].stand !== pr7788 && laeufe[2].stand === pr7788, laeufe)
  pruefe('flacher Klon: die Bühne kennt seine Grenze (git-Verlauf lesbar)', sh(buehne.ordner, 'rev-list', '--count', 'HEAD') === '1')
  pruefe('der Klon des Aufrufers bleibt unberührt', sh(klon, 'status', '--porcelain') === '' && sh(klon, 'rev-parse', 'HEAD') === pr7788)
}
{
  const { tor, laeufe } = aufbau(pr7795, pr7788)
  const u = tor(pr7788)
  pruefe('7788 nach 7795: ebenso rot, obwohl es die neue Prüfung auf zug allein nicht gibt', u.art === 'rot' && u.grund.endsWith(': tools/rundgang.test.ts') && laeufe.length === 2, { u, laeufe })
}

// --- Frei ------------------------------------------------------------------------------------------------------------------------------------
{
  const harmlos = commit(quelle, basis, 'harmlos', { 'shared/pille.ts': "export const startTag = (): string => 'str' + 'eam'\n" })
  const { tor, laeufe, buehne } = aufbau(pr7788, harmlos)
  const u = tor(harmlos)
  pruefe('verträglicher PR an derselben Datei: frei nach einem Durchgang', u.art === 'frei' && laeufe.length === 1 && u.zeilen.join() === '2 von 2 Prüfungen auf zug + PR grün', { u, laeufe })
  pruefe('erster Elter des gemergten Stands ist zug, der zweite der PR (wie in der Kette, HEAD^1 = Basis)', sh(buehne.ordner, 'rev-parse', 'HEAD^1', 'HEAD^2') === `${pr7788}\n${harmlos}`)
}
{
  const fern = commit(quelle, basis, 'fern', { 'tools/ohne-bezug.test.mjs': "console.log('neu')\n", [LISTE]: 'tools/alt.test.ts\ntools/neu.test.ts\n', 'tools/neu.test.ts': 'export {}\n' })
  const { tor, laeufe, buehne } = aufbau(pr7788, fern)
  const u = tor(fern)
  pruefe('keine Prüfung hängt an beiden Seiten (nur die Union-Liste gemeinsam): frei ohne Lauf und ohne Checkout', u.art === 'frei' && laeufe.length === 0 && !existsSync(join(buehne.ordner, 'package.json')) && u.zeilen.join() === 'keine Prüfung hängt am PR und an 3 auf zug geänderten Dateien', { u, laeufe })
}
{
  const gelesen = []
  const tor = zugTestsTor({ gh: () => '0\n', git: (a) => gelesen.push(a) })
  pruefe('Kopf enthält die zug-Spitze: frei, git wird nicht gefragt', JSON.stringify(tor(pr7795)) === '{"art":"frei","zeilen":[]}' && gelesen.length === 0, gelesen)
}

// --- Dateien, deren Änderung für andere nichts ändert (PR 7918: ein `export` in shared/logic.ts) ------------------------------------------------
{
  // zug bringt die zwei Prüfungen aus 7788 und eine, die den Text der Pille liest
  const zug = commit(quelle, pr7788, 'mit-text', { [LISTE]: `${WIE_7788[LISTE]}tools/text.test.ts\n`, 'tools/text.test.ts': "import './sicht.ts'\nimport { readFileSync } from 'node:fs'\nif (readFileSync('shared/pille.ts', 'utf8').includes('verboten')) throw new Error('verboten steht im Text')\n" })
  const nurText = commit(quelle, basis, 'nur-text', { 'shared/pille.ts': "// verboten\nexport const startTag = (): string => 'stream'\n" })
  const { tor, laeufe } = aufbau(zug, nurText)
  const u = tor(nurText)
  const zeile = '2 Prüfungen entfallen: sie hängen nur über Dateien ohne Wirkung zusammen (Kommentar, Typ oder „export“ dazu): shared/pille.ts'
  pruefe('nur ein Kommentar: es läuft genau die Prüfung, die den Text liest, und sie ist rot', u.art === 'rot' && u.grund.endsWith(': tools/text.test.ts') && laeufe[0].pfade.join() === 'tools/text.test.ts', { u, laeufe })
  pruefe('was entfiel und wegen welcher Datei, steht vor der Zählzeile', u.zeilen[0] === zeile && u.zeilen[1] === '0 von 1 Prüfungen auf zug + PR grün', u.zeilen)

  const export1 = commit(quelle, basis, 'export-1', { 'shared/pille.ts': "const ART = 'stream'\nexport const startTag = (): string => ART\n" })
  const export2 = commit(quelle, export1, 'export-2', { 'shared/pille.ts': "export const ART = 'stream'\nexport const startTag = (): string => ART\n" })
  const zug2 = commit(quelle, export1, 'zug-2', WIE_7788)
  const nur = aufbau(zug2, export2)
  const v = nur.tor(export2)
  pruefe('nur ein `export` dazu: keine Prüfung läuft, die Zeile sagt es', v.art === 'frei' && nur.laeufe.length === 0 && v.zeilen.join('|') === `${zeile}|keine Prüfung hängt am PR und an 3 auf zug geänderten Dateien`, v)
  const auchZweit = commit(quelle, export2, 'export-und-zweit', { 'shared/zweit.ts': "export const zweiter = (): string => 'b'\n" })
  const mitZweit = aufbau(zug2, auchZweit)
  const w = mitZweit.tor(auchZweit)
  pruefe('daneben eine echte Änderung: ihre Prüfung läuft und ist rot, die andere entfällt', w.art === 'rot' && w.grund.endsWith(': tools/zweite.test.ts') && mitZweit.laeufe[0].pfade.join() === 'tools/zweite.test.ts' && w.zeilen[0].startsWith('1 Prüfungen entfallen'), { w, laeufe: mitZweit.laeufe })
  // Dieselbe Datei auf der Seite von zug: der PR bringt die Prüfungen, zug nur das `export`
  const kopf = commit(quelle, export1, 'kopf-2', WIE_7788)
  const andersrum = aufbau(export2, kopf)
  pruefe('ebenso, wenn die wirkungslose Änderung auf zug liegt', andersrum.tor(kopf).zeilen[0] === zeile && andersrum.laeufe.length === 0, andersrum.laeufe)
  // Auf jeder Seite eine wirkungslose Datei: beide stehen da
  const zugKommentar = commit(quelle, pr7788, 'zug-kommentar', { 'tools/sicht.ts': `// zug\n${BASIS['tools/sicht.ts']}` })
  const beide = aufbau(zugKommentar, nurText).tor(nurText)
  pruefe('wirkungslose Dateien beider Seiten stehen in der Zeile', beide.zeilen[0].endsWith('dazu): shared/pille.ts, tools/sicht.ts'), beide)
  const pruefungKommentiert = commit(quelle, basis, 'pruefung-kommentiert', { 'tools/alt.test.ts': `${BASIS['tools/alt.test.ts']}// neu\n` })
  const selbst = aufbau(pr7795, pruefungKommentiert)
  pruefe('eine Prüfung, die der PR selbst ändert, läuft auch bei nur einem Kommentar', selbst.tor(pruefungKommentiert).art === 'frei' && selbst.laeufe[0]?.pfade.join() === 'tools/alt.test.ts', selbst.laeufe)
  const mitGang = commit(quelle, pr7788, 'mit-gang', { [LISTE]: `${WIE_7788[LISTE]}tools/gang.test.ts\n`, 'tools/gang.test.ts': "import './sicht.ts'\nimport { readdirSync } from 'node:fs'\nif (readdirSync('shared').length !== 2) throw new Error('Zahl')\n" })
  const gang = aufbau(mitGang, nurText)
  pruefe('eine Prüfung, die Ordner durchgeht, entfällt nicht', gang.tor(nurText).art === 'frei' && gang.laeufe[0]?.pfade.join() === 'tools/gang.test.ts', gang.laeufe)
  const zuViel = aufbau(zug2, auchZweit, { plaetze: 0 }).tor(auchZweit)
  pruefe('reicht die Frist nicht, steht die Zeile auch beim Nachziehen', zuViel.art === 'nachziehen' && zuViel.zeilen.join().startsWith('1 Prüfungen entfallen'), zuViel)
}

// --- Seiten nach dem gemergten Stand: gleich Geändertes liegt auf keiner, Umbenanntes unter dem neuen Namen ------------------------------------
{
  // Beide Seiten tragen dieselbe Änderung an der Pille (wie ein von beiden nachgezogener Anker), zug dazu die Prüfungen aus 7788
  const PILLE = { 'shared/pille.ts': "export const startTag = (): string => 'str' + 'eam'\n" }
  const zug = commit(quelle, pr7788, 'zug-gleich', PILLE)
  const gleich = commit(quelle, basis, 'kopf-gleich', { ...PILLE, 'docs/x.md': 'x\n' })
  const nur = aufbau(zug, gleich)
  const u = nur.tor(gleich)
  pruefe('auf beiden Seiten gleich geändert: keine Prüfung hängt daran', u.art === 'frei' && nur.laeufe.length === 0 && u.zeilen.join() === 'keine Prüfung hängt am PR und an 4 auf zug geänderten Dateien', { u, laeufe: nur.laeufe })
  const undBruch = commit(quelle, gleich, 'kopf-gleich-und-bruch', { 'shared/zweit.ts': "export const zweiter = (): string => 'b'\n" })
  const bruch = aufbau(zug, undBruch)
  const v = bruch.tor(undBruch)
  pruefe('daneben ein echter Bruch: genau seine Prüfung läuft und ist rot', v.art === 'rot' && v.grund.endsWith(': tools/zweite.test.ts') && bruch.laeufe[0].pfade.join() === 'tools/zweite.test.ts', { v, laeufe: bruch.laeufe })
  // Dieselbe Datei verschieden geändert, git führt sie zusammen: der Stand ist beiden Seiten neu
  const zeilen = (a, b) => `export const startTag = (): string => '${a}'\n${'// Abstand, damit git beide Änderungen einzeln sieht\n'.repeat(8)}export const zweiterTag = (): string => '${b}'\n`
  const start = commit(quelle, basis, 'zwei-namen', { 'shared/pille.ts': zeilen('stream', 'stream') })
  const zugOben = commit(quelle, start, 'zug-oben', { ...WIE_7788, 'shared/pille.ts': zeilen('disc', 'stream'), 'tools/rundgang.test.ts': pruefung("import { startTag, zweiterTag } from '../shared/pille.ts'", "startTag() !== 'disc' || zweiterTag() === 'stream'") })
  const kopfUnten = commit(quelle, start, 'kopf-unten', { 'shared/pille.ts': zeilen('stream', 'disc') })
  const w = aufbau(zugOben, kopfUnten).tor(kopfUnten)
  pruefe('dieselbe Datei verschieden geändert, zusammengeführt: bleibt auf beiden Seiten, Bruch rot', w.art === 'rot' && w.grund.endsWith(': tools/rundgang.test.ts'), w)
  // zug hat die Datei des PR umbenannt; git legt seine Änderung unter den neuen Namen
  const umbenannt = commit(quelle, pr7788, 'zug-umbenannt', { 'shared/pille.ts': null, 'shared/pille-neu.ts': BASIS['shared/pille.ts'], 'tools/sicht.ts': BASIS['tools/sicht.ts'].replace('pille.ts', 'pille-neu.ts') })
  const x = aufbau(umbenannt, pr7795).tor(pr7795)
  pruefe('auf zug umbenannt, im PR geändert: die Prüfung am neuen Namen läuft und ist rot', x.art === 'rot' && x.grund.endsWith(': tools/rundgang.test.ts'), x)
}
{
  // Je Platz passt genau eine Prüfung von 204 s (85 % der Frist) in den Plan; eine mehr als Plätze bleibt offen
  const namen = Array.from({ length: PLAETZE + 1 }, (_, i) => `last-${i}.test.mjs`)
  const last = commit(quelle, basis, 'last', { 'tools/pruef-dauern.json': JSON.stringify({ tests: Object.fromEntries(namen.map((n) => [n, 204])) }), ...Object.fromEntries(namen.map((n) => [`tools/${n}`, "import './sicht.ts'\n"])) })
  const pille = commit(quelle, basis, 'pille', { 'shared/pille.ts': WIE_7795['shared/pille.ts'] })
  const u = aufbau(last, pille).ohneBuehne(pille)
  pruefe('geplant wird mit den Plätzen des Läufers', u.art === 'nachziehen' && u.grund.startsWith(`Frist 240 s reicht nicht für 1 von ${PLAETZE + 1} Prüfungen`), u)
}
{
  const daten = commit(quelle, basis, 'daten', { 'tools/daten.json': '{"a":1}' })
  const sicht = commit(quelle, basis, 'nur-sicht', { 'tools/sicht.ts': `${BASIS['tools/sicht.ts']}export const mehr = 2\n` })
  const { tor, laeufe } = aufbau(daten, sicht)
  pruefe('auch eine genannte Datei ohne Quelltext verbindet', tor(sicht).art === 'frei' && laeufe[0]?.pfade.join() === 'tools/leser.test.ts', laeufe)
}

// --- Rot, das nicht am PR liegt --------------------------------------------------------------------------------------------------------------
{
  const kaputt = commit(quelle, pr7788, 'kaputt', { 'tools/sicht.ts': "import { startTag } from '../shared/pille.ts'\nexport const sicht = () => startTag() + 'x'\n" })
  const beruehrt = commit(quelle, basis, 'beruehrt', { 'shared/pille.ts': "export const startTag = (): string => 'stream'\nexport const mehr = 1\n" })
  const u = aufbau(kaputt, beruehrt).tor(beruehrt)
  pruefe('zug allein schon rot: hält den PR nicht auf, steht aber da', u.art === 'frei' && text(u).includes('⚠ WARNUNG: schon auf zug allein rot, zählt nicht gegen den PR: tools/rundgang.test.ts'), u)
}
const alle = (liste, stand, nur = () => true) => liste.map((p) => ({ pfad: p.pfad, stand: nur(p.pfad) ? stand : 'gruen', ende: [`Ende ${p.pfad}`] }))
const rundgangRot = (_, liste) => alle(liste, 'rot', (p) => p.includes('rundgang'))
{
  const { tor, laeufe } = aufbau(pr7788, pr7795, { fahre: (b, liste, f, n) => (n === 1 ? rundgangRot(b, liste) : alle(liste, 'gruen')) })
  const u = tor(pr7795)
  pruefe('einmal rot, bei der Wiederholung grün: frei mit Warnzeile, ohne Gegenprobe auf zug', u.art === 'frei' && laeufe.length === 2 && text(u).includes('erst rot, bei der Wiederholung grün: tools/rundgang.test.ts'), { u, laeufe })
}
{
  const { tor } = aufbau(pr7788, pr7795, { fahre: (b, liste, f, n) => (n < 3 ? rundgangRot(b, liste) : alle(liste, 'zeit')) })
  pruefe('Gegenprobe auf zug ohne Urteil (Frist): bleibt rot', tor(pr7795).art === 'rot')
}

for (const zahl of [5, 6]) {
  const neue = Array.from({ length: zahl }, (_, i) => `tools/viele-${i}.test.ts`)
  const viele = commit(quelle, basis, `viele-${zahl}`, { [LISTE]: `tools/alt.test.ts\n${neue.join('\n')}\n`, ...Object.fromEntries(neue.map((p) => [p, "import './sicht.ts'\n"])) })
  const u = aufbau(viele, pr7795, { fahre: (b, liste, f, n) => alle(liste, n < 3 ? 'rot' : 'gruen') }).tor(pr7795)
  pruefe(`${zahl} rote Prüfungen: höchstens fünf stehen im Grund und im Protokoll`, u.grund === `auf zug + PR rot, auf zug allein grün: ${neue.slice(0, 5).join(', ')}${zahl > 5 ? ' und 1 weitere' : ''}` && u.zeilen.filter((z) => z.startsWith('--- ')).length === 5, u)
}

{
  const { tor } = aufbau(pr7788, pr7795, { fahre: (b, liste, f, n) => alle(liste, 'rot') })
  // Beide Prüfungen gibt es auf zug (7788 brachte sie mit), dort sind sie ebenso rot
  const u = tor(pr7795)
  pruefe('alles rot, auch auf zug: nicht messbar statt frei', u.art === 'nachziehen' && u.grund === 'Prüfungen auf zug + PR nicht messbar (keine Prüfung lief grün: tools/rundgang.test.ts, tools/zweite.test.ts)', u)
}

// --- Frisch nachgezogen oder nicht ----------------------------------------------------------------------------------------------------------
sh(quelle, 'checkout', '-q', '-B', 'nachgezogen', pr7795)
const zwischen = commit(quelle, basis, 'zwischen', { 'docs/x.md': 'x\n' })
sh(quelle, 'checkout', '-q', 'nachgezogen')
sh(quelle, 'merge', '-q', '--no-ff', '-m', 'zug nachgezogen', zwischen)
const frischerKopf = sh(quelle, 'rev-parse', 'HEAD')
const zugWeiter = commit(quelle, zwischen, 'zug-weiter', WIE_7788)
for (const [name, fahre] of [['die Frist läuft ab', (_, liste) => alle(liste, 'zeit', (p) => p.includes('zweite'))], ['der Lauf scheitert', () => { throw new Error('npm weg\nzweite Zeile') }]]) {
  const alt = aufbau(pr7788, pr7795, { fahre }).tor(pr7795)
  pruefe(`${name}, Kopf nicht nachgezogen: nachziehen, mit Grund`, alt.art === 'nachziehen' && /tools\/zweite\.test\.ts|nicht messbar \(npm weg\)$/.test(alt.grund) && Array.isArray(alt.zeilen), alt)
  const neu = aufbau(zugWeiter, frischerKopf, { fahre }).tor(frischerKopf)
  pruefe(`${name}, Kopf frisch nachgezogen: frei mit lauter Warnzeile`, neu.art === 'frei' && /⚠ WARNUNG (UNVOLLSTÄNDIG|AUSGEFALLEN): .*(tools\/zweite\.test\.ts|npm weg).*frisch nachgezogen/.test(text(neu)), neu)
}
{
  const u = aufbau(zugWeiter, frischerKopf).tor(frischerKopf)
  pruefe('frisch nachgezogen, aber zusammen rot: bleibt gesperrt', u.art === 'rot' && u.grund.endsWith(': tools/rundgang.test.ts'), u)
}
{
  const fahre = (b, liste, f, n) => {
    if (n > 1) throw new Error('weg')
    return rundgangRot(b, liste)
  }
  const u = aufbau(zugWeiter, frischerKopf, { fahre }).tor(frischerKopf)
  pruefe('rot und die Gegenprobe scheitert: bleibt rot, auch frisch nachgezogen', u.art === 'rot' && text(u).includes('Gegenprobe gescheitert (weg)'), u)
}
{
  // Platz nur für eine Prüfung: 0,8 s je Prüfung, geplant werden 85 % der Frist je Platz
  const { tor, laeufe } = aufbau(pr7788, pr7795, { plaetze: 0.005 })
  const u = tor(pr7795)
  pruefe('mehr Prüfungen als in die Frist passen: nachziehen, ohne etwas zu fahren', u.art === 'nachziehen' && laeufe.length === 0 && u.grund === 'Frist 240 s reicht nicht für 1 von 2 Prüfungen (tools/zweite.test.ts)' && u.zeilen.length === 0, u)
}
const BASIS_SHA = 'b'.repeat(40)
const kopfVon = (eltern, zeitMs) => istFrisch({ eltern, zeitMs }, BASIS_SHA, 10 * FRISCH_MS)
pruefe('frisch: Merge der Basis, genau an der Altersgrenze', kopfVon(['a', BASIS_SHA], 9 * FRISCH_MS))
pruefe('nicht frisch: eine Millisekunde älter', !kopfVon(['a', BASIS_SHA], 9 * FRISCH_MS - 1))
pruefe('nicht frisch: gewöhnlicher Commit direkt auf der Basis', !kopfVon([BASIS_SHA], 10 * FRISCH_MS))
pruefe('nicht frisch: Merge eines anderen Zweigs', !kopfVon(['a', 'c'], 10 * FRISCH_MS))
pruefe('nicht frisch: Zeit unlesbar', !kopfVon(['a', BASIS_SHA], NaN))
pruefe('Altersgrenze ist 6 h', FRISCH_MS === 21_600_000)

// --- Nicht messbar --------------------------------------------------------------------------------------------------------------------------
{
  const gegen = commit(quelle, basis, 'gegen', { 'tools/sicht.ts': 'eins\n' })
  const wider = commit(quelle, basis, 'wider', { 'tools/sicht.ts': 'zwei\n' })
  const u = aufbau(gegen, wider).tor(wider)
  pruefe('Konflikt: nachziehen, Datei genannt', JSON.stringify(u) === '{"art":"nachziehen","grund":"Konflikt mit zug in tools/sicht.ts","zeilen":[]}', u)
}
{
  const { tor, laeufe } = aufbau(pr7788, pr7795)
  const u = tor(pr7795, { fremd: true })
  pruefe('Fork: nachziehen, sein Code läuft nicht', u.art === 'nachziehen' && laeufe.length === 0 && u.grund.includes('Fork') && u.zeilen.length === 0, u)
}
{
  const tor = zugTestsTor({ gh: () => '3\nkein-sha\n1\nx', git: () => '', buehne: {} })
  pruefe('Merge-Basis unlesbar: nachziehen', tor(pr7795).grund === 'Prüfungen auf zug + PR nicht messbar (Merge-Basis unlesbar)')
  let wurf = ''
  try { zugTestsTor({ gh: () => 'kaputt', git: () => '' })(pr7795) } catch (e) { wurf = e.message }
  pruefe('compare unlesbar: wirft wie das Tor davor', wurf.includes('unlesbar'), wurf)
}

// --- Bühne: Umgebung, Reste, Pakete ---------------------------------------------------------------------------------------------------------
{
  process.env.GH_TOKEN = 'geheim'
  process.env.GITHUB_BASE_REF = 'zug'
  // Der PR bringt eine Prüfung mit, die nach dem Token sucht und einen Rest hinterlässt
  const neugierig = "import { existsSync, writeFileSync } from 'node:fs'\nimport { sicht } from './sicht.ts'\nif (!sicht() || Object.keys(process.env).some((n) => /TOKEN|^GITHUB_/.test(n)) || existsSync('rest.txt')) throw new Error('Umgebung oder Rest')\nwriteFileSync('rest.txt', 'x')\n"
  const spion = commit(quelle, basis, 'spion', { [LISTE]: 'tools/alt.test.ts\ntools/spion.test.ts\n', 'tools/spion.test.ts': neugierig })
  const zug = commit(quelle, basis, 'zug-sicht', { 'tools/sicht.ts': `${BASIS['tools/sicht.ts']}export const mehr = 1\n` })
  const { tor } = aufbau(zug, spion)
  pruefe('Prüfung aus dem PR sieht weder Token noch GITHUB_*', tor(spion).art === 'frei')
  const zweites = tor(spion)
  pruefe('zweiter Durchgang auf derselben Bühne: Reste des ersten sind weg', zweites.art === 'frei' && zweites.zeilen[0] === '1 von 1 Prüfungen auf zug + PR grün', zweites)
  const u = testUmgebung({ PATH: 'p', HOME: 'h', gh_token: 'x', NPM_TOKEN: 'x', TMDB_API_KEY: 'x', CI: 'true', CITY: 'x', GITHUB_SHA: 'x', GH_REPO: 'x', EREIGNIS_SHA: 'x', MERGER_EREIGNIS: 'x', CR_ZUGANG: 'x', LAUF_ZIEL: 'x' })
  pruefe('testUmgebung: nur Unverfängliches bleibt', Object.keys(u).sort().join() === 'CITY,HOME,PATH', u)
  delete process.env.GH_TOKEN
  delete process.env.GITHUB_BASE_REF
}
{
  const aufrufe = []
  const installieren = (ordner) => {
    aufrufe.push(ordner)
    symlinkSync(join(TOOLS, '..', 'node_modules'), join(ordner, 'node_modules'), 'junction')
    return { status: 0 }
  }
  const { tor, buehne } = aufbau(pr7788, pr7795, { installieren, paketeAus: join(wurzel, 'gibt-es-nicht') })
  const u = tor(pr7795)
  tor(pr7795)
  pruefe('ohne passende Pakete wird installiert, je Fassung einmal', u.art === 'rot' && aufrufe.length === 1 && aufrufe[0] === buehne.ordner, aufrufe)
  const vorgabe = aufbau(pr7788, pr7795).ohneBuehne(pr7795)
  pruefe('ohne eingespeiste Bühne: eigene im Temp-Ordner, die Pakete dieses Repos passen nicht, also npm ci (leere Liste, danach fehlt tsx)', vorgabe.art === 'nachziehen' && /nicht messbar \(Testlauf Exit 1: Error: tsx fehlt in den Paketen\)$/.test(vorgabe.grund), vorgabe)
  let wurf = ''
  try { fahreImKind({ art: 'direkt', baum: join(wurzel, 'gibt-es-nicht') }, [{ pfad: 'a.ts', tsx: true, dauer: 1 }], 1000) } catch (e) { wurf = e.message }
  pruefe('gescheiterter Kindprozess wirft mit Exit', wurf === 'Testlauf Exit 1: Error: tsx fehlt in den Paketen', wurf)
  const s = aufbau(pr7788, pr7795, { installieren: () => ({ status: 1, stderr: 'E404 paket\nmehr' }), paketeAus: join(wurzel, 'gibt-es-nicht') }).tor(pr7795)
  pruefe('Installation scheitert: nachziehen mit Grund', s.art === 'nachziehen' && s.grund.endsWith('(npm ci Exit 1: E404 paket)'), s)
}

rmSync(wurzel, { recursive: true, force: true })
if (fehler > 0) {
  console.error(`zug-tests.test: ${fehler} von ${anzahl} Fällen rot`)
  process.exit(1)
}
console.log(`zug-tests.test: ${anzahl} Fälle grün (Fall 7788/7795 in beiden Reihenfolgen, echtes git)`)
