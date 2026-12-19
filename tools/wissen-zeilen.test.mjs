/** Tests zu `tools/wissen-zeilen.mjs`: Aufruf `node tools/wissen-zeilen.test.mjs` (reine Logik, dazu ein Prozesslauf im Wegwerf-Repo). */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync as lies, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { basisFehler, bereiche, bezeichnerImSatz, istZitat, loeseMehrdeutig, nachbar, neueGrenze, ohneBezug, pruefDateien, urteil, wissenZeilen, zitateJeBeleg } from './wissen-zeilen.mjs'

// Fixture-Dateien: a.ts hat 10 Zeilen, `alpha` steht in Zeile 3, `beta` in Zeile 8; b.ts hat 2 Zeilen.
const a = ['x', 'x', 'function alpha() {', 'x', 'x', 'x', 'x', 'const beta = 1', 'x', 'x']
const dateien = { 'tools/a.ts': a, 'tools/b.ts': ['x', 'const gamma = 2'], 'tools/c.ts': ['x', 'function alphabet() {', 'const prealpha = 1'] }
const zeilenVon = (p) => dateien[p] ?? null
const z = (l) => l.map((e) => `${e.zeile}:${e.beleg}${e.name ? `(${e.name})` : ''}`).join(' ')

const text = [
  'Gültig `tools/a.ts:3` und `tools/a.ts:10` und `tools/b.ts:1-2`.', // 1: Zeile 10 = letzte Zeile, Bereich bis zum Ende
  'Tot `tools/a.ts:11` und `tools/b.ts:3` und `tools/a.ts:5-12`.', // 2: erste Zeile hinter dem Ende, Bereichsende hinter dem Ende
  'Fehlt `tools/weg.ts:4` und `tools/a.ts:0`.', // 3: Datei fehlt (eigene Klasse); Zeile 0 ist tot
  'Gut `alpha` (`tools/a.ts:3`) und `beta` in `tools/a.ts:8-8` und `tools/a.ts:5` `alpha`.', // 4: Bezeichner ±2: Zeile 3 trägt alpha; 5 liegt innerhalb ±2 von 3
  'Weg `alpha` (`tools/a.ts:6`) und `beta` in `tools/a.ts:1` und `tools/a.ts:10` `gamma`.', // 5: 6 liegt 3 von alpha; 1 liegt 7 von beta; gamma nie in a.ts
  'Zwei `alpha` `tools/a.ts:10` `beta` ohne Urteil, `foo.bar` (`tools/a.ts:10`) und `x` (`tools/a.ts:1`) und `beta`, `tools/a.ts:1`.', // 6: Nachbar beidseits / nicht eindeutig / kein reiner Bezeichner / Komma
  'Liste `tools/a.ts:3,8` und `alpha` (`tools/a.ts:3,10`).', // 7: Liste: beide Teile gültig; zweiter Teil ohne alpha
  '```',
  '`tools/a.ts:99`', // 9: im Zaun
  '```',
  'Kein Repo-Ordner `foo/a.ts:99` und Befehl `node tools/a.ts:99` und `tools/a.ts:12abc`.', // 11
].join('\n')
const r = wissenZeilen(text, zeilenVon)
assert.equal(z(r.tot), '2:tools/a.ts:11 2:tools/b.ts:3 2:tools/a.ts:5-12 3:tools/a.ts:0', 'tot: hinter dem Dateiende, Bereichsende zählt, Zeile 0')
assert.equal(z(r.fehlt), '3:tools/weg.ts:4', 'Datei fehlt: eigene Klasse, nicht tot')
assert.equal(z(r.verrutscht), '5:tools/a.ts:6(alpha) 5:tools/a.ts:1(beta) 5:tools/a.ts:10(gamma) 7:tools/a.ts:3,10(alpha)', 'verrutscht: Bezeichner nicht in Zeile ±2')
console.log('  ✓ Fixture: tot, Datei fehlt und verrutscht getrennt; gültige Belege, Zaun und Nicht-Belege zählen nirgends')

// Grenzen: Zeile 3 vs. alpha in Zeile 3 (±0), 5 (±2) gut, 6 (±3) verrutscht; Bereich 8-8 ±2 sieht Zeile 8.
const eins = (spec, name, dateiname = 'tools/a.ts') => wissenZeilen(`\`${name}\` in \`${dateiname}:${spec}\``, zeilenVon)
assert.equal(eins('5', 'alpha').verrutscht.length, 0, '2 Zeilen entfernt: in Ordnung')
assert.equal(eins('1', 'alpha').verrutscht.length, 0, '2 Zeilen davor: in Ordnung')
assert.equal(eins('6', 'alpha').verrutscht.length, 1, '3 Zeilen dahinter: verrutscht')
assert.equal(eins('10', 'beta').verrutscht.length, 0, '2 Zeilen dahinter bei Zeile 8: in Ordnung')
assert.equal(eins('1-4', 'alpha').verrutscht.length, 0, 'Bereich: Bezeichner im Bereich')
assert.equal(eins('10', 'alphabet').verrutscht.length, 1, 'alphabet steht nicht in a.ts')
assert.equal(eins('2', 'alpha', 'tools/c.ts').verrutscht.length, 1, 'ganzes Wort: alphabet in der Zeile ist nicht alpha')
assert.equal(eins('3', 'alpha', 'tools/c.ts').verrutscht.length, 1, 'ganzes Wort: prealpha ist nicht alpha')
assert.equal(eins('8-5', 'beta').tot.length, 1, 'umgekehrter Bereich ist tot')
assert.equal(eins('2', 'alpha()').verrutscht.length, 0, 'Klammern am Namen entfallen')
assert.deepEqual([eins('2', 'alpha', 'tools/b.ts').tot.length, eins('2', 'alpha', 'tools/b.ts').verrutscht.length], [0, 1], 'Zeile 2 gibt es in b.ts (nicht tot), alpha fehlt dort (verrutscht)')
assert.equal(wissenZeilen('`tools/b.ts:3`', zeilenVon).tot.length, 1, 'b.ts hat nur 2 Zeilen')
console.log('  ✓ Grenzen: ±2 Zeilen, Bereich, ganzes Wort, letzte Zeile')

