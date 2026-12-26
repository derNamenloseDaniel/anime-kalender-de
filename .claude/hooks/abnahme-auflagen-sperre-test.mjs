// Test für abnahme-auflagen-sperre.js: node .claude/hooks/abnahme-auflagen-sperre-test.mjs
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const { entscheide, auflagen, ersteAendern, aufrufe, pruefe } = createRequire(import.meta.url)('./abnahme-auflagen-sperre.js')

const urteil1 = {
  body: '**Prüfer-Review** für Kopf abc\n\nUrteil: **aendern**\n\n## Befunde\n1. Erster\n2. Zweiter\n   Fortsetzung\n3. Dritter\n\n## Gegenproben\n1. keine Auflage\n',
  created_at: '2026-12-06T10:00:00Z',
}
const urteil2 = { body: '**Prüfer-Review** für Kopf def\n\nUrteil: **aendern**\n\n## Befunde\n1. a\n2. b\n3. c\n4. d\n', created_at: '2026-12-06T12:00:00Z' }
const frei = { body: '**Prüfer-Review** für Kopf ghi\n\nUrteil: **ok**\n', created_at: '2026-12-06T13:00:00Z' }
const abnahme = (a) => `## Nachtrag (Abnahme Dirigent, Kopf abc)\n${a}`
const alle = abnahme('A1 ja, A2 ja, A3 ja')

// Auflagen aus dem Urteil
assert.deepEqual(auflagen(urteil1.body), [1, 2, 3], 'nummerierte Befunde, Abschnitt Gegenproben zählt nicht')
assert.deepEqual(auflagen('Urteil: **aendern**\n1. x\n2. y\n'), [1, 2], 'ohne Abschnitt: ganzes Urteil')
assert.deepEqual(auflagen('## Befunde\n1. x\n**Gegenproben**\n1. y\n2. z'), [1], 'fetter Zwischentitel beendet den Abschnitt')
assert.deepEqual(auflagen('**Befunde**\n1. x\n**Gegenproben**\n5. y'), [1], 'Abschnitt auch mit fettem Titel „Befunde“')
assert.deepEqual(auflagen('## Befunde\n1. x\n\n## Hinweis\n2. y'), [1], 'Abschnittsende bei Überschrift')
assert.deepEqual(auflagen('Urteil: **aendern**\nA1 und A3 offen, A3 nochmal\n1. x\n2. y\n2. y\n'), [1, 3], 'A-Kennungen gehen vor und gelten einmal')
assert.deepEqual(auflagen('## Befunde\n1. x\n1. x\n2. y'), [1, 2], 'doppelte Nummer einmal')
assert.deepEqual(auflagen('Urteil: **aendern**\nA10 und A2'), [2, 10], 'A10 ist nicht A1, sortiert')
assert.deepEqual(auflagen('Urteil: **aendern**\nkeine Liste'), [], 'ohne Befunde leer')
assert.deepEqual(auflagen('## Befunde\n2. y\n1. x'), [1, 2], 'nummerierte Befunde sortiert')
assert.deepEqual(auflagen('Urteil: **aendern**\nDATA1 und A2'), [2], 'A-Kennung nur als eigenes Wort')

// Erstes ändern-Urteil
assert.equal(ersteAendern([urteil2, urteil1]), urteil1, 'das früheste zählt, auch bei umgekehrter Reihenfolge')
assert.equal(ersteAendern([frei]), null, 'nur ok: keins')
assert.equal(ersteAendern([{ body: 'Urteil: **aendern**', created_at: urteil1.created_at }]), null, 'ohne Prüfer-Review-Kopf kein Urteil')
assert.equal(ersteAendern([{ ...urteil1, body: urteil1.body.replace('aendern', 'ändern') }]).created_at, urteil1.created_at, 'Umlaut ändern wie aendern')

