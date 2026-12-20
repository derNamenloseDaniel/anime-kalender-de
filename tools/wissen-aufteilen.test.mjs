// Test: node tools/wissen-aufteilen.test.mjs
// Fixture-Repo mit einer Wissensdatei (Kopf mit erzeugtem Block, kleine und große Abschnitte, Codezaun mit „## “, überlange Zeile,
// relativer Link) und Verweisen aus anderen Dateien (Zeilenbeleg, Bereich, Abschnittstitel, ohne Abschnitt, Anker).
// Geprüft: jeder Teil ≤ Grenze; Inhalt vollständig (Teile = Quelle ohne erzeugten Block, bis auf Leerraum); Zeilenbelege zeigen danach
// auf dieselbe Textzeile wie vorher (der Kern: die Zeilenumrechnung); Abschnittsverweise landen in der Teildatei mit der Überschrift;
// Trockenlauf schreibt nichts; --schreiben ersetzt die Datei durch den Einstieg (≤ 5 KB) und ist ein zweites Mal gesperrt.
// Mutationsprobe: tools/mutationen/wissen-aufteilen.json (Zeilenumrechnung um eins falsch → dieser Test wird rot).
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GRENZE, inhaltsVerlust, lesehinweisNeu, norm, plane, praefixMuster, relativeLinks, slug, teileLangeZeile, zeilenEntfernen, zerlege, ziel as zielVon } from './wissen-aufteilen.mjs'

const hier = path.dirname(fileURLToPath(import.meta.url))
const werkzeug = path.join(hier, 'wissen-aufteilen.mjs')
const kleinGrenze = 700

// ---- Fixture bauen
const zeilenVon = (n, wort) => Array.from({ length: n }, (_, i) => `${wort} Zeile ${i + 1} mit etwas Fülltext, damit Bytes zusammenkommen.`)
const lang = `${Array.from({ length: 90 }, (_, i) => `Satz ${i + 1} der überlangen Zeile mit Text.`).join(' ')}`
const quelle = [
  '# Probe: Betrieb und Läufe',
  '',
  'Zweck der Probe. **Wann lesen:** nur im Test.',
  '',
  'Rest des Kopfs, kommt in die Einleitung.',
  '',
  '<!-- inhalt-anfang (erzeugt) -->',
  '- 12 Klein A (01.01.2026)',
  '- 14 Groß mit Unterteilen',
  '<!-- inhalt-ende -->',
  '',
  '### Vorspann A',
  ...zeilenVon(10, 'Vor'),
  '',
  '### Vorspann B',
  ...zeilenVon(10, 'Spann'),
  '',
  '## Klein A (01.01.2026)',
  'Text A1',
  'Text A2 mit `datei.mjs` Beleg',
  '',
  '## Groß mit Unterteilen',
  'Anfang des großen Abschnitts.',
  '',
  '### Unter 1',
  ...zeilenVon(12, 'Eins'),
  '',
  '### Unter 2',
  ...zeilenVon(12, 'Zwei'),
  '',
  '## Zaun und Link',
  '```',
  '## kein Abschnitt, steht im Codezaun',
  '```',
  'Siehe [Konzept](../konzept/y.md) und [Karte](karte.md).',
  '',
  '## Lange Zeile',
  lang,
  'Schlusszeile Lang',
  '',
  '## Klein C',
  'Text C1',
  '',
].join('\n')

const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'wissen-aufteilen-'))
const schreibe = (rel, text) => { fs.mkdirSync(path.dirname(path.join(wurzel, rel)), { recursive: true }); fs.writeFileSync(path.join(wurzel, rel), text) }
const alt = quelle.split('\n')
const zeileVon = (text) => alt.findIndex((z) => z === text) + 1
const zA2 = zeileVon('Text A2 mit `datei.mjs` Beleg')
const zUnter2 = zeileVon('Zwei Zeile 7 mit etwas Fülltext, damit Bytes zusammenkommen.')
const zUnter1 = zeileVon('Eins Zeile 3 mit etwas Fülltext, damit Bytes zusammenkommen.')
const zSchluss = zeileVon('Schlusszeile Lang')
assert.ok(zA2 > 0 && zUnter2 > 0 && zUnter1 > 0 && zSchluss > 0, 'Fixture: Zeilen gefunden')