assert.deepEqual(bereiche('12'), [[12, 12]])
assert.deepEqual(bereiche('12–15'), [[12, 15]])
assert.deepEqual(bereiche('260, 362'), [[260, 260], [362, 362]])
const zl = '`x` in `tools/a.ts:3` `y`'
assert.equal(nachbar(zl, 7, 21), null, 'davor und danach: nicht eindeutig')
assert.equal(nachbar('`x` (`tools/a.ts:3`)', 5, 19), 'x')
assert.equal(nachbar('`tools/a.ts:3` `y()`', 0, 14), 'y')
console.log('  ✓ Bereiche und Nachbar-Bezeichner')

// Klasse zitat. d.ts: Zeile 2 trägt `HTTP 503`, Zeile 4 trägt `Fehler 404`, sonst leer.
const d = ['x', "throw new Error('HTTP 503')", 'x', "const m = 'Fehler 404'", 'x']
const zitiert = (satz) => wissenZeilen(satz, (p) => (p === 'tools/d.ts' ? d : zeilenVon(p)))
const fall = (satz) => { const e = zitiert(satz); return `${e.zitiert.length}/${e.zitat.length}` }
assert.equal(fall('Wirft `HTTP 503` (`tools/d.ts:4`).'), '1/1', 'Treffer: Zitat davor, steht in Zeile 4 nicht')
assert.equal(fall('`tools/d.ts:4` wirft `HTTP 503`.'), '1/1', 'Treffer: Zitat danach')
assert.equal(fall('`tools/d.ts:2` wirft `HTTP 503`.'), '1/0', 'Nicht-Treffer: Zitat steht in der Zeile')
assert.equal(fall('`tools/d.ts:3` wirft `HTTP 503`.'), '1/1', 'Spielraum 0: Zeile 2 genügt nicht für Beleg auf Zeile 3')
assert.equal(fall('`tools/d.ts:1` wirft `HTTP 503`.'), '1/1', 'Spielraum 0: Zeile 2 genügt nicht für Beleg auf Zeile 1')
assert.equal(fall('`tools/d.ts:4` zeigt `HTTP 503` und `foo/d.ts:2`.'), '1/1', 'ein Pfad ohne Repo-Ordner ist kein Beleg auf der anderen Seite')
assert.equal(fall("`tools/d.ts:1-2` zeigt `x,throw new Error('HTTP 503')`."), '1/1', 'ein Zitat reicht nicht über eine Zeilengrenze')
assert.equal(fall('`Ende. Neu` steht in `tools/d.ts:4`. Danach steht `HTTP 503` in `tools/d.ts:2`.'), '2/1', 'Satzende im Zitat trennt nicht; zweiter Satz wird eigenständig beurteilt')
assert.equal(fall('Erst. `tools/d.ts:2` und `tools/d.ts:4` werfen `HTTP 503`.'), '2/1', 'Gruppe in einem späteren Satz')
assert.equal(fall('`tools/d.ts:1-3` wirft `HTTP 503`.'), '1/0', 'Bereich: Zitat irgendwo im Bereich')
assert.equal(fall('`tools/d.ts:3-5` wirft `HTTP 503`.'), '1/1', 'Bereich: Zitat nicht im Bereich')
assert.equal(fall('`tools/d.ts:2,4` kennt `Fehler 404`.'), '1/0', 'Liste: Zitat in einem Teil')
assert.equal(fall('`tools/d.ts:2` kennt `Fehler 404`.'), '1/1', 'Liste: dasselbe Zitat nur an der anderen Stelle')
assert.equal(zitiert('`tools/d.ts:4` wirft `HTTP 503`.').zitat[0].fehlend.join('|'), 'HTTP 503')
assert.equal(fall('`tools/d.ts:2` und `tools/d.ts:4` werfen `HTTP 503`.'), '2/1', 'Gruppe: Zitat gilt für beide Belege, nur Zeile 4 fehlt')
assert.equal(fall('`tools/d.ts:4` und `tools/d.ts:2` werfen `HTTP 503`.'), '2/1', 'Gruppe: Reihenfolge egal')
assert.equal(fall('`tools/d.ts:2` zeigt `Fehler 404` und `tools/d.ts:4`.'), '0/0', 'Zitat zwischen zwei Belegen: kein Urteil')
assert.equal(fall('`tools/d.ts:4`. Danach kommt `HTTP 503`.'), '0/0', 'anderer Satz: kein Zitat des Belegs')
assert.equal(fall('`tools/d.ts:4`; `HTTP 503` anderswo.'), '0/0', 'Semikolon trennt Sätze')
assert.equal(fall('`a` `b` `c` `d` `tools/d.ts:4`. Danach `HTTP 503`.'), '0/0', 'Satzende bleibt an seiner Stelle, wenn kurze Spans davor stehen (Maske gleich lang)')
assert.equal(fall('`tools/d.ts:4` mit `foo.bar` und `HTTP-503` und `tools/a.ts` und `tools/a.ts:99` und `npm run x` und `shared/*.ts` und `:5` und `a.ts --flag`.'), '0/0', 'Bezeichner, Pfade, datei:zeile, Befehle sind keine Zitate')
assert.equal(fall('Beleg `tools/d.ts:9` zitiert `HTTP 503`.'), '0/0', 'toter Beleg zählt nur als tot')
assert.equal(zitiert('Beleg `tools/d.ts:9` zitiert `HTTP 503`.').tot.length, 1)
assert.equal(fall('Beleg `tools/weg.ts:9` zitiert `HTTP 503`.'), '0/0', 'fehlende Datei zählt nur als Datei fehlt')
assert.equal(fall('Kein Repo `foo/d.ts:2` zitiert `HTTP 503`.'), '0/0', 'Pfad ohne Repo-Ordner ist kein Beleg')
assert.equal(fall('```\n`tools/d.ts:4` wirft `HTTP 503`.\n```'), '0/0', 'im Zaun')
assert.equal(fall('`HTTP 503` (`tools/d.ts:4`) und `Fehler 404`.'), '1/1', 'mehrere Zitate beidseits: eins fehlt, ein Eintrag je Beleg')
assert.equal(zitiert('`HTTP 503` (`tools/d.ts:4`) und `Fehler 404`.').zitat[0].fehlend.join('|'), 'HTTP 503', 'nur das fehlende Zitat wird genannt')
assert.equal(fall('`tools/d.ts:4` wirft `Fehler 404` und `HTTP 503`.'), '1/0', 'nur das unmittelbar angrenzende Zitat gehört zum Beleg')
assert.deepEqual(['HTTP 503', 'UID:${ev.id}@x', 'a = b', '[a, b]'].map(istZitat), [true, true, true, true])
assert.deepEqual(['', 'foo', 'foo()', 'a.b[0]', 'tv-programm', 'npm run x', 'tick --x', 'tools/a.ts', 'a.ts -x', 'x:12', ':12', 'a/b c'].map(istZitat), Array(12).fill(false))
assert.deepEqual([...zitateJeBeleg('`tools/d.ts:2` wirft `HTTP 503`.').values()], [['HTTP 503']])
console.log('  ✓ zitat: Treffer, Nicht-Treffer, Bereich, Gruppe, Satzgrenze, Pfad/Befehl/Bezeichner ignoriert')

