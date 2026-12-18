/** Tests zu `tools/wissen-pfade.mjs`: Aufruf `node tools/wissen-pfade.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { existsSync, readFileSync as lies } from 'node:fs'
import { basisFehler, istLokal, linkZiel, lokaleAusnahmen, neueGrenze, pfadAusStueck, pruefDateien, urteil, wissenPfade } from './wissen-pfade.mjs'

const repo = new Set(['tools/a.mjs', 'tools/b.test.mjs', 'pipeline/lib/x.ts', 'pipeline/lib/y.ts', 'docs/wissen/karte.md'])
const lokal = lokaleAusnahmen('# Kommentar\n**/.claude/worktrees/\n/docs/lokal-x\n')
const ausnahme = (p) => (istLokal(p, lokal) ? 'lokal' : p.startsWith('data/ign/') ? 'ignoriert' : null)
const text = [
  'Datei `tools/a.mjs` und `tools/b.test.mjs:12` stehen da.', // 1: zwei vorhandene Dateien (zweite mit :Zeile)
  'Ordner `pipeline/lib/` und `pipeline/lib` und `docs/wissen`.', // 2: Ordner mit und ohne Schrägstrich
  'Fehlt: `tools/weg.mjs` und `pipeline/lib/fehlt.ts.`', // 3: zwei fehlende
  'Ignoriert `data/ign/a.json` und `data/ign/b.json`.', // 4
  'Lokal `daniel-zum-abarbeiten/00-x.md` und `docs/lokal-x/y.md`.', // 5
  'Lokal2 `daniel-zum-abarbeiten/listen/a.md` und `.claude/worktrees/w/x`.', // 6
  'Platzhalter `tools/<name>.mjs` und `pipeline/check-*.ts` und `data/…`.', // 7
  '```',
  '`tools/im-zaun.mjs`', // 9: im Codezaun, nicht gezählt
  '```',
  'Befehl `node tools/a.mjs --x` und `tools/a.mjs --streng` und `tools/a.mjs --y=<z>` und `npm run x` und `tools/nach-zaun.mjs` und `https://x.de/tools/q`.', // 11
].join('\n')
const r = wissenPfade(text, repo, ausnahme)
const z = (l) => l.map((e) => `${e.zeile}:${e.pfad}`).join(' ')

assert.equal(z(r.fehlend), '3:tools/weg.mjs 3:pipeline/lib/fehlt.ts 11:tools/nach-zaun.mjs', 'fehlend: die drei, mit Zeile (auch nach dem Codezaun)')
assert.equal(z(r.ignoriert), '4:data/ign/a.json 4:data/ign/b.json', 'ignoriert: beide, nicht als fehlend')
assert.equal(z(r.lokal), '5:daniel-zum-abarbeiten/00-x.md 5:docs/lokal-x/y.md 6:daniel-zum-abarbeiten/listen/a.md 6:.claude/worktrees/w/x', 'lokal: feste Liste und Zeilen aus exclude')
assert.equal(z(r.platzhalter), '7:tools/<name>.mjs 7:pipeline/check-*.ts 7:data/…', 'Platzhalter: <…>, * und …')
console.log('  ✓ Fixture: fehlend, ignoriert, lokal, Platzhalter getrennt gezählt')

assert.equal(r.fehlend.length + r.ignoriert.length + r.lokal.length + r.platzhalter.length, 12, 'vorhandene Datei, Ordner, Zaun, Befehle zählen nirgends')
console.log('  ✓ vorhandene Dateien, Ordner, Codezaun und Befehlsreste fallen nicht in die Zähler')

