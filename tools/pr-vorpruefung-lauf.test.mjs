/**
 * Laufzeitprobe zu tools/pr-vorpruefung.mjs: `main()` meldet eine Prüfliste mit doppeltem Eintrag (Verdrahtung von listenRot)
 * und Tests mit echter Uhr über der Grenze von tools/uhr-in-tests-grenzen.json (Verdrahtung von uhrRot).
 * Baut in einem Wegwerf-Ordner unter os.tmpdir() ein Repo mit „origin“ und startet die Vorprüfung als eigenen Prozess.
 */
import assert from 'node:assert/strict'
import { execFileSync, spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { schalterFest } from './zug-schalter-fest.mjs'

const SKRIPT = resolve(import.meta.dirname, 'pr-vorpruefung.mjs')
const UHR = resolve(import.meta.dirname, 'uhr-in-tests.mjs')
const KIND_FRIST = resolve(import.meta.dirname, 'test-kind-frist.mjs')
const MODULE = resolve(import.meta.dirname, '../node_modules')
const wurzel = mkdtempSync(join(tmpdir(), 'vorpruefung-lauf-'))
const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, stdio: 'ignore' })
const SCHALTER_AUS = schalterFest(false, {})
const SCHALTER_AN = schalterFest(true, {})
const SORTIERT = '# k\npipeline/check-a-b.ts\npipeline/check-a.ts\n'

/** Zusatzdateien (Pfad -> Text) im Arbeitsbaum; Ordner werden angelegt. */
function schreibeExtra(arbeit, extra = {}) {
  for (const [pfad, inhalt] of Object.entries(extra)) {
    mkdirSync(dirname(join(arbeit, pfad)), { recursive: true })
    writeFileSync(join(arbeit, pfad), inhalt)
  }
}

/** Klon mit einem Zweigcommit (Prüfliste `liste`, Testdatei `testText`); `erlaubt` ist die Uhr-Grenze der Basis. */
function lauf(name, liste, testText = 'export const x = 1\n', erlaubt = 0, opt = {}) {
  const bare = join(wurzel, `${name}.git`)
  const arbeit = join(wurzel, name)
  mkdirSync(arbeit, { recursive: true })
  git(arbeit, 'init', '-q', '-b', 'main')
  mkdirSync(join(arbeit, 'tools'))
  writeFileSync(join(arbeit, 'tools/umfang-pruefen.mjs'), "console.log('Umfang in Ordnung.')\n")
  copyFileSync(UHR, join(arbeit, 'tools/uhr-in-tests.mjs'))
  copyFileSync(resolve(import.meta.dirname, 'ratsche-main.mjs'), join(arbeit, 'tools/ratsche-main.mjs')) // Import von uhr-in-tests.mjs
  copyFileSync(resolve(import.meta.dirname, 'netz-exit.mjs'), join(arbeit, 'tools/netz-exit.mjs')) // Import von ratsche-main.mjs
  copyFileSync(resolve(import.meta.dirname, 'text-vorfilter.mjs'), join(arbeit, 'tools/text-vorfilter.mjs')) // Import von uhr-in-tests.mjs
  copyFileSync(KIND_FRIST, join(arbeit, 'tools/test-kind-frist.mjs'))
  writeFileSync(join(arbeit, 'tools/test-kind-frist-stand.json'), '{}\n')
  writeFileSync(join(arbeit, 'tools/uhr-in-tests-grenzen.json'), JSON.stringify({ erlaubt, erlaubtIndirekt: 99, erlaubtVorgabe: 99, erlaubtLaufzeit: 99, erlaubtPipeline: 99, erlaubtIntern: 99 }))
  writeFileSync(join(arbeit, 'tools/pr-nachrechnen-bot-pfade.test.mjs'), opt.waechter ?? "console.log('Bot-Pfade grün')\n")
  writeFileSync(join(arbeit, 'README.md'), 'k\na b\n')
  writeFileSync(join(arbeit, '.gitignore'), 'node_modules\n')
  schreibeExtra(arbeit, opt.basis)
  symlinkSync(MODULE, join(arbeit, 'node_modules'), 'junction')
  git(arbeit, 'add', '.')
  git(arbeit, 'commit', '-q', '-m', 'basis')
  if (opt.zug) {
    // Sammelzug: `zug` ist main voraus, der PR-Zweig zweigt von zug ab
    git(arbeit, 'checkout', '-q', '-b', 'zug')
    schreibeExtra(arbeit, opt.zug)
    git(arbeit, 'add', '.')
    git(arbeit, 'commit', '-q', '-m', 'zug')
  }
  git(wurzel, 'clone', '-q', '--bare', arbeit, bare)
  git(arbeit, 'remote', 'add', 'origin', bare)
  git(arbeit, 'fetch', '-q', 'origin')
  git(arbeit, 'checkout', '-q', '-b', 'speed/x')
  // Ohne eigene Spur von origin/<Basis> muss die Vorprüfung die Basis selbst holen
  if (opt.prBasis) git(arbeit, 'update-ref', '-d', `refs/remotes/origin/${opt.prBasis}`)
  if (!opt.nurReadme) writeFileSync(join(arbeit, 'tools/check-logic-liste.txt'), liste)
  if (!opt.nurReadme) writeFileSync(join(arbeit, 'tools/zeit.test.mjs'), testText)
  if (opt.readme) writeFileSync(join(arbeit, 'README.md'), opt.readme)
  schreibeExtra(arbeit, opt.extra)
  for (const pfad of opt.loesche ?? []) rmSync(join(arbeit, pfad))
  git(arbeit, 'add', '.')
  git(arbeit, 'commit', '-q', '-m', 'liste')
  const kopf = opt.nurReadme ? 'README.md geändert.' : 'tools/check-logic-liste.txt und tools/zeit.test.mjs neu (Prüfung der Liste).'
  const text = `${kopf}
Patch Notes: keine – Technik${opt.zusatz ?? ''}`
  const env = { ...process.env }
  delete env.PR_BASIS
  if (opt.prBasis) env.PR_BASIS = opt.prBasis
  env.PR_PRIVAT_ORDNER = '' // nie einen echten privaten Ordner lesen (Leckschutz); nur die Kulisse des Falls
  env.VORPRUEFUNG_TESTS = 'aus' // betroffene Prüfungen nur im eigenen Fall fahren (sonst startet jeder Fall Tests)
  Object.assign(env, opt.env)
  env.ZUG_SCHALTER_DATEI = opt.schalter === true ? SCHALTER_AN : SCHALTER_AUS
  const r = spawnSync(process.execPath, [SKRIPT, '--titel', opt.titel ?? 't', '--text', text], { cwd: arbeit, encoding: 'utf8', env })
  return { status: r.status, text: `${r.stdout}\n${r.stderr}` }
}