// Kurzform `name.ext:zeile` (ohne Ordner): wird nur geprüft, wenn der Dateiname im Repo auf genau eine Datei passt (N-483).
const kurzDateien = { ...dateien, 'tools/d.ts': d, 'tools/dup.ts': ['x', 'x', 'x', 'x', 'x'], 'pipeline/dup.ts': ['x', 'x'] }
const kurzVon = (n) => Object.keys(kurzDateien).filter((p) => p.split('/').pop() === n)
const kurz = (satz, mitKurz = true) => wissenZeilen(satz, (p) => kurzDateien[p] ?? null, mitKurz ? kurzVon : undefined)
const zahl = (e) => `${e.kurzform.length}/${e.tot.length + e.verrutscht.length + e.zitat.length}/${e.mehrdeutig.length}/${e.kurzUnbekannt.length}`
assert.equal(zahl(kurz('Gut `a.ts:3` und `a.ts:10` und `b.ts:1-2`.')), '0/0/0/0', 'richtig: Zeile existiert, nichts gemeldet')
assert.equal(z(kurz('Tot `a.ts:11` und `b.ts:3`.').kurzform.map((e) => ({ ...e, name: e.art }))), '1:a.ts:11(tot) 1:b.ts:3(tot)', 'falsch: Zeile hinter dem Ende, beide Glieder')
assert.equal(kurz('Tot `a.ts:11`.').tot.length, 0, 'Kurzform zählt in die eigene Klasse, nicht in tot')
assert.equal(z(kurz('Weg `alpha` (`a.ts:6`) und `beta` in `a.ts:1`.').kurzform.map((e) => ({ ...e, name: e.art }))), '1:a.ts:6(verrutscht) 1:a.ts:1(verrutscht)', 'falsch: Bezeichner nicht in Zeile ±2, beide Glieder')
assert.equal(zahl(kurz('Gut `alpha` (`a.ts:3`) und `beta` in `a.ts:8`.')), '0/0/0/0', 'richtig: Bezeichner in der Zeile')
assert.equal(kurz('`d.ts:4` wirft `HTTP 503`.').kurzform[0]?.art, 'zitat', 'falsch: Zitat steht in Zeile 4 nicht')
assert.equal(kurz('`d.ts:2` wirft `HTTP 503`.').kurzform.length, 0, 'richtig: Zitat steht in Zeile 2')
const mehr = kurz('Mehrdeutig `dup.ts:3` und `dup.ts:99`.')
assert.equal(zahl(mehr), '0/0/2/0', 'mehrdeutig: nicht geraten, auch nicht als tot (dup.ts:99 läge hinter jedem Ende), nur gezählt')
assert.deepEqual(mehr.mehrdeutig.map((e) => `${e.zeile}:${e.beleg}:${e.kandidaten}`), ['1:dup.ts:3:2', '1:dup.ts:99:2'], 'Hinweis nennt Zeile, Beleg und Zahl der Dateien')
assert.equal(zahl(kurz('Unbekannt `weg.ts:4` und `nirgends.json:7`.')), '0/0/0/2', 'ohne Datei im Repo: eigener Hinweis, kein Urteil')
assert.equal(zahl(kurz('Kein Beleg `localhost:8787` und `foo/a.ts:99` und `a.ts` und `a.ts:12abc` und `Node 20.x:5`.\n```\n`a.ts:99`\n```')), '0/0/0/0', 'Port, Pfad mit Ordner, ohne Zeile, im Zaun: kein Kurzform-Beleg')
assert.equal(zahl(kurz('Tot `a.ts:11`.', false)), '0/0/0/0', 'ohne Auflöser (alter Aufruf): Kurzform bleibt unbeachtet')
assert.equal(kurz('Tot `a.ts:11`.', false).fehlt.length, 0, 'ohne Auflöser: auch nicht als Datei fehlt')
assert.equal(kurz('Tot `tools/a.ts:11` und `a.ts:11`.').tot.length, 1, 'voller Pfad zählt weiter in tot, daneben die Kurzform extra')
assert.equal(zahl(kurz('`d.ts:4` wirft `HTTP 503` und `dup.ts:1`.')), '1/0/1/0', 'ein mehrdeutiger Name ist kein Beleg zur Zitat-Zuordnung: das Zitat gehört zu d.ts:4')
assert.equal(zahl(kurz('`tools/d.ts:2` zeigt `Fehler 404` und `d.ts:4`.')), '0/0/0/0', 'Zitat zwischen einem vollen und einem Kurzform-Beleg: kein Urteil')
console.log('  ✓ Kurzform: richtig, falsch (tot, verrutscht, zitat), mehrdeutig, unbekannt, keine Belege')

