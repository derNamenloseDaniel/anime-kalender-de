/**
 * Test zu tools/pr-aussehen-betroffen.mjs (Scope-Job der PR-Prüfkette: starten die 19 Aussehen-Jobs?). Feste Eingaben, Attrappe für git und Datei.
 * Die Vollständigkeit der Liste gegen `check:panel` und Co. prüft tools/pr-aussehen-pfade.test.mjs; der Sammeljob (tools/kette-urteil.test.mjs) lässt
 * übersprungene Aussehen-Jobs nur bei `aussehen=0` zu.
 */
import assert from 'node:assert/strict'
import { INSTALL_HOOKS, LISTE_DATEI, aussehenSkripte, ausgabe, betroffen, listeAus, paketUrteil } from './pr-aussehen-betroffen.mjs'

const liste = listeAus('# Kopf\n\ntools/a-b.mjs\ntools/c.mjs\n')
assert.deepEqual([...liste], ['tools/a-b.mjs', 'tools/c.mjs'], 'Kommentar- und Leerzeilen zählen nicht')

// Oberfläche und Workflow lösen aus
for (const d of ['web/src/App.tsx', 'web/src/lib/x.ts', 'shared/ansicht-seiten.ts', 'shared/x/y.ts', 'web/buehne/mockups/a.tsx', 'extension/popup.css', 'extension/sub/x.css', '.github/workflows/pr-pruefung.yml', 'package.json', 'tools/pr-aussehen-pfade.txt', 'tools/pr-aussehen-betroffen.mjs', 'pipeline/build-share-pages.ts', 'pipeline/lib/titel-seite.ts', 'pipeline/lib/termin-seite.ts', 'pipeline/lib/ansicht-seiten.ts', 'pipeline/lib/titel-verzeichnis.ts', 'pipeline/lib/startseite.ts']) {
  assert.equal(betroffen([d], liste), true, `${d} löst aus`)
}
// Alles andere nicht, auch nicht Beinahe-Treffer
for (const d of ['docs/wissen/betrieb.md', 'data/curated/x.yaml', 'worker/src/a.ts', 'extension/popup.js', 'extension/x.css.map', '.github/workflows/pr-pruefung.yml.bak', '.github/workflows/nacht-pruefung.yml', 'web/srcx/a.ts', 'sharedx/a.ts', 'xshared/a.ts', 'shared', 'web/buehne', 'package.json5', 'tools/pr-aussehen-betroffen.mjsx', 'tools/pr-aussehen-betroffen.test.mjs', 'tools/andere.mjs', 'tools/c.mjsx', 'xtools/c.mjs', 'pipeline/lib/titel-namen.ts', 'pipeline/lib/util.ts', 'pipeline/lib/titel-seite.test.ts', 'pipeline/lib/titel-seite.tsx', 'pipeline/lib/sub/titel-seite.ts', 'pipeline/lib/xtermin-seite.ts', 'pipeline/build-share-pages.tsx', 'pipeline/check-seiten-seo.ts', 'pipeline/lib/titel-seitexts', 'pipeline/lib/startseitexts', 'pipeline/lib/titel-seite.ts.bak', 'xpipeline/lib/startseite.ts']) {
  assert.equal(betroffen([d], liste), false, `${d} löst nicht aus`)
}
// Liste gilt wörtlich: Punkt und Bindestrich sind keine Muster
assert.equal(betroffen(['tools/c.mjs'], liste), true, 'Werkzeug der Liste löst aus')
assert.equal(betroffen(['tools/cxmjs'], liste), false, 'Punkt wörtlich')
assert.equal(betroffen(['tools/aXb.mjs'], liste), false, 'Bindestrich wörtlich')
assert.equal(betroffen([], liste), false, 'keine Änderung löst nichts aus')
assert.equal(betroffen(['docs/a.md', 'tools/c.mjs', 'data/x.yaml'], liste), true, 'eine Datei unter vielen genügt')