try {
  const rot = lauf('rot', '# k\npipeline/check-a.ts\npipeline/check-a-b.ts\npipeline/check-a.ts\n')
  assert.equal(rot.status, 1, 'Liste mit doppeltem Eintrag macht die Vorprüfung rot')
  assert.match(rot.text, /Vorprüfung: pipeline\/check-a\.ts steht mehrfach in tools\/check-logic-liste\.txt/, 'Meldung nennt Eintrag und Liste')
  const andereReihenfolge = lauf('reihenfolge', '# k\npipeline/check-a.ts\npipeline/check-a-b.ts\n')
  assert.equal(andereReihenfolge.status, 0, `Reihenfolge ist egal (merge=union): ${andereReihenfolge.text}`)
  const gruen = lauf('gruen', SORTIERT)
  assert.equal(gruen.status, 0, `sortierte Liste bleibt grün: ${gruen.text}`)
  const jetzt = 'export const t = Date.now()\n'
  const uhr = lauf('uhr', SORTIERT, jetzt)
  assert.equal(uhr.status, 1, 'Date.now() über der Grenze macht die Vorprüfung rot')
  assert.match(uhr.text, /Uhr in Tests/, 'Meldung nennt die Uhr-Prüfung')
  assert.match(uhr.text, /1 statt höchstens 0/, 'Meldung nennt die Zählung des Wächters')
  assert.match(uhr.text, /Dateien dieses PR: tools\/zeit\.test\.mjs:1\b/, 'Meldung nennt die Datei und Zeile')
  const grenze = lauf('grenze', SORTIERT, jetzt, 1)
  assert.equal(grenze.status, 0, `Date.now() genau an der Grenze bleibt grün: ${grenze.text}`)
  const verschluckt = lauf('leer', SORTIERT, undefined, 0, { readme: 'k\nab\n', zusatz: ' README.md' })
  assert.equal(verschluckt.status, 1, 'verschluckter Leerraum in einer Nachbarzeile macht die Vorprüfung rot')
  assert.match(verschluckt.text, /Leerraum-Änderung README\.md:2 /, 'Meldung nennt Datei und Zeile')
  const absicht = lauf('absicht', SORTIERT, undefined, 0, { readme: 'k\nab\n', zusatz: ' README.md\nLeerraum: absichtlich – Probe' })
  assert.equal(absicht.status, 0, `Zeile „Leerraum: absichtlich“ lässt den Diff durch: ${absicht.text}`)
  const datenTitel = lauf('daten', SORTIERT, undefined, 0, { titel: 'fix(prime): fünf Fremdzuordnungen sperren' })
  assert.equal(datenTitel.status, 1, 'Daten-Titel mit „keine“ ohne gemessene Wirkung macht die Vorprüfung rot')
  assert.match(datenTitel.text, /gemessene Wirkung/, 'Meldung nennt die Titelregel')
  const ROT = "console.error('  ✗ Wächter: tools/x.test.mjs|beispiel.json')\nprocess.exit(1)\n"
  const bot = lauf('bot', SORTIERT, undefined, 0, { waechter: ROT })
  assert.equal(bot.status, 1, 'roter Bot-Pfade-Wächter bei berührter Kettendatei macht die Vorprüfung rot')
  assert.match(bot.text, /Bot-Pfade-Wächter .*rot:[\s\S]*tools\/x\.test\.mjs\|beispiel\.json/, 'Meldung nennt Datei und Literal des Wächters')
  const botAus = lauf('botaus', SORTIERT, undefined, 0, { waechter: ROT, nurReadme: true, readme: 'k\na b\nc\n' })
  assert.equal(botAus.status, 0, `ohne Kettendatei im Diff läuft der Wächter nicht: ${botAus.text}`)
  const OHNE = "import { spawnSync } from 'node:child_process'\nspawnSync('node', ['-v'])\n"
  const kind = lauf('kind', SORTIERT, OHNE)
  assert.equal(kind.status, 1, 'neuer Test mit spawnSync ohne Frist macht die Vorprüfung rot')
  assert.match(kind.text, /Kindprozess in Tests ohne Frist[\s\S]*tools\/zeit\.test\.mjs: 1 Kindprozess-Aufrufe ohne Frist, erlaubt 0/, 'Meldung nennt Datei und Zählung')
  const kulisse = lauf('kulisse', SORTIERT, undefined, 0, { nurReadme: true, readme: 'k\na b\nc\n', extra: { 'tools/x-kulisse.mjs': OHNE } })
  assert.equal(kulisse.status, 1, `Kulisse mit spawnSync ohne Frist macht die Vorprüfung rot: ${kulisse.text}`)
  assert.match(kulisse.text, /tools\/x-kulisse\.mjs: 1 Kindprozess-Aufrufe ohne Frist/, 'Meldung nennt die Kulisse')
  const kindFrist = lauf('kindfrist', SORTIERT, OHNE.replace("['-v']", "['-v'], { timeout: 5000 }"))
  assert.equal(kindFrist.status, 0, `spawnSync mit timeout bleibt grün: ${kindFrist.text}`)
  const kindAus = lauf('kindaus', SORTIERT, undefined, 0, { nurReadme: true, readme: 'k\na b\nc\n', basis: { 'tools/alt.test.mjs': OHNE } })
  assert.equal(kindAus.status, 0, `ohne berührten Test läuft die Ratsche nicht: ${kindAus.text}`)
  // Last-Wächter (Skill performance-zuerst): Attrappen geben ihre Argumente aus; rot, nur für Dateien im Umfang des Diffs, Gesamtlauf bei Änderung des Wächters selbst.
  const LAST_ROT = "console.error('LAST-ARGV:' + process.argv.slice(2).join(' '))\nprocess.exit(1)\n"
  const LAST_GRUEN = "console.log('ok')\n"
  const lastRot = lauf('lastrot', SORTIERT, undefined, 0, { basis: { 'tools/regex-last.mjs': LAST_ROT, 'tools/takt-wache.mjs': LAST_GRUEN }, extra: { 'extension/x.js': 'const a = 1\n' }, zusatz: ' extension/x.js' })
  assert.equal(lastRot.status, 1, `roter Regex-Wächter bei geänderter Erweiterungsdatei macht die Vorprüfung rot: ${lastRot.text}`)
  assert.match(lastRot.text, /Regex-Last \(regex-last\) rot:[\s\S]*LAST-ARGV:--dateien extension\/x\.js/, 'der Wächter bekommt genau die Dateien des Diffs über --dateien')
  assert.doesNotMatch(lastRot.text, /Takt ohne Bremse/, 'grüner Takt-Wächter meldet nichts')
  const lastGruen = lauf('lastgruen', SORTIERT, undefined, 0, { basis: { 'tools/regex-last.mjs': LAST_GRUEN, 'tools/takt-wache.mjs': LAST_GRUEN }, extra: { 'extension/x.js': 'const a = 1\n' }, zusatz: ' extension/x.js' })
  assert.equal(lastGruen.status, 0, `grüne Last-Wächter lassen die Vorprüfung grün: ${lastGruen.text}`)
  const lastAus = lauf('lastaus', SORTIERT, undefined, 0, { extra: { 'tools/regex-last.mjs': LAST_ROT, 'tools/takt-wache.mjs': LAST_ROT } })
  assert.equal(lastAus.status, 1, 'Änderung am Wächter selbst löst den Gesamtlauf aus')
  assert.match(lastAus.text, /LAST-ARGV:\s*$/m, 'Gesamtlauf ohne --dateien')
  const lastNichts = lauf('lastnichts', SORTIERT, undefined, 0, { basis: { 'tools/regex-last.mjs': LAST_ROT, 'tools/takt-wache.mjs': LAST_ROT } })
  assert.equal(lastNichts.status, 0, `ohne Datei im Umfang laufen die Last-Wächter nicht: ${lastNichts.text}`)
  const MUT = JSON.stringify([{ name: 'neu', aenderungen: [{ datei: 'a.ts', suche: 'a', ersetze: 'b' }] }])
  const mutant = lauf('mutant', SORTIERT, undefined, 0, { basis: { 'a.ts': 'a', 'tools/mutationsanker-verrutscht-bekannt.json': '{}\n' }, extra: { 'tools/mutationen/x.json': MUT }, zusatz: ' tools/mutationen/x.json' })
  assert.match(mutant.text, /! Hinweis: tools\/mutationen\/x\.json: neuer Mutant „neu“ ohne Feld tests/, 'main meldet den Mutanten ohne tests')
  assert.equal(mutant.status, 0, `der Hinweis bricht nicht ab: ${mutant.text}`)
  // Neue Testdatei (tools/zeit.test.mjs): Hinweis ohne Beleg „rot an der Basis“, mit Beleg keiner; beides bricht nicht ab.
  const ohneBeleg = lauf('ohnebeleg', SORTIERT)
  assert.match(ohneBeleg.text, /! Hinweis: Neuer Test tools\/zeit\.test\.mjs: kein Beleg „rot an der Basis“/, 'main meldet den fehlenden Basis-Beleg')
  assert.equal(ohneBeleg.status, 0, `der Hinweis bricht nicht ab: ${ohneBeleg.text}`)
  const mitBeleg = lauf('mitbeleg', SORTIERT, undefined, 0, { zusatz: '\nBasis: Fall 1 rot (✖)' })
  assert.doesNotMatch(mitBeleg.text, /kein Beleg „rot an der Basis“/, 'mit Beleg im Text kein Hinweis')
  // Q7c: Mutantenbeleg ersetzt „rot an der Basis“ nur bei unverändertem Prüfling (tools/pruef.mjs, vom Test importiert)
  const MBELEG = '\nMutationsprobe: Mutant „Grenze +1“ rot, Mutant „Weiche gedreht“ rot.'
  const PRUEFTEST = "import { f } from './pruef.mjs'\nexport const x = f\n"
  const mutantUnveraendert = lauf('mutunver', SORTIERT, PRUEFTEST, 0, { basis: { 'tools/pruef.mjs': 'export const f = 1\n' }, zusatz: MBELEG })
  assert.doesNotMatch(mutantUnveraendert.text, /kein Beleg „rot an der Basis“/, 'Prüfling unverändert + Mutantenbeleg: kein Hinweis')
  const mutantGeaendert = lauf('mutgeaend', SORTIERT, PRUEFTEST, 0, { basis: { 'tools/pruef.mjs': 'export const f = 1\n' }, extra: { 'tools/pruef.mjs': 'export const f = 2\n' }, zusatz: `${MBELEG} tools/pruef.mjs` })
  assert.match(mutantGeaendert.text, /! Hinweis: Neuer Test tools\/zeit\.test\.mjs: kein Beleg „rot an der Basis“/, 'Prüfling geändert: Basisbeleg bleibt Pflicht')
  const ohneMutant = lauf('ohnemut', SORTIERT, PRUEFTEST, 0, { basis: { 'tools/pruef.mjs': 'export const f = 1\n' } })
  assert.match(ohneMutant.text, /! Hinweis: Neuer Test tools\/zeit\.test\.mjs: kein Beleg „rot an der Basis“/, 'Mutantenbeleg fehlt: Basisbeleg bleibt Pflicht')
  // Sammelzug: PR_BASIS=zug vergleicht gegen origin/zug (die Datei der Fahrt gehört nicht zum PR); ohne PR_BASIS gegen main, dort ist sie ungenannt
  // Die Fahrt hebt die Version der Erweiterung (Workflow auf main); gegen zug ist das keine Anhebung des PR, gegen main schon.
  const ZUG_DATEI = { 'docs/zug-nur.md': 'z\n', 'extension/manifest.json': '{\n  "version": "1.0.1"\n}\n' }
  const MANIFEST_MAIN = { 'extension/manifest.json': '{\n  "version": "1.0.0"\n}\n' }
  const zugBasis = lauf('zugbasis', SORTIERT, undefined, 0, { basis: MANIFEST_MAIN, zug: ZUG_DATEI, prBasis: 'zug', zusatz: '\nBasis: rot' })
  assert.equal(zugBasis.status, 0, `PR_BASIS=zug: nur die eigenen Dateien: ${zugBasis.text}`)
  assert.match(zugBasis.text, /✓ Vorprüfung: 2 Dateien/, 'Diff gegen zug zählt die zwei eigenen Dateien')
  const zugGegenMain = lauf('zugmain', SORTIERT, undefined, 0, { basis: MANIFEST_MAIN, zug: ZUG_DATEI, zusatz: '\nBasis: rot' })
  assert.equal(zugGegenMain.status, 1, 'ohne PR_BASIS: Vergleich gegen main nimmt die Datei des Zugs mit')
  assert.match(zugGegenMain.text, /nicht erwähnt \(2\): .*docs\/zug-nur\.md/, 'Meldung nennt die Datei des Zugs')
  assert.match(zugGegenMain.text, /Version 1\.0\.0 -> 1\.0\.1 im PR angehoben/, 'gegen main gilt die Anhebung der Fahrt als Anhebung des PR')
  // Schalter an, kein PR_BASIS: Basis zug wie in pr-einreichen.sh; gesetztes PR_BASIS=main geht vor (dann gegen main)
  const schalterAn = lauf('schalteran', SORTIERT, undefined, 0, { basis: MANIFEST_MAIN, zug: ZUG_DATEI, schalter: true, zusatz: '\nBasis: rot' })
  assert.equal(schalterAn.status, 0, `Schalter an ohne PR_BASIS: nur die eigenen Dateien: ${schalterAn.text}`)
  assert.match(schalterAn.text, /✓ Vorprüfung: 2 Dateien/, 'Diff gegen zug zählt die zwei eigenen Dateien')
  const mainGewinnt = lauf('maingewinnt', SORTIERT, undefined, 0, { basis: MANIFEST_MAIN, zug: ZUG_DATEI, schalter: true, prBasis: 'main', zusatz: '\nBasis: rot' })
  assert.equal(mainGewinnt.status, 1, 'PR_BASIS=main geht dem Schalter vor')
  assert.match(mainGewinnt.text, /nicht erwähnt \(2\): .*docs\/zug-nur\.md/, 'Meldung nennt die Datei des Zugs')
  const zugGewinnt = lauf('zuggewinnt', SORTIERT, undefined, 0, { basis: MANIFEST_MAIN, zug: ZUG_DATEI, schalter: false, prBasis: 'zug', zusatz: '\nBasis: rot' })
  assert.equal(zugGewinnt.status, 0, `PR_BASIS=zug gilt auch bei aus: ${zugGewinnt.text}`)
  // Q7u: neues Werkzeug unter tools/ ohne Test (Regel des Wächters werkzeug-ohne-test-wache) macht die Vorprüfung rot, wie die Kette.
  const WERKZEUG = 'export const a = 1\n'
  const neuOhne = lauf('wzohne', SORTIERT, undefined, 0, { extra: { 'tools/neu-a.mjs': WERKZEUG, 'tools/neu-b.mjs': WERKZEUG, 'tools/neu-b.test.mjs': "import { a } from './neu-b.mjs'\nexport const x = a\n" } })
  assert.equal(neuOhne.status, 1, `neues Werkzeug ohne Test macht die Vorprüfung rot: ${neuOhne.text}`)
  assert.match(neuOhne.text, /tools\/neu-a\.mjs hat keinen Test/, 'Meldung nennt das Werkzeug ohne Test')
  assert.doesNotMatch(neuOhne.text, /tools\/neu-b\.mjs hat keinen Test/, 'das Werkzeug mit Test bleibt unbeanstandet')
  const GRUND = 'tools/neu-c.mjs # braucht Chromium im Testjob'
  const neuFrei = lauf('wzfrei', SORTIERT, undefined, 0, { extra: { 'tools/neu-c.mjs': WERKZEUG, 'tools/neu-d.mjs': WERKZEUG, 'tools/werkzeug-ohne-test-freigabe.txt': `# Freigaben\n${GRUND}\ntools/neu-d.mjs # braucht ebenfalls Chromium\n` } })
  assert.equal(neuFrei.status, 0, `neue Werkzeuge auf der Freigabeliste bleiben grün: ${neuFrei.text}`)
  const altWz = { 'tools/alt-e.mjs': WERKZEUG, 'tools/alt-f.mjs': WERKZEUG, 'tools/werkzeug-ohne-test-bekannt.txt': '# alt\ntools/alt-e.mjs # Altbestand\ntools/alt-f.mjs # Altbestand\n' }
  const altGeaendert = lauf('wzalt', SORTIERT, undefined, 0, { basis: altWz, extra: { 'tools/alt-e.mjs': 'export const a = 2\n', 'tools/alt-f.mjs': 'export const a = 3\n' } })
  assert.equal(altGeaendert.status, 0, `geändertes Altwerkzeug ohne Test bleibt grün (nur neue zählen): ${altGeaendert.text}`)
  // prtext/: angelegte Abgabe-Texte rot (Verdrahtung von prtextRot in main), Löschen eines vorhandenen grün
  const BERICHT = { 'prtext/a/bericht.md': 'x\n' }
  const prtextNeu = lauf('prtextneu', SORTIERT, undefined, 0, { extra: BERICHT, zusatz: ' prtext/a/bericht.md' })
  assert.equal(prtextNeu.status, 1, `neue Datei unter prtext/ macht die Vorprüfung rot: ${prtextNeu.text}`)
  assert.match(prtextNeu.text, /✖ Vorprüfung: Dateien unter prtext\/ gehören nicht in einen PR.*: prtext\/a\/bericht\.md/, 'Meldung nennt die Datei')
  const prtextWeg = lauf('prtextweg', SORTIERT, undefined, 0, { basis: BERICHT, loesche: ['prtext/a/bericht.md'], zusatz: ' prtext/a/bericht.md' })
  assert.equal(prtextWeg.status, 0, `Löschen unter prtext/ bleibt grün: ${prtextWeg.text}`)
  // Leckschutz (N-376): Kulisse eines privaten Ordners (je zwei Dateien unter arbeit/ und dirigent/), Ort über PR_PRIVAT_ORDNER; nie ein echter Ordner
  const PRIVAT = join(wurzel, 'privat-kulisse')
  const GEHEIM = ['Erste private Zeile des Arbeitsstands, nur dort.', 'Zweite private Zeile des Arbeitsstands, nur dort.', 'Dritte private Zeile aus dem Dirigentenordner hier.', 'Vierte private Zeile aus dem Dirigentenordner hier.']
  schreibeExtra(PRIVAT, { 'arbeit/a.md': `${GEHEIM[0]}\n`, 'arbeit/b.md': `${GEHEIM[1]}\n`, 'dirigent/c.md': `${GEHEIM[2]}\n`, 'dirigent/d.md': `${GEHEIM[3]}\n` })
  const PRIV_ENV = { PR_PRIVAT_ORDNER: PRIVAT }
  const leckDiff = lauf('leckdiff', SORTIERT, undefined, 0, { env: PRIV_ENV, extra: { 'docs/notiz-leck.md': `harmlos\n${GEHEIM[3]}\n` }, zusatz: ' docs/notiz-leck.md' })
  assert.equal(leckDiff.status, 1, `private Zeile im Diff macht die Vorprüfung rot: ${leckDiff.text}`)
  assert.match(leckDiff.text, /Leckschutz: .*docs\/notiz-leck\.md:2(?!\d)/, 'Meldung nennt Datei und Zeilennummer')
  assert.doesNotMatch(leckDiff.text, /Vierte private Zeile/, 'der private Text bleibt aus der Ausgabe')
  const leckText = lauf('lecktext', SORTIERT, undefined, 0, { env: PRIV_ENV, zusatz: `\n${GEHEIM[0]}` })
  assert.equal(leckText.status, 1, `private Zeile im PR-Text macht die Vorprüfung rot: ${leckText.text}`)
  assert.match(leckText.text, /Leckschutz: .*PR-Text Zeile 3/, 'Meldung nennt die Zeile im Text')
  const leckSauber = lauf('lecksauber', SORTIERT, undefined, 0, { env: PRIV_ENV, extra: { 'docs/notiz-leck.md': 'harmlos\nnoch eine harmlose Zeile, die lang genug für den Vergleich ist\n' }, zusatz: ' docs/notiz-leck.md' })
  assert.equal(leckSauber.status, 0, `Diff und Text ohne Treffer bleiben grün: ${leckSauber.text}`)
  const leckOhneOrdner = lauf('leckohne', SORTIERT, undefined, 0, { env: { PR_PRIVAT_ORDNER: join(wurzel, 'gibt-es-nicht') }, extra: { 'docs/notiz-leck.md': `${GEHEIM[3]}\n` }, zusatz: ' docs/notiz-leck.md' })
  assert.equal(leckOhneOrdner.status, 0, `fehlender privater Ordner: Prüfung läuft still durch: ${leckOhneOrdner.text}`)
  // Verrutschte Anker (16.12.2026, PR 6983; 28.12.2026): Zeilen nur verschoben = grün ohne Änderung der Liste; trifft die alte Nummer danach den Nachbarn = rot mit Rezept, neu gesetzt = grün;
  // liegt auf ihr kein Treffer mehr = toter Anker mit demselben Rezept; ohne berührte angekerte Datei läuft die Prüfung nicht.
  const ANKER_BASIS = { 'q.ts': 'eins\ndrei\nx\ndrei\n', 'tools/mutationsanker-verrutscht-bekannt.json': '{}\n', 'tools/mutationen/l.json': JSON.stringify([{ name: 'e', datei: 'q.ts', suche: 'drei', ersetze: 'X', zeile: 4 }, { name: 'f', datei: 'q.ts', suche: 'eins', ersetze: 'X', zeile: 1 }]) }
  const ANKER_NEU = 'neu\nneu\neins\ndrei\nx\ndrei\n'
  const verschoben = lauf('verschoben', SORTIERT, undefined, 0, { basis: { ...ANKER_BASIS, 'q.ts': 'eins\ndrei\nx\n' }, extra: { 'q.ts': 'neu\neins\ndrei\nx\n' }, zusatz: ' q.ts' })
  assert.equal(verschoben.status, 0, `Zeile eingefügt, Suchtexte eindeutig, Liste unberührt bleibt grün: ${verschoben.text}`)
  const tot = lauf('ankertot', SORTIERT, undefined, 0, { basis: ANKER_BASIS, extra: { 'q.ts': `neu\n${ANKER_BASIS['q.ts']}` }, zusatz: ' q.ts' })
  assert.equal(tot.status, 1, `mehrdeutiger Anker ohne Treffer auf seiner Nummer macht die Vorprüfung rot: ${tot.text}`)
  assert.match(tot.text, /„e“: nicht gefunden \(q\.ts: nicht gefunden auf Zeile 4\); nachziehen: node tools\/mutationsanker\.mjs --ankern <datei>/, 'toter Anker nennt das Rezept')
  const verrutscht = lauf('verrutscht', SORTIERT, undefined, 0, { basis: ANKER_BASIS, extra: { 'q.ts': ANKER_NEU }, zusatz: ' q.ts' })
  assert.equal(verrutscht.status, 1, `alte Nummer trifft den Nachbarn macht die Vorprüfung rot: ${verrutscht.text}`)
  assert.match(verrutscht.text, /✖ Vorprüfung: Mutationsanker treffen eine andere Stelle als auf der Basis origin\/main.*l\.json: 1 verrutschte Anker, erlaubt 0/, 'Meldung nennt Liste und Zahl')
  assert.match(verrutscht.text, /l\.json: „e“: q\.ts: gemeint ist Zeile 6, getroffen wird Zeile 4/, 'Meldung nennt die Fundstelle')
  assert.match(verrutscht.text, /node tools\/mutationsanker\.mjs --ankern q\.ts\./, 'Meldung nennt das Rezept')
  const nachgezogen = lauf('nachgezogen', SORTIERT, undefined, 0, { basis: ANKER_BASIS, extra: { 'q.ts': ANKER_NEU, 'tools/mutationen/l.json': JSON.stringify([{ name: 'e', datei: 'q.ts', suche: 'drei', ersetze: 'X', zeile: 6, zeilentext: 'x\ndrei' }, { name: 'f', datei: 'q.ts', suche: 'eins', ersetze: 'X', zeile: 1 }]) }, zusatz: ' q.ts tools/mutationen/l.json' })
  assert.equal(nachgezogen.status, 0, `Liste nachgezogen bleibt grün: ${nachgezogen.text}`)
  const unberuehrt = lauf('unberuehrt', SORTIERT, undefined, 0, { nurReadme: true, readme: 'k\na b\nc\n', basis: { ...ANKER_BASIS, 'q.ts': ANKER_NEU } })
  assert.equal(unberuehrt.status, 0, `ohne berührte angekerte Datei läuft die Bestandsprüfung nicht (Basis hat selbst verrutschte Anker): ${unberuehrt.text}`)
  // Auflagen-Klassen (22.12.2026): Beleg neuer Tests, Verdrahtung, Ankerziel, Diff-Größe, betroffene Prüfungen; je ein roter Fall über main() und die Gegenprobe
  const PRUEFLING = { basis: { 'tools/pruef.mjs': 'export const f = 1\n' }, extra: { 'tools/pruef.mjs': 'export const f = 2\n' } }
  const belegFehlt = lauf('belegfehlt', SORTIERT, PRUEFTEST, 0, { ...PRUEFLING, zusatz: ' tools/pruef.mjs' })
  assert.equal(belegFehlt.status, 1, `neuer Test zu geändertem Prüfling ohne Beleg macht die Vorprüfung rot: ${belegFehlt.text}`)
  assert.match(belegFehlt.text, /✖ Vorprüfung: Test ohne Beleg, dass er etwas fängt: tools\/zeit\.test\.mjs/, 'Meldung nennt den Test')
  const belegDa = lauf('belegda', SORTIERT, PRUEFTEST, 0, { ...PRUEFLING, zusatz: '\nAn der Basis rot: Fall 1. tools/pruef.mjs' })
  assert.equal(belegDa.status, 0, `mit Beleg grün: ${belegDa.text}`)
  const ruf = lauf('ruf', SORTIERT, undefined, 0, { basis: { 'tools/alt-g.mjs': 'export const a = 1\n', 'tools/alt-h.mjs': 'export const h = () => 1\n', 'tools/werkzeug-ohne-test-bekannt.txt': '# alt\ntools/alt-g.mjs # Altbestand\ntools/alt-h.mjs # Altbestand\n' }, extra: { 'tools/alt-g.mjs': "import { h } from './alt-h.mjs'\nexport const a = h()\n" }, zusatz: ' tools/alt-g.mjs' })
  assert.match(ruf.text, /! Hinweis: Verdrahtung tools\/alt-g\.mjs: neuer Aufruf h ohne Mutant/, 'main meldet den ungeprüften Aufruf')
  assert.equal(ruf.status, 0, `der Hinweis bricht nicht ab: ${ruf.text}`)
  const zielListe = (zeile) => JSON.stringify([{ name: 'z', datei: 'q.ts', suche: '2', ersetze: '0', zeile, tests: ['node t'] }])
  const ZIEL = { basis: { 'q.ts': 'x2\ny2\n', 'tools/mutationsanker-verrutscht-bekannt.json': '{}\n', 'tools/mutationen/l.json': zielListe(2) }, zusatz: ' q.ts tools/mutationen/l.json' }
  const zielFalsch = lauf('zielfalsch', SORTIERT, undefined, 0, { ...ZIEL, extra: { 'q.ts': 'neu\nx2\ny2\n', 'tools/mutationen/l.json': zielListe(2).replace('"z"', '"z" ') } })
  assert.equal(zielFalsch.status, 1, `Anker auf der Nachbarstelle macht die Vorprüfung rot: ${zielFalsch.text}`)
  assert.match(zielFalsch.text, /„z“: q\.ts zeile 2, richtig 3 \(vorher 2\)/, 'Meldung nennt die richtige Zeile')
  const zielRichtig = lauf('zielrichtig', SORTIERT, undefined, 0, { ...ZIEL, extra: { 'q.ts': 'neu\nx2\ny2\n', 'tools/mutationen/l.json': zielListe(3) } })
  assert.equal(zielRichtig.status, 0, `richtig nachgezogen bleibt grün: ${zielRichtig.text}`)
  const QUELLEN = { 'tools/quellen-liste.sh': 'QUELLEN=(\n  data/x\n)\n' }
  const gross = lauf('gross', SORTIERT, undefined, 0, { basis: QUELLEN, extra: { 'docs/gross.txt': `${'x'.repeat(401_000)}\n` }, zusatz: ' docs/gross.txt' })
  assert.equal(gross.status, 1, 'Diff über der Prüfergrenze macht die Vorprüfung rot')
  assert.match(gross.text, /Diff zu groß für den Prüfer .*docs\/gross\.txt \(401 KB\)/, 'Meldung nennt die Datei')
  const AN = { VORPRUEFUNG_TESTS: '' }
  const testRot = lauf('testrot', SORTIERT, "console.error('FEHLER: Soll 1')\nprocess.exit(1)\n", 0, { env: AN })
  assert.equal(testRot.status, 1, `roter betroffener Test macht die Vorprüfung rot: ${testRot.text}`)
  assert.match(testRot.text, /✖ Vorprüfung: Betroffene Prüfung rot: node tools\/zeit\.test\.mjs\n {4}FEHLER: Soll 1/, 'Meldung nennt Befehl und Fehlerzeile')
  const testLang = lauf('testlang', SORTIERT, undefined, 0, { env: AN, basis: { 'tools/pruef-dauern.json': '{"tests":{"zeit.test.mjs":99}}\n' } })
  assert.equal(testLang.status, 0, `zu langer Test wird nicht gefahren: ${testLang.text}`)
  assert.match(testLang.text, /! Hinweis: 1 betroffene Prüfungen liefen nicht .*tools\/zeit\.test\.mjs/, 'main gibt den Hinweis weiter')
  console.log('pr-vorpruefung-lauf.test: ok (Test ohne Beleg rot, mit Beleg grün, Verdrahtung als Hinweis, Ankerziel falsch rot, richtig grün, Diff zu groß rot, betroffener Test rot, zu langer Test als Hinweis, verrutschte Anker rot, nachgezogen grün, unberührt nicht gefahren, Leckschutz Diff rot, Text rot, sauber grün, ohne Ordner grün, prtext angelegt rot, gelöscht grün, doppelt rot, Reihenfolge egal, sortiert grün, Uhr über Grenze rot, an Grenze grün, Leerraum rot, Ausweg grün, Daten-Titel rot, Bot-Pfade-Wächter bei Kettendatei rot, ohne Kettendatei nicht gefahren, Kindprozess ohne Frist rot, mit Frist grün, ohne berührten Test nicht gefahren, Mutant ohne tests und alter Stempel als Hinweis, neuer Eintrag ohne Stempel-Hinweis, neuer Test mit/ohne Basis-Beleg, neues Werkzeug ohne Test rot, mit Test oder Freigabe grün, geändertes Altwerkzeug grün, Basis zug, Schalter an gibt zug, PR_BASIS vor Schalter)')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