schreibe('docs/wissen/probe.md', quelle)
schreibe('docs/wissen/karte.md', '# Karte\n')
schreibe('docs/konzept/y.md', '# Y\n')
schreibe('docs/andere.md', [
  `Beleg: \`docs/wissen/probe.md:${zA2}\` (Text A2).`,
  `Bereich in einem Teil: docs/wissen/probe.md:${zUnter1}-${zUnter1 + 2}.`,
  `Zweiter Beleg: \`probe.md:${zUnter2}\`.`,
  `Nach der langen Zeile: docs/wissen/probe.md:${zSchluss}.`,
  'Abschnitt: docs/wissen/probe.md, „Klein C“ steht dort.',
  'Gerade zu: `docs/wissen/probe.md`, „Klein A (01.01.2026)" steht dort.',
  'Ohne Abschnitt: docs/wissen/probe.md allgemein.',
  'Anker: [x](probe.md#klein-c) bleibt.',
  'Fremd: notprobe.md:3, anderer/probe.md:4 und docs/konzept/probe.md:5 bleiben.',
  '',
].join('\n'))
schreibe('ZIELE.md', `Siehe docs/wissen/probe.md, „Klein C“ und weiter, Beleg docs/wissen/probe.md:${zA2}.\n${'x'.repeat(5100)}\n`) // Bestand über 5 KB: darf durch längere Pfade nicht wachsen
schreibe('worker/kommentar.ts', `// siehe docs/wissen/probe.md, Abschnitt „Klein A (01.01.2026)“\n// und docs/wissen/probe.md:${zA2}\n`)
const git = (...a) => spawnSync('git', ['-C', wurzel, ...a], { encoding: 'utf8', timeout: 60000 })
git('init', '-q')
git('add', '-A')
assert.equal(git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'fixture').status, 0, 'Fixture-Commit')

// ---- Reine Funktionen
assert.equal(slug('Eine `Überschrift` (16.12.2026): groß & klein'), 'eine-ueberschrift-16-12-2026-gross-klein')
assert.ok(slug('x'.repeat(100)).length <= 60)
assert.equal(norm('„Klein `C`“.'), 'klein c')
assert.equal(lesehinweisNeu('A. Nicht ganz lesen: Inhalt unten (Zeile, Abschnitt), dann `sed -n <von>,<bis>p`; Suche mit `grep -n`. B.', 'x'), 'A. Nicht ganz lesen: erst den Einstieg [x.md](../x.md), dann das Verzeichnis, dann nur den Teil; Suche mit `grep -rn "<Stichwort>" docs/wissen/x/`. B.')
assert.equal(lesehinweisNeu('ohne Hinweis', 'x'), 'ohne Hinweis')
assert.equal(zeilenEntfernen('a `docs/wissen/x.md:12` b x.md:3-4, 7 c notx.md:5 d x.mdx:1 e anderer/x.md:5 f docs/konzept/x.md:6 g ../wissen/x.md:7', 'x'), 'a `docs/wissen/x.md` b x.md c notx.md:5 d x.mdx:1 e anderer/x.md:5 f docs/konzept/x.md:6 g ../wissen/x.md')
assert.equal(relativeLinks('[a](../konzept/y.md) [b](karte.md#x) [c](https://x.de/a) [d](#anker)', 'docs/wissen', 'docs/wissen/probe'), '[a](../../konzept/y.md) [b](../karte.md#x) [c](https://x.de/a) [d](#anker)')
const gespalten = teileLangeZeile(lang)
assert.ok(gespalten.length > 1 && gespalten.every((z) => Buffer.byteLength(z) <= 2500), 'lange Zeile geteilt')
assert.equal(gespalten.join(' '), lang, 'lange Zeile ohne Verlust')