// Ausgabezeile: genau 1 oder 0, git-Aufruf mit Basis und Kopf, Liste aus der festen Datei
{
  const aufrufe = []
  const lies = (p) => {
    aufrufe.push(`lies ${p}`)
    return 'tools/c.mjs\n'
  }
  const mit = (zeilen) => (args) => {
    aufrufe.push(args.join(' '))
    return zeilen
  }
  assert.equal(ausgabe('B', 'K', mit('docs/a.md\ntools/c.mjs\n'), lies), 'aussehen=1')
  assert.equal(aufrufe[0], 'diff --name-only B K', 'git diff --name-only <Basis> <Kopf>')
  assert.equal(aufrufe[1], `lies ${LISTE_DATEI}`)
  assert.equal(LISTE_DATEI, 'tools/pr-aussehen-pfade.txt')
  assert.equal(ausgabe('B', 'K', mit('docs/a.md\ndata/x.yaml\n'), lies), 'aussehen=0')
  assert.equal(ausgabe('B', 'K', mit(''), lies), 'aussehen=0', 'leerer Diff: 0, nie eine leere Ausgabe')
  assert.equal(ausgabe('B', 'K', mit('web/src/a.tsx'), () => ''), 'aussehen=1', 'leere Liste, Oberfläche geändert')
  assert.throws(() => ausgabe('B', 'K', () => { throw new Error('git kaputt') }, lies), /git kaputt/, 'Fehler von git schlägt durch (der Scope-Job wird rot, nie „0“)')
  assert.throws(() => ausgabe('B', 'K', mit('a'), () => { throw new Error('Liste fehlt') }), /Liste fehlt/, 'fehlende Liste schlägt durch')
}