// Entscheidung
assert.equal(entscheide(6162, alle, [urteil1]).erlaubt, true, 'alle genannt → frei')
const r = entscheide(6162, abnahme('A1 ja, A2 ja'), [urteil1])
assert.equal(r.erlaubt, false, 'A3 fehlt → Sperre')
assert.match(r.grund, /fehlen A3 \(/)
assert.match(r.grund, /Abgenommen wird gegen das Prüferprotokoll der Runde 1 \(Skill selbst-entscheiden-und-mergen\); jede Auflage einzeln mit ja\/nein und Beleg\.$/)
assert.match(entscheide(6162, abnahme('A2 ja'), [urteil1]).grund, /fehlen A1, A3 \(/, 'mehrere fehlende, aufsteigend')
assert.equal(entscheide(6162, abnahme('A1–A3 erfüllt'), [urteil1]).erlaubt, false, 'Bereich „A1–A3“ nennt A2 nicht')
assert.equal(entscheide(6162, abnahme('A1 ja, A2 ja, A3 ja, A10 ja'), [urteil1]).erlaubt, true, 'zusätzliche Nennung stört nicht')
assert.equal(entscheide(6162, abnahme('A10, A2, A3'), [urteil1]).erlaubt, false, 'A10 ersetzt A1 nicht')
assert.equal(entscheide(6162, abnahme('DATA1 A2 A3'), [urteil1]).erlaubt, false, 'DATA1 nennt A1 nicht')
assert.equal(entscheide(6162, abnahme('keine Auflagen genannt'), [urteil1]).erlaubt, false, 'keine Nennung → Sperre')
assert.equal(entscheide(6162, abnahme('x'), [urteil1, urteil2]).erlaubt, false, 'mit zweitem Urteil bleibt Runde 1 maßgeblich')
assert.equal(entscheide(6162, abnahme('A1 A2 A3'), [urteil1, urteil2]).erlaubt, true, 'zweites ändern-Urteil (4 Auflagen) zählt nicht als Runde 1')
assert.equal(entscheide(6162, abnahme('A1 A2 A3 A4'), [urteil2, urteil1]).erlaubt, true)
assert.equal(entscheide(6162, abnahme('x'), [frei]).erlaubt, true, 'kein ändern-Urteil → frei')
assert.equal(entscheide(6162, abnahme('x'), [{ ...urteil1, body: `${urteil1.body}\n<!-- pruefer-mechanisch: kette -->\n` }]).erlaubt, true, 'Urteil ohne Modellaufruf ist keine Runde 1')
assert.equal(entscheide(6162, abnahme('x'), []).erlaubt, true, 'keine Kommentare → frei')
assert.equal(entscheide(6162, abnahme('x'), [{ body: 'Urteil: **aendern**\n1. x', created_at: urteil1.created_at }]).erlaubt, true, 'ändern ohne Prüfer-Review-Kopf → frei')
assert.equal(entscheide(6162, '## Nachtrag (Kopf abc)\nnichts', [urteil1]).erlaubt, true, 'anderer Nachtrag ohne Abnahme-Überschrift → frei')
assert.equal(entscheide(6162, 'Text\n## Nachtrag (Abnahme Dirigent', [urteil1]).erlaubt, true, 'Überschrift nicht am Anfang → frei')
assert.equal(entscheide(6162, `\n  ${abnahme('x')}`, [urteil1]).erlaubt, false, 'führende Leerzeichen/Zeilen ändern nichts')
assert.equal(entscheide(6162, abnahme('x'), [{ ...urteil1, body: '**Prüfer-Review** für Kopf abc\nUrteil: **aendern**\nkeine Liste' }]).erlaubt, true, 'ändern ohne Auflagen → frei')

// Befehlszerlegung
const ordner = mkdtempSync(join(tmpdir(), 'abnahme-sperre-'))
writeFileSync(join(ordner, 'a.md'), abnahme('A1 ja'))
const lies = (befehl) => aufrufe(befehl, ordner)
assert.deepEqual(lies('gh pr comment 6162 --body-file a.md'), [{ pr: 6162, repo: 'derNamenloseDaniel/anime-kalender-de', text: abnahme('A1 ja') }], '--body-file relativ zu cwd')
assert.equal(lies('gh pr comment 6162 -F a.md')[0].text, abnahme('A1 ja'), '-F')
assert.equal(lies('gh pr comment --repo x/y 6162 --body-file a.md')[0].repo, 'x/y', '--repo vor der Nummer')
assert.equal(lies('gh pr comment 6162 -R x/y -F a.md')[0].repo, 'x/y', '-R')
assert.equal(lies('gh pr comment 6162 --repo=x/y -F a.md')[0].repo, 'x/y', '--repo=')
assert.equal(lies('gh pr comment 6162 --body "## Nachtrag (Abnahme Dirigent)\nA1"')[0].text, '## Nachtrag (Abnahme Dirigent)\nA1', '--body')
assert.equal(lies("gh pr comment 6162 -b '## Nachtrag (Abnahme Dirigent) A1'")[0].text, '## Nachtrag (Abnahme Dirigent) A1', '-b')
assert.equal(lies('gh pr comment 6162 --body=text')[0].text, 'text', '--body=')
assert.equal(lies('gh pr comment 6162 --body-file nicht-da.md')[0].text, null, 'unlesbare Datei → null')
assert.equal(lies('gh pr comment 6162 --body-file -')[0].text, null, 'stdin → null')
assert.equal(lies('gh pr comment --body-file a.md')[0], undefined, 'ohne Nummer: kein Aufruf')
assert.equal(lies('gh pr comment 6162 --body-file a.md && gh pr comment 6163 -b x').length, 2, 'zwei Aufrufe')
for (const trenner of ['&&', ';', '|', '\n']) assert.equal(lies(`gh pr comment --body-file a.md ${trenner} echo 99`)[0], undefined, `Wörter nach „${JSON.stringify(trenner)}“ zählen nicht`)
assert.equal(lies('gh pr comment --body-file a.md\necho 99')[0], undefined, 'Zeilenumbruch ohne Leerzeichen trennt')
assert.equal(lies('gh pr comment 6162 -F a.md 99')[0].pr, 6162, 'die erste Nummer zählt')
assert.equal(lies('gh pr comment --body 123')[0], undefined, 'Zahl als Wert von --body ist keine PR-Nummer')
for (const flag of ['-R', '--repo', '-b', '--body', '-F', '--body-file']) assert.equal(lies(`gh pr comment ${flag} 77 6162`)[0].pr, 6162, `Wert von ${flag} ist keine PR-Nummer`)
assert.equal(lies('gh pr comment 6162 -Rx/y -F a.md')[0].repo, 'x/y', '-R angeklebt')
assert.equal(lies('gh pr comment 6162 -Fa.md')[0].text, abnahme('A1 ja'), '-F angeklebt')
assert.equal(lies('gh pr comment 6162 --repo "a b" -F a.md')[0].repo, 'derNamenloseDaniel/anime-kalender-de', 'ungültiges Repo: Standard')
assert.equal(lies('gh pr comment 6162 --body "## Nachtrag (Abnahme Dirigent) \\"A1\\""')[0].text, '## Nachtrag (Abnahme Dirigent) "A1"', 'Backslash-Anführungszeichen im Text')
const heredoc = 'gh pr comment 6162 --body "$(cat <<\'EOF\'\n## Nachtrag (Abnahme Dirigent)\nA1 ja\nEOF\n)"'
assert.equal(lies(heredoc)[0].text, '## Nachtrag (Abnahme Dirigent)\nA1 ja', 'Heredoc-Hülle abgeschält')

// Verdrahtung in pruefe() mit Attrappe statt Netz
const quelle = (k) => ({ kommentare: () => k })
const bash = (command) => ({ tool_name: 'Bash', cwd: ordner, tool_input: { command } })
assert.match(pruefe(bash('gh pr comment 6162 --body-file a.md'), quelle([urteil1])), /fehlen A2, A3/, '--body-file: gesperrt')
assert.match(pruefe(bash('gh pr comment 6162 --repo derNamenloseDaniel/anime-kalender-de --body "## Nachtrag (Abnahme Dirigent)\nA1"'), quelle([urteil1])), /fehlen A2, A3/, '--body mit --repo: gesperrt')
assert.equal(pruefe(bash('gh pr comment 6162 --body "## Nachtrag (Abnahme Dirigent)\nA1 A2 A3"'), quelle([urteil1])), null, 'vollständig → frei')
assert.equal(pruefe(bash('gh pr comment 6162 --body "Danke"'), quelle([urteil1])), null, 'ohne Abnahme-Überschrift → frei')
assert.equal(pruefe(bash('gh pr comment 6162 --body-file a.md'), quelle([frei])), null, 'kein ändern → frei')
assert.equal(pruefe(bash('gh pr comment 6162 --body-file a.md'), { kommentare: () => { throw new Error('netz') } }), null, 'Netzfehler → durchlassen')
assert.equal(pruefe(bash('gh pr comment 6162 --body-file nicht-da.md'), quelle([urteil1])), null, 'unlesbare Datei → durchlassen')
const zaehler = []
const mitZaehler = { kommentare: (repo, pr) => { zaehler.push([repo, pr]); return [urteil1] } }
assert.equal(pruefe(bash('gh pr comment 6162 --body "Danke"'), mitZaehler), null)
assert.equal(zaehler.length, 0, 'ohne Abnahme-Überschrift kein Netzabruf')
assert.ok(pruefe(bash('gh pr comment 6162 --repo x/y --body-file a.md'), mitZaehler))
assert.deepEqual(zaehler, [['x/y', 6162]], 'Repo und PR gehen an den Abruf')
assert.match(pruefe(bash('gh pr comment 6162 --body-file nicht-da.md && gh pr comment 6162 --body-file a.md'), quelle([urteil1])), /fehlen/, 'unlesbarer erster Aufruf verdeckt den zweiten nicht')
assert.match(pruefe(bash('gh pr comment 6162 --body-file a.md'), quelle([urteil1])), /^PR 6162: .*nennt 3 Auflagen: A1, A2, A3\)/, 'Meldung: PR und Auflagenliste')
assert.equal(pruefe(bash('gh pr view 6162'), quelle([urteil1])), null, 'anderer gh-Befehl → frei')
assert.equal(pruefe({ tool_name: 'Write', cwd: ordner, tool_input: { command: 'gh pr comment 6162 --body-file a.md' } }, quelle([urteil1])), null, 'anderes Werkzeug → frei')
assert.equal(pruefe({ tool_name: 'Bash', tool_input: {} }, quelle([urteil1])), null, 'ohne Befehl → frei')
console.log('abnahme-auflagen-sperre-test: ok')