// Überholt-Vermerk: Wort in derselben Zeile (ganzes Wort, klein oder mit großem Anfang), dann nicht fehlend, sondern eigene Rolle.
const vermerk = [
  'Alt `tools/alt1.mjs` (überholt: gibt es nicht mehr) und `tools/alt2.mjs`.', // 1: überholt
  '- Alt `tools/alt3.mjs` wurde entfernt, `tools/alt4.mjs` auch.', // 2: entfernt
  'Überholt: `tools/alt5.mjs`', // 3: großer Anfang
  'Normal `tools/normal1.mjs` und `tools/normal2.mjs` fehlen.', // 4: bleibt fehlend
  'Flexion `tools/flex.mjs` überholte Annahme, entfernte Datei, ÜBERHOLT?', // 5: kein ganzes Wort, bleibt fehlend
  '`tools/a.mjs` überholt', // 6: vorhandene Datei zählt nirgends
  'Entfernt: `tools/alt6.mjs`', // 7: großer Anfang bei entfernt
  'Vorsilbe `tools/vor.mjs` unüberholt und unentfernt', // 8: Buchstabe davor, kein ganzes Wort, bleibt fehlend
  'Datei `tools/gel1.mjs` gelöscht mit PR 1, `tools/gel2.mjs` auch.', // 9: gelöscht
  'Gelöscht: `tools/gel3.mjs`', // 10: großer Anfang bei gelöscht
  'Flexion `tools/gel4.mjs` gelöschte Datei, ungelöscht', // 11: kein ganzes Wort, bleibt fehlend
].join('\n')
const rv = wissenPfade(vermerk, repo, ausnahme)
assert.equal(z(rv.ueberholt), '1:tools/alt1.mjs 1:tools/alt2.mjs 2:tools/alt3.mjs 2:tools/alt4.mjs 3:tools/alt5.mjs 7:tools/alt6.mjs 9:tools/gel1.mjs 9:tools/gel2.mjs 10:tools/gel3.mjs', 'überholt/entfernt/gelöscht in derselben Zeile: eigene Rolle')
assert.equal(z(rv.fehlend), '4:tools/normal1.mjs 4:tools/normal2.mjs 5:tools/flex.mjs 8:tools/vor.mjs 11:tools/gel4.mjs', 'ohne Vermerkwort (auch Flexion, ganz groß) bleibt fehlend')
console.log('  ✓ Überholt-Vermerk: überholt und entfernt getrennt von fehlend, normale Zeile bleibt fehlend')

// „noch nicht angelegt“ (geplante, nie angelegte Datei): derselbe Vermerk, ganze Wortfolge, klein oder mit großem Anfang.
const geplant = [
  'Geplant `tools/plan1.mjs` ist noch nicht angelegt, `tools/plan2.mjs` auch.', // 1: klein
  'Noch nicht angelegt: `tools/plan3.mjs` und `tools/plan4.mjs`', // 2: großer Anfang
  'Flexion `tools/pf1.mjs` die noch nicht angelegte Datei', // 3: Flexion, bleibt fehlend
  'Teilwort `tools/pf2.mjs` ist nicht angelegt und noch nicht angelegtes', // 4: ohne „noch“ bzw. Flexion, bleibt fehlend
  'Teilwort `tools/pf3.mjs` nochnicht angelegt, unnoch nicht angelegt', // 5: bleibt fehlend
].join('\n')
const rg = wissenPfade(geplant, repo, ausnahme)
assert.equal(z(rg.ueberholt), '1:tools/plan1.mjs 1:tools/plan2.mjs 2:tools/plan3.mjs 2:tools/plan4.mjs', 'noch nicht angelegt: eigene Rolle überholt')
assert.equal(z(rg.fehlend), '3:tools/pf1.mjs 4:tools/pf2.mjs 5:tools/pf3.mjs', 'Flexion und Teilwort bleiben fehlend')
console.log('  ✓ „noch nicht angelegt“ zählt als Vermerk, Flexion und Teilwort nicht')

// Ohne Prüfer ist ein ignorierter Pfad fehlend (der Prüfer macht den Unterschied).
assert.equal(wissenPfade('`data/ign/a.json` `daniel-zum-abarbeiten/a.md`', repo).fehlend.length, 2)
console.log('  ✓ ohne Ausnahme-Prüfer fehlen beide')

assert.equal(pfadAusStueck('tools/a.mjs:12-15'), 'tools/a.mjs')
assert.equal(pfadAusStueck('tools/a.mjs#abschnitt'), 'tools/a.mjs')
assert.equal(pfadAusStueck('node tools/a.mjs'), null)
assert.equal(pfadAusStueck('tools/x/'), 'tools/x')
console.log('  ✓ pfadAusStueck')