// package.json zählt nur, wenn die Oberfläche etwas davon hat (N-114): Fixture-Workflow mit Aussehen-Job und fremden Jobs, Fixture-Skripte mit Kette
{
  const workflow = [
    'jobs:',
    '  scope:',
    '    steps:',
    '      - run: npm run check:fremd',
    '  aussehen:',
    '    strategy:',
    '      matrix:',
    '        include:',
    '          - teil: Panel',
    '            befehl: npm run check:panel',
    '          - teil: Lighthouse',
    '            befehl: npm run -s check:lighthouse',
    '            frist: 25 # nicht npm run check:bestand',
    '          # kein npm run check:bestand hier',
    '    steps:',
    '      - run: npm run build',
    '      - run: npm test',
    '  aussehen-bau:',
    '    steps:',
    '      - run: npm run nur-im-bau',
    '  sammel:',
    '    steps:',
    '      - run: npm run check:worker',
    '',
  ].join('\n')
  const skripte = {
    build: 'tsc -b && vite build',
    test: 'node tools/t.mjs',
    'check:panel': 'node tools/schwer.mjs npm run check:panel-teile',
    'check:panel-teile': 'node tools/a.mjs && npm run check:tief',
    'check:tief': 'node tools/b.mjs',
    'check:lighthouse': 'node tools/lighthouse-messen.mjs',
    'check:worker': 'tsc --noEmit -p worker/tsconfig.json',
    'check:fremd': 'node tools/f.mjs',
    'check:bestand': 'node tools/g.mjs',
  }
  const grund = { name: 'x', type: 'module', scripts: skripte, dependencies: { react: '1' }, devDependencies: { vite: '1' } }
  const paket = (p = grund) => JSON.stringify(p, null, 2)
  const mitSkript = (name, wert) => paket({ ...grund, scripts: { ...skripte, [name]: wert } })
  const ohneSkript = (name) => paket({ ...grund, scripts: Object.fromEntries(Object.entries(skripte).filter(([n]) => n !== name)) })
  const lauf = (neu, dateien = 'package.json\n', alt = paket(), yml = workflow) =>
    ausgabe('B', 'K', (args) => (args[0] === 'diff' ? dateien : args[1] === 'B:package.json' ? alt : neu), (p) => (p === LISTE_DATEI ? 'tools/c.mjs\n' : yml))
  // nur ein Skript, das kein Aussehen-Teil aufruft: 0
  assert.equal(lauf(mitSkript('check:worker', 'tsc --noEmit -p worker/tsconfig.json && node tools/neu.mjs')), 'aussehen=0', 'nur check:worker geändert')
  assert.equal(lauf(mitSkript('check:bestand', 'node tools/h.mjs')), 'aussehen=0', 'nur check:bestand geändert')
  assert.equal(lauf(mitSkript('check:neu', 'node tools/n.mjs')), 'aussehen=0', 'neues fremdes Skript')
  assert.equal(lauf(paket({ scripts: skripte, devDependencies: grund.devDependencies, dependencies: grund.dependencies, type: 'module', name: 'x' })), 'aussehen=0', 'nur andere Schlüsselfolge')
  // außerhalb von scripts geändert: 1
  assert.equal(lauf(paket({ ...grund, dependencies: { ...grund.dependencies, vite: '2' } })), 'aussehen=1', 'dependencies.vite neu')
  assert.equal(lauf(paket({ ...grund, devDependencies: { vite: '2' } })), 'aussehen=1', 'devDependencies geändert')
  assert.equal(lauf(paket({ ...grund, overrides: { a: '1' } })), 'aussehen=1', 'overrides neu')
  assert.equal(lauf(paket({ ...grund, type: 'commonjs' })), 'aussehen=1', 'type geändert')
  // Skript des Aussehen-Jobs oder seiner Kette geändert: 1
  assert.equal(lauf(mitSkript('check:lighthouse', 'node tools/lighthouse-messen.mjs --n 5')), 'aussehen=1', 'check:lighthouse geändert')
  assert.equal(lauf(mitSkript('build', 'vite build')), 'aussehen=1', 'build (Schritt des Jobs) geändert')
  assert.equal(lauf(mitSkript('nur-im-bau', 'vite build')), 'aussehen=1', 'Skript, das nur der gemeinsame Baujob aufruft')
  assert.equal(lauf(mitSkript('check:panel-teile', 'node tools/a.mjs')), 'aussehen=1', 'Glied der Kette geändert')
  assert.equal(lauf(mitSkript('check:tief', 'node tools/b2.mjs')), 'aussehen=1', 'Skript am Ende der Kette geändert')
  assert.equal(lauf(ohneSkript('check:tief')), 'aussehen=1', 'Skript der Kette entfernt')
  assert.equal(lauf(mitSkript('prebuild', 'node tools/v.mjs')), 'aussehen=1', 'Hook pre<Skript> eines genutzten Skripts')
  assert.equal(lauf(mitSkript('postbuild', 'node tools/v.mjs')), 'aussehen=1', 'Hook post<Skript> eines genutzten Skripts')
  assert.equal(lauf(mitSkript('test', 'node tools/t2.mjs')), 'aussehen=1', '`npm test` im Job')
  assert.equal(lauf(mitSkript('prefremd', 'node tools/v.mjs')), 'aussehen=0', 'Hook eines fremden Skripts')
  assert.equal(lauf(paket(), 'package.json\n', mitSkript('prebuild', 'node tools/v.mjs')), 'aussehen=1', 'Hook des Basisstands entfernt')
  // Install-Hooks von `npm ci` (läuft in jedem Job): neu, geändert, entfernt je 1
  assert.equal(lauf(mitSkript('postinstall', 'node tools/v.mjs')), 'aussehen=1', 'Install-Hook postinstall neu')
  assert.equal(lauf(mitSkript('prepare', 'node tools/v.mjs')), 'aussehen=1', 'Install-Hook prepare neu')
  assert.equal(lauf(mitSkript('postprepare', 'node tools/v.mjs')), 'aussehen=1', 'Hook postprepare neu')
  assert.equal(lauf(mitSkript('preinstall', 'node tools/v2.mjs'), 'package.json\n', mitSkript('preinstall', 'node tools/v.mjs')), 'aussehen=1', 'Install-Hook preinstall geändert')
  assert.equal(lauf(mitSkript('install', 'node tools/v2.mjs'), 'package.json\n', mitSkript('install', 'node tools/v.mjs')), 'aussehen=1', 'Install-Hook install geändert')
  assert.equal(lauf(paket(), 'package.json\n', mitSkript('postinstall', 'node tools/v.mjs')), 'aussehen=1', 'Install-Hook postinstall entfernt')
  assert.equal(lauf(paket(), 'package.json\n', mitSkript('preprepare', 'node tools/v.mjs')), 'aussehen=1', 'Hook preprepare entfernt')
  assert.equal(lauf(mitSkript('postinstall', 'node tools/v.mjs'), 'package.json\n', mitSkript('postinstall', 'node tools/v.mjs')), 'aussehen=0', 'Install-Hook unverändert: nichts')
  assert.deepEqual(INSTALL_HOOKS, ['preinstall', 'install', 'postinstall', 'prepublish', 'preprepare', 'prepare', 'postprepare'], 'Liste der Install-Hooks von npm ci')
  // die Bausteine beim Namen: Menge des Jobs aus Workflow und Skripten, Urteil auch ohne das Drumherum
  assert.deepEqual([...aussehenSkripte(workflow, skripte)].sort(), ['build', 'check:lighthouse', 'check:panel', 'check:panel-teile', 'check:tief', 'nur-im-bau', 'test'], 'Menge: Ziele, Ketten, kein fremder Job, kein Kommentar')
  const mitHooks = aussehenSkripte(workflow, { ...skripte, prebuild: 'x', postbuild: 'y', prefremd: 'z' })
  assert.deepEqual([mitHooks.has('prebuild'), mitHooks.has('postbuild'), mitHooks.has('prefremd')], [true, true, false], 'Hooks genutzter Skripte gehören zur Menge')
  assert.equal(aussehenSkripte('jobs:\n  scope:\n    steps: []\n', skripte).size, 0, 'ohne Aussehen-Job leer')
  assert.equal(paketUrteil(paket(), paket({ ...grund, scripts: undefined }), workflow), true, 'Kopf ohne scripts: Zweifel')
  assert.equal(paketUrteil(paket({ ...grund, scripts: undefined }), paket(), workflow), true, 'Basis ohne scripts: Zweifel')
  assert.equal(paketUrteil('[]', '[]', workflow), true, 'kein Objekt: Zweifel')
  assert.equal(paketUrteil(paket(), mitSkript('check:worker', 'x'), workflow), false, 'nur check:worker: zählt nicht')
  // Zweifel: 1
  assert.equal(lauf('{ kaputt'), 'aussehen=1', 'Kopf-JSON kaputt')
  assert.equal(lauf(mitSkript('check:worker', 'x'), 'package.json\n', '{ kaputt'), 'aussehen=1', 'Basis-JSON kaputt')
  assert.equal(lauf('[]'), 'aussehen=1', 'JSON ohne Objekt')
  assert.equal(lauf(JSON.stringify({ name: 'x' })), 'aussehen=1', 'Kopf ohne scripts')
  assert.equal(lauf(mitSkript('check:worker', 'x'), 'package.json\n', paket(), 'jobs:\n  scope:\n    steps: []\n'), 'aussehen=1', 'Aussehen-Job nicht im Workflow')
  assert.equal(ausgabe('B', 'K', (a) => { if (a[0] === 'show') throw new Error('Datei fehlt in B'); return 'package.json\n' }, (p) => (p === LISTE_DATEI ? '' : workflow)), 'aussehen=1', 'Basisstand nicht lesbar')
  assert.equal(ausgabe('B', 'K', (a) => (a[0] === 'diff' ? 'package.json\n' : mitSkript('check:worker', 'x')), (p) => { if (p === LISTE_DATEI) return ''; throw new Error('weg') }), 'aussehen=1', 'Workflow nicht lesbar')
  // zusammen mit anderer Datei: die Oberfläche entscheidet
  const fremd = mitSkript('check:worker', 'x')
  assert.equal(lauf(fremd, 'package.json\nweb/src/a.tsx\n'), 'aussehen=1', 'package.json (0) mit Oberflächendatei')
  assert.equal(lauf(fremd, 'package.json\ntools/c.mjs\n'), 'aussehen=1', 'package.json (0) mit Werkzeug der Liste')
  assert.equal(lauf(fremd, 'package.json\ndocs/a.md\n'), 'aussehen=0', 'package.json (0) mit Doku bleibt 0')
  assert.equal(lauf(fremd, 'docs/a.md\n'), 'aussehen=0', 'ohne package.json im Diff bleibt es 0')
}
console.log('pr-aussehen-betroffen.test: Pfadregel, Liste wörtlich, Ausgabezeile und Fehlerwege grün')