// ---- Plan
const p = plane(wurzel, 'probe', { grenze: kleinGrenze })
const teilPfade = [...p.dateien.keys()].filter((k) => k.startsWith('docs/wissen/probe/'))
for (const k of teilPfade) assert.ok(Buffer.byteLength(p.dateien.get(k)) <= (k.includes('verzeichnis-') ? 4800 : kleinGrenze), `${k} ≤ Grenze`)
assert.ok(p.einstieg <= 5120, 'Einstieg ≤ 5 KB')
assert.equal(p.warnungen.length, 0, p.warnungen.join(';'))
assert.ok(p.zerlegt.teile.filter((t) => t.titel === 'Groß mit Unterteilen').length >= 2, 'großer Abschnitt in mehrere Teile geteilt')
assert.ok(p.zerlegt.teile.filter((t) => t.art === 'einleitung').length >= 3, 'Dateikopf in Läufen (vor und nach dem Block) und ### vor dem ersten ## in mehrere Teile geteilt')
assert.ok(p.zerlegt.teile.some((t) => t.titel === 'Einleitung (Fortsetzung)'), 'Rest nach dem erzeugten Block ist ein eigener Lauf')
assert.ok(!p.zerlegt.teile.some((t) => t.titel.startsWith('kein Abschnitt')), 'Überschrift im Codezaun ist kein Abschnitt')
assert.ok(p.dateien.get('docs/wissen/probe.md').includes('Zweck der Probe. **Wann lesen:** nur im Test.'), 'Einstieg trägt den Zweck')

// Vollständigkeit: alles außer Titel, erstem Absatz und erzeugtem Block steht in den Teilen (Leerraum egal)
const ohneLeer = (t) => t.replace(/\s+/g, ' ').trim()
const teileText = p.zerlegt.teile.map((t) => p.dateien.get(`docs/wissen/probe/${t.datei}.md`).split('\n').filter((z) => !z.startsWith('<!-- Fortsetzung von')).join('\n')).join('\n')
const erwartet = alt.filter((z, i) => i >= 4 && !(i >= 6 && i <= 9)).join('\n').replace(/\.\.\/konzept\/y\.md/g, '../../konzept/y.md').replace(/\(karte\.md\)/g, '(../karte.md)')
assert.equal(ohneLeer(teileText), ohneLeer(erwartet), 'Teile = Quelle ohne Titel, ersten Absatz und erzeugten Block')