assert.ok(istLokal('daniel-zum-abarbeiten/a.md', ['daniel-zum-abarbeiten/']))
assert.ok(!istLokal('daniel-zum-abarbeiten-neu/a.md', ['daniel-zum-abarbeiten/']))
assert.ok(istLokal('lokal-datei.md', ['lokal-datei.md']))
assert.ok(!istLokal('lokal-datei.mdx', ['lokal-datei.md']))
assert.deepEqual(lokaleAusnahmen(null), ['daniel-zum-abarbeiten/'])
assert.deepEqual(lokaleAusnahmen('#c\nfoo/\n**/x\na*b\n'), ['daniel-zum-abarbeiten/', 'foo/', 'x'])
console.log('  ✓ lokale Ausnahmen: Grenze, feste Liste, führendes **/ entfällt, a*b bleibt ungelesen')

// Links: relativ zur Datei, ohne Schema/Anker/absolut/oberhalb der Wurzel, Platzhalter getrennt.
assert.equal(linkZiel('../../tools/a.mjs', 'docs/wissen/x.md'), 'tools/a.mjs')
assert.equal(linkZiel('karte.md#abschnitt', 'docs/wissen/x.md'), 'docs/wissen/karte.md')
assert.equal(linkZiel('../konzept/', 'docs/wissen/x.md'), 'docs/konzept')
assert.equal(linkZiel('mein%20plan.md', 'docs/wissen/x.md'), 'docs/wissen/mein plan.md')
assert.equal(linkZiel('%E0%A4%A.md', 'x.md'), '%E0%A4%A.md', 'kaputte %-Folge wörtlich')
assert.equal(linkZiel('status.md', 'README.md'), 'status.md')
for (const aus of ['https://x.de/a.md', 'file:///C:/a.md', 'mailto:a@b.de', '#anker', '/abs/a.md', '../a.md']) assert.equal(linkZiel(aus, 'README.md'), null, aus)
assert.equal(linkZiel('../../../a.md', 'docs/wissen/x.md'), null, 'oberhalb der Wurzel')
assert.equal(linkZiel('<name>.md', 'docs/wissen/x.md'), '<name>.md', 'Platzhalter kommt unverändert')
const links = [
  'Da [a](../../tools/a.mjs) und [k](karte.md) und [o](../wissen) und ![b](../../tools/b.test.mjs "Titel").', // 1: alle da
  'Weg [w](../../tools/weg-link.mjs) und [x](https://x.de/w.md) und [y](#y) und [t](../../tools/weg-titel.mjs "T").', // 2: zwei fehlen (einer mit Titel)
  'Code `[c](../../tools/im-code.mjs)` und [`tools/a.mjs`](../../tools/a.mjs).', // 3: Inline-Code zählt nicht, Linktext mit Code ok
  'Alt [z](../../tools/alt-link.mjs) entfernt.', // 4: vermerkt
  'Lokal [l](../../daniel-zum-abarbeiten/l.md) und [p](<name>.md).', // 5: lokal, Platzhalter
  '```',
  '[z](../../tools/zaun-link.mjs)', // 7: im Zaun
  '```',
].join('\n')
const rl = wissenPfade(links, repo, ausnahme, 'docs/wissen/x.md')
assert.equal(z(rl.fehlend), '2:tools/weg-link.mjs 2:tools/weg-titel.mjs', 'Links: nur die echten toten Links fehlen')
assert.equal(z(wissenPfade('Bild ![b](weg.png)', repo, ausnahme, 'docs/wissen/x.md').fehlend), '1:docs/wissen/weg.png', 'Bildlink zählt')
assert.equal(z(rl.ueberholt), '4:tools/alt-link.mjs')
assert.equal(z(rl.lokal), '5:daniel-zum-abarbeiten/l.md')
assert.equal(z(rl.platzhalter), '5:<name>.md')
assert.equal(wissenPfade(links, repo, ausnahme).fehlend.length, 0, 'ohne Datei keine Linkprüfung')
console.log('  ✓ Links: relativ aufgelöst, Schema/Anker/Zaun/Inline-Code ausgenommen, Vermerk, lokal, Platzhalter')

