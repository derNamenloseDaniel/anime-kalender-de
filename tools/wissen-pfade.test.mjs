/** Tests zu `tools/wissen-pfade.mjs`: Aufruf `node tools/wissen-pfade.test.mjs` (reine Logik, ohne git). */
import assert from 'node:assert/strict'
import { istLokal, lokaleAusnahmen, pfadAusStueck, wissenPfade } from './wissen-pfade.mjs'

const repo = new Set(['tools/a.mjs', 'tools/b.test.mjs', 'pipeline/lib/x.ts', 'pipeline/lib/y.ts', 'docs/wissen/karte.md'])
const lokal = lokaleAusnahmen('# Kommentar\n**/.claude/worktrees/\n/docs/lokal-x\n')
const ausnahme = (p) => (istLokal(p, lokal) ? 'lokal' : p.startsWith('data/cache/') ? 'ignoriert' : null)
const text = [
  'Datei `tools/a.mjs` und `tools/b.test.mjs:12` stehen da.', // 1: zwei vorhandene Dateien (zweite mit :Zeile)
  'Ordner `pipeline/lib/` und `pipeline/lib` und `docs/wissen`.', // 2: Ordner mit und ohne Schrägstrich
  'Fehlt: `tools/weg.mjs` und `pipeline/lib/fehlt.ts.`', // 3: zwei fehlende
  'Ignoriert `data/cache/a.json` und `data/cache/b.json`.', // 4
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
assert.equal(z(r.ignoriert), '4:data/cache/a.json 4:data/cache/b.json', 'ignoriert: beide, nicht als fehlend')
assert.equal(z(r.lokal), '5:daniel-zum-abarbeiten/00-x.md 5:docs/lokal-x/y.md 6:daniel-zum-abarbeiten/listen/a.md 6:.claude/worktrees/w/x', 'lokal: feste Liste und Zeilen aus exclude')
assert.equal(z(r.platzhalter), '7:tools/<name>.mjs 7:pipeline/check-*.ts 7:data/…', 'Platzhalter: <…>, * und …')
console.log('  ✓ Fixture: fehlend, ignoriert, lokal, Platzhalter getrennt gezählt')

assert.equal(r.fehlend.length + r.ignoriert.length + r.lokal.length + r.platzhalter.length, 12, 'vorhandene Datei, Ordner, Zaun, Befehle zählen nirgends')
console.log('  ✓ vorhandene Dateien, Ordner, Codezaun und Befehlsreste fallen nicht in die Zähler')

// Ohne Prüfer ist ein ignorierter Pfad fehlend (der Prüfer macht den Unterschied).
assert.equal(wissenPfade('`data/cache/a.json` `daniel-zum-abarbeiten/a.md`', repo).fehlend.length, 2)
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
console.log('wissen-pfade.test: grün')