// Zeilenbelege: Zielzeile = alte Zeile
const hole = (pfad, zeile) => p.dateien.get(pfad).split('\n')[zeile - 1]
const andere = p.dateien.get('docs/andere.md').split('\n')
const ziel = (zeile) => { const m = andere[zeile].match(/docs\/wissen\/probe\/([\w-]+\.md):(\d+)/) ?? andere[zeile].match(/probe\/([\w-]+\.md):(\d+)/); return m && hole(`docs/wissen/probe/${m[1]}`, Number(m[2])) }
assert.equal(ziel(0), alt[zA2 - 1], 'Beleg auf Text A2')
assert.equal(ziel(2), alt[zUnter2 - 1], 'Beleg in Unter 2 (Teil nach Teilung)')
assert.equal(ziel(3), alt[zSchluss - 1], 'Beleg hinter der geteilten langen Zeile')
const bereich = andere[1].match(/probe\/([\w-]+\.md):(\d+)-(\d+)/)
assert.ok(bereich, `Bereich umgeschrieben: ${andere[1]}`)
assert.equal(hole(`docs/wissen/probe/${bereich[1]}`, Number(bereich[2])), alt[zUnter1 - 1], 'Bereichsanfang')
assert.equal(hole(`docs/wissen/probe/${bereich[1]}`, Number(bereich[3])), alt[zUnter1 + 1], 'Bereichsende')
// Abschnittsverweise
const geradeZu = andere[5].match(/probe\/([\w-]+\.md)/)
assert.ok(geradeZu && p.dateien.get(`docs/wissen/probe/${geradeZu[1]}`).startsWith('## Klein A'), `Abschnittsverweis mit geraden Schlussanführungszeichen: ${andere[5]}`)
const kleinC = andere[4].match(/probe\/([\w-]+\.md)/)
assert.ok(kleinC && p.dateien.get(`docs/wissen/probe/${kleinC[1]}`).startsWith('## Klein C'), `Abschnittsverweis auf Klein C: ${andere[4]}`)
assert.equal(andere[6], 'Ohne Abschnitt: docs/wissen/probe.md allgemein.', 'ohne Abschnitt bleibt auf dem Einstieg')
assert.equal(andere[7], 'Anker: [x](probe.md#klein-c) bleibt.', 'Anker bleibt')
assert.equal(andere[8], 'Fremd: notprobe.md:3, anderer/probe.md:4 und docs/konzept/probe.md:5 bleiben.', 'Fremdes bleibt')
assert.ok(p.uebersprungen.some((u) => u.datei === 'ZIELE.md'), 'wachsende Bestandsdatei wird gemeldet')
assert.ok(p.dateien.get('ZIELE.md').includes('Beleg docs/wissen/probe.md.') && !p.dateien.get('ZIELE.md').includes('probe/'), 'Bestandsdatei: nur die Zeilenangabe entfällt, kein längerer Pfad')
assert.ok(p.offen.some((o) => o.grund === 'ohne Abschnitt') && p.offen.some((o) => o.grund === 'Anker'), 'offene Fälle gemeldet')
const kommentar = p.dateien.get('worker/kommentar.ts').split('\n')
assert.match(kommentar[0], /probe\/klein-a-01-01-2026\.md/, 'Titel mit Datum im Folgezeilen-/Zitat-Verweis')
assert.equal(hole(`docs/wissen/probe/${kommentar[1].match(/probe\/([\w-]+\.md)/)[1]}`, Number(kommentar[1].match(/:(\d+)/)[1])), alt[zA2 - 1], 'Beleg im Kommentar')