// Umfang: docs/wissen und docs/konzept rekursiv (aufgeteilte Wissensdateien liegen in docs/wissen/<name>/), Wurzel-.md; Archiv und Tieferes nicht.
assert.deepEqual(pruefDateien(new Set(['status.md', 'README.md', 'docs/wissen/a.md', 'docs/wissen/unter/b.md', 'docs/konzept/f/plan.md', 'docs/archiv/alt.md', 'docs/c.md', 'tools/x.md', 'a.txt'])),
  ['README.md', 'docs/konzept/f/plan.md', 'docs/wissen/a.md', 'docs/wissen/unter/b.md', 'status.md'])
console.log('  ✓ Umfang der geprüften Dateien')

// Verdrahtung: der Wächter läuft als Gate in check:logic.
assert.ok(lies(join(dirname(fileURLToPath(import.meta.url)), 'check-logic-liste.txt'), 'utf8').split(/\r?\n/).includes('tools/wissen-pfade.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Verdrahtung in check:logic')

// Ratsche: rot nur über der Grenze, senkbar darunter; festschreiben sinkt, steigt nie.
assert.deepEqual(urteil(3, 3), { rot: false, senkbar: false })
assert.deepEqual(urteil(4, 3), { rot: true, senkbar: false })
assert.deepEqual(urteil(2, 3), { rot: false, senkbar: true })
assert.equal(neueGrenze(2, 3), 2)
assert.equal(neueGrenze(4, 3), 3)
assert.equal(basisFehler(3, 2), 'tools/wissen-pfade-grenze.json: Grenze 3 ist höher als auf der Basis (2), sie darf nur sinken.')
assert.equal(basisFehler(2, 2), null, 'gleiche Grenze wie die Basis: in Ordnung')
assert.equal(basisFehler(1, 2), null, 'gesunkene Grenze: in Ordnung')
assert.equal(basisFehler(5, null), null, 'ohne Basis (kein PR-Ereignis, neue Datei): kein Vergleich')
console.log('  ✓ Ratsche: Urteil und Festschreiben, Vergleich mit der Basis')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT); --bericht Exit 0, Gate gegen tools/wissen-pfade-grenze.json, --streng bei fehlend > 0.
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-pfade.mjs')
let ereignis = ''
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: ereignis } })
const baue = (wurzel, dateien, exclude) => {
  for (const [name, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, name)), { recursive: true })
    writeFileSync(join(wurzel, name), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', wurzel, 'init', '-q'], { timeout: 60000 }).status, 0)
  writeFileSync(join(wurzel, '.git', 'info', 'exclude'), exclude)
  assert.equal(spawnSync('git', ['-C', wurzel, 'add', '-A'], { timeout: 60000 }).status, 0)
}
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-pfade-'))
try {
  const rot = join(wegwerf, 'rot')
  const sauber = join(wegwerf, 'sauber')
  baue(rot, {
    '.gitignore': 'data/ign/\ndata/roh/\n',
    'tools/da.mjs': 'x\n',
    'tools/auch.mjs': 'x\n',
    'docs/wissen/a.md': 'Eins `tools/da.mjs` `tools/auch.mjs`\nZwei `tools/weg.mjs`\nDrei `data/ign/x.json` `data/ign/y.json`\nVier `docs/lokal-x/a.md` `daniel-zum-abarbeiten/l.md`\nFünf `tools/<n>.mjs` `tools/*.mjs`\nSechs `data/ign` `data/roh`\n',
    'docs/wissen/b.md': '`tools/weg2.mjs` und `tools/weg3.mjs`\n',
    'docs/wissen/c.md': 'Alt `tools/alt1.mjs` überholt\nAlt `tools/alt2.mjs` und `tools/alt3.mjs` entfernt\n',
    'docs/konzept/k/plan.md': '[da](../../../tools/da.mjs) [weg](../../../tools/linkweg.mjs) [ext](https://x.de/a.md)\n',
    'README.md': '[fehlt](FEHLT.md) und `tools/rootweg.mjs`\n',
    'docs/archiv/alt.md': '`tools/archivweg.mjs` [a](weg.md)\n',
    'docs/wissen/unter/tief.md': 'ohne Pfad (liegt in einem Unterordner, aufgeteilte Wissensdateien)\n',
  }, '/docs/lokal-x\n')
  baue(sauber, { 'tools/da.mjs': 'x\n', 'docs/wissen/a.md': '`tools/da.mjs` `tools/`\n' }, '')
  const bericht = lauf(rot, '--bericht')
  assert.equal(bericht.status, 0, `--bericht: Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('docs/wissen/a.md: fehlend 1, ausgenommen (ignoriert) 4, ausgenommen (lokal) 2, Platzhalter 2, überholt vermerkt 0'), bericht.stdout)
  assert.ok(zeilen.includes('docs/wissen/b.md: fehlend 2, ausgenommen (ignoriert) 0, ausgenommen (lokal) 0, Platzhalter 0, überholt vermerkt 0'), bericht.stdout)
  assert.ok(zeilen.includes('docs/wissen/c.md: fehlend 0, ausgenommen (ignoriert) 0, ausgenommen (lokal) 0, Platzhalter 0, überholt vermerkt 3'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/a.md:2 tools/weg.mjs') && zeilen.includes('  docs/wissen/b.md:1 tools/weg2.mjs'), 'Datei:Zeile und Pfad')
  assert.ok(zeilen.includes('docs/konzept/k/plan.md: fehlend 1, ausgenommen (ignoriert) 0, ausgenommen (lokal) 0, Platzhalter 0, überholt vermerkt 0'), bericht.stdout)
  assert.ok(zeilen.includes('README.md: fehlend 2, ausgenommen (ignoriert) 0, ausgenommen (lokal) 0, Platzhalter 0, überholt vermerkt 0'), bericht.stdout)
  assert.ok(!bericht.stdout.includes('archiv'), 'Archiv nicht geprüft')
  assert.deepEqual(zeilen.slice(-6, -1), ['Summe: fehlend 6', 'ausgenommen (ignoriert) 4', 'ausgenommen (lokal) 2', 'Platzhalter 2', 'überholt vermerkt 3'])
  assert.equal(lauf(rot, '--streng').status, 1, '--streng bei fehlend > 0: Exit 1')
  const gruen = lauf(sauber, '--streng')
  assert.equal(gruen.status, 0, `--streng ohne fehlende: Exit 0 (${gruen.stderr})`)
  assert.ok(gruen.stdout.includes('Summe: fehlend 0'), gruen.stdout)
  // Gate: ohne Grenzdatei gilt 0; an der Grenze grün; darüber rot; festschreiben senkt, hebt nie.
  const grenzDatei = join(rot, 'tools', 'wissen-pfade-grenze.json')
  const ohne = lauf(rot)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: Grenze 0, rot')
  assert.ok(ohne.stderr.includes('6 fehlend, höchstens 0 erlaubt'), ohne.stderr)
  writeFileSync(grenzDatei, '{ "fehlend": 6 }\n')
  const gleich = lauf(rot)
  assert.equal(gleich.status, 0, `an der Grenze grün (${gleich.stderr})`)
  assert.equal(lauf(rot, '--streng').status, 1, '--streng ignoriert die Grenze')
  assert.ok(gleich.stdout.includes('in Ordnung: 6 fehlend, höchstens 6 erlaubt.\n'), gleich.stdout)
  writeFileSync(grenzDatei, '{ "fehlend": 5 }\n')
  assert.equal(lauf(rot).status, 1, 'über der Grenze rot')
  assert.equal(lauf(rot, '--festschreiben').status, 0)
  assert.equal(JSON.parse(lies(grenzDatei, 'utf8')).fehlend, 5, 'festschreiben hebt nie')
  writeFileSync(grenzDatei, '{ "fehlend": 8 }\n')
  assert.ok(lauf(rot).stdout.includes('Die Grenze kann sinken'), 'unter der Grenze: Hinweis')
  assert.equal(lauf(rot, '--festschreiben').status, 0)
  assert.equal(JSON.parse(lies(grenzDatei, 'utf8')).fehlend, 6, 'festschreiben senkt auf den Stand')
  writeFileSync(grenzDatei, '{ "fehlend": "x" }\n')
  assert.notEqual(lauf(rot).status, 0, 'kaputte Grenze ist kein Grün')
  assert.ok(existsSync(grenzDatei))
  // PR-Ereignis: Basis ist der erste Elternteil des Merge-Commits; eine höhere Grenze als dort ist rot, auch wenn der Stand darunter liegt.
  const pr = join(wegwerf, 'pr')
  const g = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', pr, ...a], { timeout: 60000 }).status, 0, a.join(' '))
  baue(pr, { 'docs/wissen/a.md': '`tools/weg.mjs`\n', 'tools/wissen-pfade-grenze.json': '{ "fehlend": 1 }\n' }, '')
  g('commit', '-q', '-m', 'basis')
  g('checkout', '-q', '-b', 'seite')
  writeFileSync(join(pr, 'tools', 'wissen-pfade-grenze.json'), '{ "fehlend": 5 }\n')
  g('commit', '-q', '-am', 'seite')
  g('checkout', '-q', '-')
  writeFileSync(join(pr, 'README.md'), 'x\n')
  g('add', '-A')
  g('commit', '-q', '-m', 'basis weiter')
  g('merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  ereignis = 'pull_request'
  const hoeher = lauf(pr)
  assert.equal(hoeher.status, 1, `höhere Grenze als auf der Basis: rot (${hoeher.stdout}${hoeher.stderr})`)
  assert.ok(hoeher.stderr.includes('Grenze 5 ist höher als auf der Basis (1)'), hoeher.stderr)
  assert.equal(lauf(pr, '--festschreiben').status, 0, '--festschreiben vergleicht nicht mit der Basis')
  const unlesbar = lauf(sauber)
  assert.equal(unlesbar.status, 1, `ohne Merge-Commit im PR-Ereignis: kein Grün (sonst 0 fehlend, grün) (${unlesbar.stdout})`)
  assert.ok(unlesbar.stderr.includes('Basis nicht lesbar'), unlesbar.stderr)
  // Basis ohne Grenzdatei (der PR legt sie an): kein Vergleich, es gilt nur die Grenzdatei.
  const neu = join(wegwerf, 'neu')
  const gn = (...a) => assert.equal(spawnSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-C', neu, ...a], { timeout: 60000 }).status, 0, a.join(' '))
  baue(neu, { 'docs/wissen/a.md': '`tools/weg.mjs`\n' }, '')
  gn('commit', '-q', '-m', 'basis')
  gn('checkout', '-q', '-b', 'seite')
  mkdirSync(join(neu, 'tools'), { recursive: true })
  writeFileSync(join(neu, 'tools', 'wissen-pfade-grenze.json'), '{ "fehlend": 5 }\n')
  gn('add', '-A')
  gn('commit', '-q', '-m', 'seite')
  gn('checkout', '-q', '-')
  writeFileSync(join(neu, 'README.md'), 'x\n')
  gn('add', '-A')
  gn('commit', '-q', '-m', 'basis weiter')
  gn('merge', '-q', '--no-ff', '-m', 'merge', 'seite')
  const neueDatei = lauf(neu)
  assert.equal(neueDatei.status, 0, `Basis ohne Grenzdatei: grün (${neueDatei.stderr})`)
  ereignis = ''
  const ohneEreignis = lauf(pr)
  assert.equal(ohneEreignis.status, 0, `ohne PR-Ereignis gilt nur die Grenzdatei (${ohneEreignis.stderr})`)
  console.log('  ✓ Prozess: Zählzeilen je Rolle, Datei:Zeile, Umfang, --bericht 0 / --streng 1 / --streng 0, Gate mit Ratsche, Basis im PR-Ereignis')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-pfade.test: grün')