// Klasse ohnebezug und Auflösung mehrdeutiger Dateinamen (N-592). e.ts: `ladeDaten` in Zeile 3, `maxWert` in Zeile 9 (12 Zeilen);
// tools/idx.ts und pipeline/idx.ts tragen `holeAlles` in Zeile 5 bzw. 8 (je 12 Zeilen, gleicher Dateiname, zwei Ordner).
const fuelle = (stellen) => Array.from({ length: 12 }, (_, i) => stellen[i + 1] ?? 'x')
const EZEILEN = fuelle({ 3: 'function ladeDaten() {', 9: 'const maxWert = 1' })
const IZEILEN = fuelle({ 5: 'export function holeAlles() {' })
const PZEILEN = fuelle({ 8: 'export function holeAlles() {' })
const bezugDateien = { 'tools/e.ts': EZEILEN, 'tools/idx.ts': IZEILEN, 'pipeline/idx.ts': PZEILEN }
const bezugVon = (n) => Object.keys(bezugDateien).filter((p) => p.split('/').pop() === n)
const bezug = (satz, mitKurz = true) => wissenZeilen(satz, (p) => bezugDateien[p] ?? null, mitKurz ? bezugVon : undefined)
const ob = (satz) => { const e = bezug(satz); return `${e.ohnebezug.length}/${e.mehrdeutig.length}/${e.verrutscht.length + e.tot.length + e.kurzform.length}` }
// ohne Mehrdeutigkeit: zwei stimmige, zwei verrutschte Belege, voll und kurz
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:4`.'), '0/0/0', 'stimmig: Name steht eine Zeile davor')
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:7`.'), '1/0/0', 'verrutscht: Name steht 4 Zeilen davor')
assert.equal(ob('Liest `maxWert` bei `e.ts:10`.'), '0/0/0', 'Kurzform stimmig: Name steht eine Zeile davor')
assert.equal(ob('Liest `maxWert` bei `e.ts:12`.'), '1/0/0', 'Kurzform verrutscht: Name steht 3 Zeilen davor')
assert.deepEqual(bezug('Liest `maxWert` bei `e.ts:12`.').ohnebezug, [{ zeile: 1, beleg: 'e.ts:12', namen: ['maxWert'], pfad: 'tools/e.ts', kurz: true }], 'Befund nennt Zeile, Beleg, Namen, Pfad und Kurzform')
assert.equal(bezug('Ruft `ladeDaten` über `tools/e.ts:7`.').ohnebezug[0].kurz, false, 'voller Pfad: kurz false')
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:2`.'), '0/0/0', 'Grenze: eine Zeile dahinter')
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:1`.'), '1/0/0', 'Grenze: zwei Zeilen dahinter ist schon zu weit (±1)')
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:5`.'), '1/0/0', 'Grenze: zwei Zeilen davor ist zu weit')
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:3-9`.'), '0/0/0', 'Bereich: Name im Bereich')
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:3,9`.'), '1/0/0', 'Liste: jeder Teil muss den Namen tragen')
// mit Mehrdeutigkeit: gleicher Dateiname in zwei Ordnern
assert.equal(ob('Ruft `holeAlles` über `tools/idx.ts` auf, siehe `idx.ts:5`.'), '0/0/0', 'Pfad im Satz löst auf, Beleg stimmt')
assert.equal(ob('Ruft `holeAlles` über `tools/idx.ts` auf, siehe `idx.ts:9`.'), '1/0/0', 'Pfad im Satz löst auf, Beleg verrutscht')
assert.equal(bezug('Ruft `holeAlles` über `tools/idx.ts` auf, siehe `idx.ts:9`.').ohnebezug[0].pfad, 'tools/idx.ts', 'aufgelöster Pfad steht im Befund')
assert.equal(ob('In `pipeline/idx.ts` steht `holeAlles` an `idx.ts:8`.'), '0/0/0', 'der andere Kandidat wird gewählt, Beleg stimmt')
assert.equal(ob('In `pipeline/idx.ts` steht `holeAlles` an `idx.ts:5`.'), '1/0/0', 'der andere Kandidat wird gewählt, Beleg verrutscht')
assert.equal(ob('Ruft `holeAlles` an `idx.ts:5`.'), '0/1/0', 'kein Pfad: mehrdeutig, nicht geraten')
assert.equal(ob('In `tools/idx.ts` und `pipeline/idx.ts` steht `holeAlles` an `idx.ts:5`.'), '0/1/0', 'zwei Pfade im Satz: weiter mehrdeutig')
assert.equal(ob('## A\n`pipeline/idx.ts` zuerst.\nBeleg `holeAlles` an `idx.ts:8`.'), '0/0/0', 'Pfad im selben Abschnitt löst auf')
assert.equal(ob('## A\n`pipeline/idx.ts` zuerst.\n## B\nBeleg `holeAlles` an `idx.ts:8`.'), '0/1/0', 'Pfad im früheren Abschnitt zählt nicht')
assert.equal(ob('## A\n`tools/idx.ts` zuerst.\nIn `pipeline/idx.ts` steht `holeAlles` an `idx.ts:8`.'), '0/0/0', 'der Pfad im Satz geht dem im Abschnitt vor')
assert.equal(ob('## A\n```\n`pipeline/idx.ts`\n```\nBeleg `holeAlles` an `idx.ts:8`.'), '0/1/0', 'Pfade im Codezaun lösen nicht auf')
assert.equal(ob('## A\n| `pipeline/idx.ts` | `holeAlles` an `idx.ts:8` |'), '0/0/0', 'Tabellenzeile: Pfad in der Zelle löst auf')
assert.equal(ob('## A\n| `pipeline/idx.ts` | Stelle `idx.ts:8` |'), '0/0/0', 'Pfad in anderer Zelle: der Abschnitt löst auf, kein Bezeichner, kein Urteil')
assert.equal(ob('Erst `tools/idx.ts`. Dann `holeAlles` an `idx.ts:8` und `pipeline/idx.ts`.'), '0/0/0', 'nur Pfade des eigenen Satzes zählen vor dem Abschnitt')
assert.equal(ob('Siehe `tools/idx.ts:5` und `holeAlles` an `idx.ts:5`.'), '0/0/0', 'ein voller Beleg mit :zeile im Satz nennt seinen Pfad')
assert.equal(bezug('Ruft `holeAlles` an `idx.ts:5`.', false).mehrdeutig.length, 0, 'ohne Auflöser bleibt die Kurzform unbeachtet')
// kein Urteil
assert.equal(ob('Siehe `tools/e.ts:7`.'), '0/0/0', 'kein Bezeichner im Satz: kein Urteil')
assert.equal(ob('Ruft `anderesDing` über `tools/e.ts:7`.'), '0/0/0', 'Name steht nirgends in der Datei: kein Zeuge')
assert.equal(ob('Ruft `ladeDaten` und `anderesDing` über `tools/e.ts:4`.'), '0/0/0', 'ein Zeuge reicht')
assert.deepEqual(bezug('Ruft `anderesDing` und `maxWert` über `tools/e.ts:4`.').ohnebezug.map((e) => e.namen), [['maxWert']], 'der Name ohne Datei wird nicht genannt')
assert.equal(ob('Ruft `ladeDaten` (`tools/e.ts:7`).'), '0/0/1', 'eindeutiger Nachbar-Bezeichner: das urteilt verrutscht, kein Doppelfund')
assert.equal(ob('Ruft `ladeDaten` über `tools/e.ts:99`.'), '0/0/1', 'tot bleibt tot')
assert.equal(ob('| `ladeDaten` | `tools/e.ts:7` |'), '0/0/0', 'Name in anderer Tabellenzelle: kein Bezeichner im Satz des Belegs')
assert.deepEqual(bezug('| `ladeDaten` über `tools/e.ts:7` | `maxWert` |').ohnebezug.map((e) => e.namen), [['ladeDaten']], 'Tabellenzelle trennt')
assert.deepEqual(bezug('Ruft `maxWert` auf. Danach ruft `ladeDaten` über `tools/e.ts:7`.').ohnebezug.map((e) => e.namen), [['ladeDaten']], 'Satzende trennt')
assert.deepEqual(bezug('Ruft `maxWert` auf; `ladeDaten` über `tools/e.ts:7`.').ohnebezug.map((e) => e.namen), [['ladeDaten']], 'Semikolon trennt')
assert.equal(ob('```\nRuft `ladeDaten` über `tools/e.ts:7`.\n```'), '0/0/0', 'im Zaun')
assert.deepEqual(bezeichnerImSatz([{ einheit: '0/0', text: 'push' }, { einheit: '0/0', text: 'event' }, { einheit: '0/0', text: 'Kurz' }, { einheit: '0/0', text: 'ladeDaten()' }, { einheit: '0/0', text: 'a.b' }, { einheit: '0/0', text: 'x1' }, { einheit: '0/0', text: 'localStorage' }, { einheit: '0/0', text: 'ALTE_NAME' }, { einheit: '0/0', text: 'ladeDaten' }, { einheit: '1/0', text: 'maxWert' }], { einheit: '0/0' }), ['Kurz', 'ladeDaten', 'ALTE_NAME'], 'spezifisch: Großbuchstabe/Unterstrich/Ziffer, ≥ 4 Zeichen, kein Allerweltsname; ohne Klammern, ohne Doppelte, nur die Einheit des Belegs')
assert.equal(loeseMehrdeutig(['a/x.ts', 'b/x.ts'], ['b/x.ts'], []), 'b/x.ts')
assert.equal(loeseMehrdeutig(['a/x.ts', 'b/x.ts'], [], ['a/x.ts']), 'a/x.ts')
assert.equal(loeseMehrdeutig(['a/x.ts', 'b/x.ts'], ['a/x.ts', 'b/x.ts'], ['a/x.ts']), null, 'zwei Treffer im Satz: kein Urteil, der Abschnitt springt nicht ein')
assert.equal(loeseMehrdeutig(['a/x.ts', 'b/x.ts'], ['x.ts'], []), null, 'Pfad ohne Ordner löst nicht auf')
assert.equal(loeseMehrdeutig(['a/b/x.ts', 'c/x.ts'], ['b/x.ts'], []), 'a/b/x.ts', 'Pfad als Endstück eines Repo-Pfads')
assert.equal(loeseMehrdeutig(['a/ab/x.ts', 'c/x.ts'], ['b/x.ts'], []), null, 'Endstück nur an einer Ordnergrenze')
assert.equal(ohneBezug(EZEILEN, [[7, 7]], []), null)
assert.deepEqual(ohneBezug(EZEILEN, [[7, 7]], ['ladeDaten']), ['ladeDaten'])
console.log('  ✓ ohnebezug und mehrdeutig: stimmig/verrutscht mit und ohne Mehrdeutigkeit, Auflösung über Satz und Abschnitt, kein Urteil ohne Zeugen')

assert.deepEqual(pruefDateien(new Set(['docs/wissen/b.md', 'docs/wissen/a.md', 'docs/wissen/u/c.md', 'docs/konzept/k.md', 'status.md'])), ['docs/wissen/a.md', 'docs/wissen/b.md', 'docs/wissen/u/c.md'])
assert.ok(lies(join(dirname(fileURLToPath(import.meta.url)), 'check-logic-liste.txt'), 'utf8').split(/\r?\n/).includes('tools/wissen-zeilen.mjs'), 'in check-logic-liste.txt')
console.log('  ✓ Umfang und Verdrahtung in check:logic')

// Ratsche: je Klasse einzeln.
assert.deepEqual(urteil({ tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { rot: false, senkbar: false })
assert.deepEqual(urteil({ tot: 2, verrutscht: 6, zitat: 5, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { rot: true, senkbar: false }, 'zitat allein über der Grenze: rot')
assert.deepEqual(urteil({ tot: 2, verrutscht: 6, zitat: 3, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { rot: false, senkbar: true }, 'zitat allein darunter: senkbar')
assert.deepEqual(neueGrenze({ tot: 2, verrutscht: 6, zitat: 9, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, 'zitat steigt nie')
assert.match(basisFehler({ tot: 2, verrutscht: 6, zitat: 5, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), /zitat 5 > Basis 4/)
assert.equal(basisFehler({ tot: 2, verrutscht: 6, zitat: 5, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6 }), null, 'Basis ohne zitat: kein Vergleich')
assert.deepEqual(urteil({ tot: 3, verrutscht: 1, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { rot: true, senkbar: false }, 'eine Klasse darüber ist rot, auch wenn die andere sinkt')
assert.deepEqual(urteil({ tot: 2, verrutscht: 7, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { rot: true, senkbar: false })
assert.deepEqual(urteil({ tot: 1, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { rot: false, senkbar: true })
assert.deepEqual(neueGrenze({ tot: 1, verrutscht: 9, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), { tot: 1, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 })
assert.match(basisFehler({ tot: 3, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), /tot 3 > Basis 2/)
assert.equal(basisFehler({ tot: 2, verrutscht: 5, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, { tot: 2, verrutscht: 6, zitat: 4, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }), null)
assert.equal(basisFehler({ tot: 9, verrutscht: 9, zitat: 9, kurzform: 0, ohnebezug: 0, mehrdeutig: 0 }, null), null)
const alt = { tot: 0, verrutscht: 0, zitat: 0, kurzform: 0, ohnebezug: 22, mehrdeutig: 3 }
assert.deepEqual(urteil({ ...alt, ohnebezug: 23 }, alt), { rot: true, senkbar: false }, 'ohnebezug allein über der Grenze: rot')
assert.deepEqual(urteil({ ...alt, mehrdeutig: 4 }, alt), { rot: true, senkbar: false }, 'mehrdeutig allein über der Grenze: rot')
assert.deepEqual(urteil({ ...alt, ohnebezug: 21 }, alt), { rot: false, senkbar: true }, 'ohnebezug darunter: senkbar')
assert.deepEqual(urteil({ ...alt, mehrdeutig: 2 }, alt), { rot: false, senkbar: true }, 'mehrdeutig darunter: senkbar')
assert.deepEqual(neueGrenze({ ...alt, ohnebezug: 30, mehrdeutig: 1 }, alt), { ...alt, mehrdeutig: 1 }, 'festschreiben senkt je Klasse, hebt nie')
assert.match(basisFehler({ ...alt, ohnebezug: 23 }, alt), /ohnebezug 23 > Basis 22/)
assert.match(basisFehler({ ...alt, mehrdeutig: 4 }, alt), /mehrdeutig 4 > Basis 3/)
assert.equal(basisFehler(alt, { tot: 0, verrutscht: 0, zitat: 0, kurzform: 20 }), null, 'Basis ohne die neuen Klassen: kein Vergleich')
console.log('  ✓ Ratsche: Urteil je Klasse, Festschreiben, Vergleich mit der Basis')

// Prozess: echtes git im Wegwerf-Repo (AK_ROOT).
const werkzeug = join(dirname(fileURLToPath(import.meta.url)), 'wissen-zeilen.mjs')
const lauf = (wurzel, ...args) => spawnSync('node', [werkzeug, ...args], { encoding: 'utf8', timeout: 60000, env: { ...process.env, AK_ROOT: wurzel, GITHUB_EVENT_NAME: '' } })
const wegwerf = mkdtempSync(join(tmpdir(), 'wissen-zeilen-'))
try {
  const dat = {
    'tools/a.ts': a.join('\n') + '\n',
    'tools/dup.ts': 'x\n',
    'pipeline/dup.ts': 'x\n',
    'tools/e.ts': EZEILEN.join('\n') + '\n',
    'tools/idx.ts': IZEILEN.join('\n') + '\n',
    'pipeline/idx.ts': PZEILEN.join('\n') + '\n',
    'docs/wissen/x.md': 'Tot `tools/a.ts:11`, tot `tools/a.ts:12`.\nWeg `alpha` (`tools/a.ts:9`), gut `beta` (`tools/a.ts:8`).\nFehlt `tools/weg.ts:1`.\nWirft `HTTP 503` (`tools/a.ts:2`) und `Fehler 404`.\nKurz `a.ts:12` tot, `a.ts:3` gut, `dup.ts:1` mehrdeutig, `weg.json:3` ohne Datei.\nBezug `ladeDaten` über `tools/e.ts:7` und `maxWert` bei `e.ts:12`, mehrdeutig `holeAlles` an `idx.ts:5`.\n',
  }
  for (const [n, inhalt] of Object.entries(dat)) {
    mkdirSync(dirname(join(wegwerf, n)), { recursive: true })
    writeFileSync(join(wegwerf, n), inhalt)
  }
  assert.equal(spawnSync('git', ['-C', wegwerf, 'init', '-q'], { timeout: 60000 }).status, 0)
  assert.equal(spawnSync('git', ['-C', wegwerf, 'add', '-A'], { timeout: 60000 }).status, 0)
  const bericht = lauf(wegwerf, '--bericht')
  assert.equal(bericht.status, 0, `--bericht Exit 0 (${bericht.stderr})`)
  const zeilen = bericht.stdout.split('\n')
  assert.ok(zeilen.includes('  docs/wissen/x.md:1 tot tools/a.ts:11') && zeilen.includes('  docs/wissen/x.md:1 tot tools/a.ts:12'), bericht.stdout)
  assert.ok(zeilen.includes('  docs/wissen/x.md:2 verrutscht tools/a.ts:9 (alpha)'), bericht.stdout)
  assert.ok(zeilen.includes('Summe: tot 2, verrutscht 1, zitat 1 (von 1 Belegen mit Zitat), kurzform 1 (Kurzform name.ext:zeile bei eindeutigem oder über einen Pfad im Satz aufgelöstem Dateinamen; 1 Belege ohne Datei nicht geprüft), ohnebezug 2 (Beleg ohne Zitat, Zielzeile ±1 trägt keinen Bezeichner des Satzes), mehrdeutig 2 (Dateiname ohne Pfad im Satz oder Abschnitt), Datei fehlt 1 (nicht gezählt, das meldet wissen-pfade)'), bericht.stdout)
  assert.ok(zeilen.includes('docs/wissen/x.md: tot 2, verrutscht 1, zitat 1, kurzform 1, ohnebezug 2, mehrdeutig 2'), `Dateizeile mit allen Klassen: ${bericht.stdout}`)
  const grenzDatei = join(wegwerf, 'tools', 'wissen-zeilen-grenze.json')
  const ohne = lauf(wegwerf)
  assert.equal(ohne.status, 1, 'ohne Grenzdatei: 0/0, rot')
  assert.ok(ohne.stderr.includes('tot 2 (erlaubt 0), verrutscht 1 (erlaubt 0), zitat 1 (erlaubt 0), kurzform 1 (erlaubt 0), ohnebezug 2 (erlaubt 0), mehrdeutig 2 (erlaubt 0)'), ohne.stderr)
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1, "zitat": 1, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n')
  assert.equal(lauf(wegwerf).status, 0, 'an der Grenze grün')
  writeFileSync(grenzDatei, '{ "tot": 1, "verrutscht": 9, "zitat": 9, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'tot über der Grenze: rot, auch bei viel Luft bei verrutscht')
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 0, "zitat": 9, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n')
  assert.equal(lauf(wegwerf).status, 1, 'verrutscht über der Grenze: rot')
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1, "zitat": 0, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n')
  const nurZitat = lauf(wegwerf)
  assert.equal(nurZitat.status, 1, 'zitat über der Grenze: rot, auch wenn tot und verrutscht genau stehen')
  assert.ok(nurZitat.stderr.includes('zitat 1 (erlaubt 0)'), `Grenze 0 ist erlaubt und wird verglichen: ${nurZitat.stderr}`)
  assert.ok(nurZitat.stdout.includes('  docs/wissen/x.md:4 zitat tools/a.ts:2 (HTTP 503 | Fehler 404)'), nurZitat.stdout)
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1, "zitat": 1, "kurzform": 0, "ohnebezug": 2, "mehrdeutig": 2 }\n')
  const nurKurz = lauf(wegwerf)
  assert.equal(nurKurz.status, 1, 'kurzform über der Grenze: rot, auch wenn tot, verrutscht und zitat genau stehen')
  assert.ok(nurKurz.stderr.includes('kurzform 1 (erlaubt 0)'), nurKurz.stderr)
  assert.ok(nurKurz.stdout.includes('  docs/wissen/x.md:5 kurzform tot a.ts:12 (tools/a.ts)'), nurKurz.stdout)
  assert.ok(nurKurz.stdout.includes('  docs/wissen/x.md:5 mehrdeutig dup.ts:1 (2 Dateien, kein Pfad im Satz oder Abschnitt)'), nurKurz.stdout)
  assert.ok(nurKurz.stdout.includes('  docs/wissen/x.md:6 mehrdeutig idx.ts:5 (2 Dateien, kein Pfad im Satz oder Abschnitt)'), nurKurz.stdout)
  assert.ok(nurKurz.stdout.includes('  docs/wissen/x.md:6 ohnebezug tools/e.ts:7 (tools/e.ts; Satz nennt ladeDaten, maxWert)'), nurKurz.stdout)
  assert.ok(nurKurz.stdout.includes('  docs/wissen/x.md:6 ohnebezug e.ts:12 (tools/e.ts; Satz nennt ladeDaten, maxWert)'), nurKurz.stdout)
  assert.ok(nurKurz.stdout.includes('  Hinweis docs/wissen/x.md:5 ohne Datei im Repo weg.json:3 (nicht geprüft)'), nurKurz.stdout)
  writeFileSync(grenzDatei, '{ "tot": 5, "verrutscht": 4, "zitat": 4, "kurzform": 1, "ohnebezug": 5, "mehrdeutig": 4 }\n')
  const darunter = lauf(wegwerf)
  assert.ok(darunter.stdout.includes('Zeilenbelege in Ordnung: tot 2/5, verrutscht 1/4, zitat 1/4, kurzform 1/1, ohnebezug 2/5, mehrdeutig 2/4. Die Grenze kann sinken'), `darunter: Hinweis ${darunter.stdout}`)
  const senken = lauf(wegwerf, '--festschreiben')
  assert.equal(senken.status, 0)
  assert.ok(senken.stdout.includes('Grenze tot 5 → 2, verrutscht 4 → 1, zitat 4 → 1, kurzform 1 → 1, ohnebezug 5 → 2, mehrdeutig 4 → 2.'), senken.stdout)
  assert.equal(lies(grenzDatei, 'utf8'), '{\n  "_hinweis": "Nur durch --festschreiben gesenkt, nie von Hand erhöht. Grundstand 09.12.2026; kurzform (Belege name.ext:zeile ohne Ordner) Grundstand 17.12.2026; ohnebezug (Beleg ohne Zitat, Bezeichner des Satzes fehlt in Zeile ±1) und mehrdeutig (Dateiname ohne Pfad im Satz oder Abschnitt) Grundstand 18.12.2026.",\n  "tot": 2,\n  "verrutscht": 1,\n  "zitat": 1,\n  "kurzform": 1,\n  "ohnebezug": 2,\n  "mehrdeutig": 2\n}\n', 'festschreiben senkt auf den Stand, auch zitat; feste Form')
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1, "zitat": 1, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  assert.equal(lies(grenzDatei, 'utf8'), '{ "tot": 2, "verrutscht": 1, "zitat": 1, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n', 'gleicher Stand: Datei bleibt unberührt')
  for (const kaputt of ['{ "tot": 2, "verrutscht": 1 }', '{ "tot": 2, "verrutscht": 1, "zitat": -1 }', '{ "tot": 2, "verrutscht": 1, "zitat": 1.5 }']) {
    writeFileSync(grenzDatei, `${kaputt}\n`)
    const k = lauf(wegwerf)
    assert.ok(k.status !== 0 && k.stderr.includes('„zitat“ ist keine ganze Zahl ≥ 0'), `Grenzdatei ${kaputt} ist rot: ${k.stderr}`)
  }
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1, "zitat": 1 }\n')
  const ohneKurz = lauf(wegwerf)
  assert.ok(ohneKurz.status !== 0 && ohneKurz.stderr.includes('„kurzform“ ist keine ganze Zahl ≥ 0'), `Grenzdatei ohne kurzform ist rot: ${ohneKurz.stderr}`)
  for (const fehlt of ['ohnebezug', 'mehrdeutig']) {
    writeFileSync(grenzDatei, `{ "tot": 2, "verrutscht": 1, "zitat": 1, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n`.replace(`, "${fehlt}": 2`, ''))
    const f = lauf(wegwerf)
    assert.ok(f.status !== 0 && f.stderr.includes(`„${fehlt}“ ist keine ganze Zahl ≥ 0`), `Grenzdatei ohne ${fehlt} ist rot: ${f.stderr}`)
  }
  writeFileSync(grenzDatei, '{ "tot": 2, "verrutscht": 1, "zitat": 1, "kurzform": 1, "ohnebezug": 2, "mehrdeutig": 2 }\n')
  writeFileSync(join(wegwerf, 'docs/wissen/x.md'), lies(join(wegwerf, 'docs/wissen/x.md'), 'utf8') + '`tools/a.ts:13`\n')
  assert.equal(lauf(wegwerf, '--festschreiben').status, 0)
  assert.deepEqual(JSON.parse(lies(grenzDatei, 'utf8')).tot, 2, 'festschreiben hebt nie')
  console.log('  ✓ Prozess: Bericht, Gate gegen die Grenzdatei je Klasse, Festschreiben')
} finally {
  rmSync(wegwerf, { recursive: true, force: true })
}
console.log('wissen-zeilen: alle Tests grün')