// ---- Dateien außerhalb von docs/wissen/ (token-grosse-dateien-2012)
assert.deepEqual([zielVon('probe', wurzel).pfad, zielVon('docs/wissen/probe.md', wurzel).ordner, zielVon('probe.md', wurzel).legacy], ['docs/wissen/probe.md', 'docs/wissen/probe', true], 'ziel: alte Form')
schreibe('ablage.md', '# Ablage\n')
assert.deepEqual([zielVon('ablage.md', wurzel).ordner, zielVon('ablage.md', wurzel).legacy], ['ablage', false], 'ziel: .md in der Wurzel')
const sk = zielVon('.claude/skills/x/SKILL.md', wurzel)
assert.deepEqual([sk.ordner, sk.teilPraefix, sk.pflichtDir], ['.claude/skills/x', '', true], 'ziel: SKILL.md liegt neben seinen Teilen')
assert.match('`.claude/skills/x/SKILL.md` und skills/x/SKILL.md', new RegExp(`(${praefixMuster('.claude/skills/x', true)})SKILL\\.md`), 'Pfadmuster: Endstück des Ordners')
assert.doesNotMatch('nur SKILL.md', new RegExp(`(?<![\\w/-])(${praefixMuster('.claude/skills/x', true)})SKILL\\.md`), 'bloßes SKILL.md meint viele Dateien')
// Inhaltsprüfung: verlorener und verdoppelter Absatz werden gefunden, Umbrüche und Pfade nicht
assert.deepEqual(inhaltsVerlust('A b\nc\n\nSiehe x/y.md:3.\n\nD', ['A b c\n\nSiehe z.md.', 'D']), [])
assert.equal(inhaltsVerlust('A\n\nB', ['A']).length, 1, 'verlorener Absatz')
assert.equal(inhaltsVerlust('A\n\nB', ['A', 'B', 'B']).length, 1, 'verdoppelter Absatz')
// --fett und --packen: Datei ohne Überschriften, Frontmatter bleibt im Einstieg, Teile neben SKILL.md
const fettZeilen = Array.from({ length: 12 }, (_, i) => `**Regel ${i + 1}:** ${'Text der Regel mit Fülltext. '.repeat(12)}`).flatMap((z) => [z, ''])
schreibe('.claude/skills/x/SKILL.md', ['---', 'name: x', 'description: "Probe"', '---', '', '# Skill X', '', '**Erste Regel:** Der Anfang.', '', ...fettZeilen, 'Siehe `.claude/skills/x/SKILL.md` „Regel 3“ und SKILL.md bleibt.', ''].join('\n'))
schreibe('docs/skillbezug.md', 'Lies `.claude/skills/x/SKILL.md`, „Regel 3“ dort. Bloß SKILL.md bleibt.\n')
git('add', '-A')
git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'fixture 2')
const q = plane(wurzel, '.claude/skills/x/SKILL.md', { fett: true, packen: true, grenze: 1500 })
assert.equal(q.warnungen.length, 0, q.warnungen.join(';'))
const einstiegX = q.dateien.get('.claude/skills/x/SKILL.md')
assert.ok(einstiegX.startsWith('---\nname: x\ndescription: "Probe"\n---\n'), 'Frontmatter bleibt oben')
assert.ok(q.zerlegt.teile.length >= 3 && q.zerlegt.teile.length < 14, `Teile gepackt: ${q.zerlegt.teile.length}`)
assert.ok(q.zerlegt.teile.some((t) => (t.anzeige ?? '').includes(' … ')), 'gepackter Teil zeigt Von … Bis im Verzeichnis')
assert.ok([...q.dateien.keys()].every((k) => k === 'docs/skillbezug.md' || k.startsWith('.claude/skills/x/')), 'Teile liegen im Skill-Ordner')
const bezug = q.dateien.get('docs/skillbezug.md')
const bezugsteil = bezug.match(/`\.claude\/skills\/x\/([\w-]+\.md)`/)
assert.ok(bezugsteil && q.dateien.get(`.claude/skills/x/${bezugsteil[1]}`).includes('**Regel 3:**'), 'Verweis mit Titel auf den Teil (gepackt), ohne Ordner dazwischen')
assert.ok(bezug.includes('Bloß SKILL.md bleibt'), 'bloßes SKILL.md bleibt')
assert.equal(q.verlust.length, 0)

// ---- Kommandozeile: Trockenlauf schreibt nichts, --schreiben schreibt, zweiter Lauf gesperrt
const lauf = (...a) => spawnSync('node', [werkzeug, ...a], { cwd: wurzel, encoding: 'utf8', timeout: 120000 })
const trocken = lauf('probe')
assert.equal(trocken.status, 0, trocken.stdout + trocken.stderr)
assert.match(trocken.stdout, /Trockenlauf/)
assert.equal(fs.readFileSync(path.join(wurzel, 'docs/wissen/probe.md'), 'utf8'), quelle, 'Trockenlauf lässt die Quelle stehen')
assert.ok(!fs.existsSync(path.join(wurzel, 'docs/wissen/probe')), 'Trockenlauf legt keinen Ordner an')
// Grenze 5000 gilt in der Kommandozeile: die kleine Fixture bleibt je Abschnitt ganz
const scharf = lauf('probe', '--schreiben')
assert.equal(scharf.status, 0, scharf.stdout + scharf.stderr)
assert.ok(fs.existsSync(path.join(wurzel, 'docs/wissen/probe/verzeichnis-1.md')))
assert.ok(Buffer.byteLength(fs.readFileSync(path.join(wurzel, 'docs/wissen/probe.md'), 'utf8')) <= 5120)
const zweiter = lauf('probe', '--schreiben')
assert.notEqual(zweiter.status, 0, 'zweiter Lauf wird abgelehnt')
assert.equal(GRENZE <= 5120, true, 'Grenze unter 5120')
fs.rmSync(wurzel, { recursive: true, force: true })
console.log('wissen-aufteilen: ok')
