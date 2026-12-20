import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { archivErweitern, berlinZuMs, EINSTIEG_MAX, KOPF_NEU, KOPF_TITEL, liveZeit, neuZeit, pflege, pflegeDatei, stempel, TEIL_MAX, verzeichnisErweitern } from './stand-pflege.mjs'

const B = (j, m, t, h, mi) => berlinZuMs(j, m, t, h, mi)
const aufraeumen = []
const JETZT = B(2026, 12, 20, 16, 30) // Winterzeit

// Berliner Zeit: Winter +1 h, Sommer +2 h
assert.equal(Date.UTC(2026, 11, 20, 15, 30), JETZT)
assert.equal(Date.UTC(2026, 6, 1, 10, 0), B(2026, 7, 1, 12, 0))
assert.equal(stempel(JETZT), '20.12.2026 16:30')
assert.ok(Number.isNaN(berlinZuMs(2026, 2, 30, 0, 0)))

const stand = (neu, titel) =>
  `# Stand\n\n## In Arbeit\n- PR 1\n\n${KOPF_NEU} (Zeilen …)\n${neu}\n${KOPF_TITEL} (Zeilen …)\n${titel}\n## Rest\n- [2020-01-01 00:00] bleibt, falscher Abschnitt\n`
const ARCHIV = '# Archiv\n\nKopf.\n\n## Archiv\n\n- [erledigt: x, 01.12.2026 10:00] alt\n'

// nichts fällig: kein Ergebnis
{
  const s = stand('- [2026-12-19 16:31] jung — [Link](https://x)\n', '- [Live 19.12. 10:00] Jung S1E1 — de\n- [Info 01.01. 10:00] Alt S1E1\n')
  assert.deepEqual(pflege({ stand: s, archiv: ARCHIV, jetzt: JETZT }), { geaendert: false, entfernt: [] })
}

// Grenze: genau 48 h bleibt, 48 h + 1 min geht (beide Abschnitte)
{
  const s = stand('- [2026-12-18 16:30] genau\n- [2026-12-18 16:29] eine Minute drüber\n', '- [Live 18.12. 16:30] Genau S1E1\n- [Live 18.12. 16:29] Drüber S1E2\n')
  const r = pflege({ stand: s, archiv: ARCHIV, jetzt: JETZT })
  assert.deepEqual(r.entfernt.map((e) => e.zeile), ['- [2026-12-18 16:29] eine Minute drüber', '- [Live 18.12. 16:29] Drüber S1E2'])
  assert.match(r.stand, /\] genau\n/)
  assert.match(r.stand, /Genau S1E1/)
  assert.doesNotMatch(r.stand, /drüber/i)
}

// Status ≠ Live bleibt, auch uralt; falscher Abschnitt und Zeile ohne Zeitstempel bleiben
{
  const s = stand('- ohne Zeit\n', '- [Info 08.11. 14:38] A S1E1\n- [Queue 08.11. 14:38] B S1E1\n- [In Arbeit 08.11. 14:38] C\n- [Pipeline 08.11. 14:38] D\n- [Live 08.11. 14:38] E S2E1 — de Synchro seit 01.11.2026 (X)\n')
  const r = pflege({ stand: s, archiv: ARCHIV, jetzt: JETZT })
  assert.equal(r.entfernt.length, 1)
  assert.ok(r.archiv.includes('- [erledigt: Titel unterwegs: Live-Zeile älter als 2 Tage, 20.12.2026 16:30] [Live 08.11. 14:38] E S2E1 — de Synchro seit 01.11.2026 (X)\n'))
  for (const k of ['ohne Zeit', '[Info 08.11.', '[Queue', '[In Arbeit', '[Pipeline', '2020-01-01']) assert.ok(r.stand.includes(k), k)
}

// Präfix, Reihenfolge (neueste oben), eingerückte Folgezeilen gehen mit
{
  const s = stand('- [2026-12-12 13:22] Verpasst?: x — [Link](https://y)\n  Notiz eingerückt\n- [2026-12-13 13:22] Zweite\n', '')
  const r = pflege({ stand: s, archiv: ARCHIV, jetzt: JETZT })
  const a = r.archiv.split('\n')
  const i = a.indexOf('## Archiv')
  assert.equal(a[i + 2], '- [erledigt: Neu und live testbar älter als 2 Tage, 20.12.2026 16:30] [2026-12-12 13:22] Verpasst?: x — [Link](https://y)')
  assert.equal(a[i + 3], '  Notiz eingerückt')
  assert.match(a[i + 4], /^- \[erledigt: Neu und live testbar.*\] \[2026-12-13 13:22\] Zweite$/)
  assert.ok(a.indexOf('- [erledigt: x, 01.12.2026 10:00] alt') > i + 4, 'Altes bleibt unten')
  assert.doesNotMatch(r.stand, /Notiz eingerückt/)
}

// Jahreswechsel
{
  const jan = B(2027, 1, 2, 12, 0)
  assert.equal(liveZeit('- [Live 31.12. 23:59] a', jan), B(2026, 12, 31, 23, 59))
  assert.equal(liveZeit('- [Live 01.01. 00:00] a', jan), B(2027, 1, 1, 0, 0))
  const r = pflege({ stand: stand('', '- [Live 31.12. 10:00] Alt S1E1\n- [Live 01.01. 00:00] Neu S1E1\n'), archiv: ARCHIV, jetzt: jan })
  assert.deepEqual(r.entfernt.map((e) => e.zeile), ['- [Live 31.12. 10:00] Alt S1E1'])
  const dez = B(2026, 12, 31, 12, 0)
  assert.equal(liveZeit('- [Live 01.01. 00:00] a', dez), B(2026, 1, 1, 0, 0), 'ein Datum nach „jetzt“ gehört ins Vorjahr')
  assert.ok(Number.isNaN(liveZeit('- [Live 30.02. 00:00] a', dez)))
  assert.ok(Number.isNaN(liveZeit('- [Info 31.12. 23:59] a', dez)))
  assert.equal(neuZeit('- [2026-12-31 23:59] x'), B(2026, 12, 31, 23, 59))
  assert.ok(Number.isNaN(neuZeit('- [Live 31.12. 23:59] x')))
  assert.equal(neuZeit('- [2026-07-01 12:00] x'), Date.UTC(2026, 6, 1, 10, 0), 'Sommerzeit')
}

// Überlauf: nächste Teilnummer, Teile ≤ 5 KB, Einstieg ≤ 5 KB, Verzeichnis, Volltextprobe
{
  const lang = 'x'.repeat(180)
  const alt = Array.from({ length: 60 }, (_, i) => `- [erledigt: y, 01.11.2026 10:00] Alt${String(i).padStart(2, '0')} ${lang}\n  Folge ${i}\n`).join('')
  const archiv = `# Archiv\n\n## Archiv\n${alt}`
  assert.ok(Buffer.byteLength(archiv) > EINSTIEG_MAX)
  const neu = Array.from({ length: 5 }, (_, i) => `- [2026-12-1${i} 10:00] Neu${i} ${lang}\n`).join('')
  const s = stand(neu, '')
  const r = pflege({ stand: s, archiv, vorhandene: ['teil-001.md', 'teil-002.md', 'verzeichnis.md'], verzeichnis: '# V\n\n- [teil-001.md](teil-001.md) (3): a\n', jetzt: JETZT })
  assert.ok(Buffer.byteLength(r.archiv) <= EINSTIEG_MAX)
  assert.ok(r.teile.length >= 2)
  assert.equal(r.teile[0].name, 'teil-003.md')
  assert.equal(r.teile[1].name, 'teil-004.md')
  for (const t of r.teile) assert.ok(Buffer.byteLength(t.text) <= TEIL_MAX, t.name)
  assert.ok(r.teile[0].text.includes('Alt59'), 'unterster = ältester Block liegt im niedrigsten Teil')
  assert.ok(!r.teile.at(-1).text.includes('Alt59'))
  assert.ok(r.archiv.indexOf('Neu0') < r.archiv.indexOf('Alt00'))
  for (const t of r.teile) assert.ok(r.verzeichnis.includes(`- [${t.name}](${t.name}) (${t.bloecke}): `))
  assert.ok(r.verzeichnis.startsWith('# V\n\n- [teil-001.md](teil-001.md) (3): a\n- [teil-003.md](teil-003.md) ('))
  for (const l of r.verzeichnis.split('\n').filter((x) => x.startsWith('- [teil-'))) assert.ok(l.split('): ')[1].length <= 40, l)
  // Volltextprobe als Zeilen-Multimenge: Archiv + Teile = altes Archiv + neue Archivzeilen; Stand + entfernte = alter Stand
  const sortiert = (t) => t.split('\n').sort().join('\n')
  const praefix = '- [erledigt: Neu und live testbar älter als 2 Tage, 20.12.2026 16:30] '
  const erwartet = archiv + neu.split('\n').map((z) => (z ? praefix + z.slice(2) : z)).join('\n')
  assert.equal(sortiert(r.archiv + r.teile.map((t) => t.text).join('')), sortiert(erwartet))
  assert.equal(sortiert(`${r.stand}\n${neu}`), sortiert(`${s}\n`))
  // Reihenfolge: Archiv, dann Teile aufsteigend ergeben die Blöcke in einer Folge neu → alt
  const folge = (r.archiv + r.teile.map((t) => t.text).join('')).match(/(Neu|Alt)\d+/g)
  assert.deepEqual(folge.filter((x) => x.startsWith('Neu')), ['Neu0', 'Neu1', 'Neu2', 'Neu3', 'Neu4'])
  const ursprung = (r.archiv + [...r.teile].reverse().map((t) => t.text).join('')).match(/Alt\d+/g)
  assert.deepEqual(ursprung, Array.from({ length: 60 }, (_, i) => `Alt${String(i).padStart(2, '0')}`), 'Altes bleibt in Ursprungsfolge: Einstieg, dann Teile absteigend')
}

// Teilnummer 001 ohne Vorgänger, leeres Archiv, Verzeichnis ohne Teile
{
  const a = archivErweitern('', ['- [erledigt: a, 01.01.2026 00:00] x'], [])
  assert.equal(a.archiv, '# Stand-Archiv\n\n## Archiv\n- [erledigt: a, 01.01.2026 00:00] x\n')
  assert.equal(a.teile.length, 0)
  const viele = archivErweitern(`# A\n\n## Archiv\n${Array.from({ length: 30 }, (_, i) => `- [e] ${i} ${'q'.repeat(200)}\n`).join('')}`, ['- neu'], [])
  assert.equal(viele.teile[0].name, 'teil-001.md')
  assert.equal(verzeichnisErweitern('', []), '')
  assert.match(verzeichnisErweitern('', viele.teile), /^# Verzeichnis Stand-Archiv\n\n- \[teil-001\.md\]\(teil-001\.md\) \(\d+\): /)
}

// CRLF bleibt erhalten
{
  const s = stand('- [2026-12-01 10:00] alt\n- [2026-12-20 10:00] jung\n', '').replaceAll('\n', '\r\n')
  const r = pflege({ stand: s, archiv: ARCHIV, jetzt: JETZT })
  assert.ok(r.stand.includes('\r\n') && !/[^\r]\n/.test(r.stand))
  assert.ok(r.stand.includes('jung'))
  assert.ok(!r.archiv.includes('\r'), 'Archiv bekommt kein \\r aus der CRLF-Datei')
}

// Dateiweg
{
  const ordner = mkdtempSync(join(tmpdir(), 'stand-pflege-'))
  aufraeumen.push(ordner)
  const sp = join(ordner, 'stand.md')
  const ap = join(ordner, 'stand-archiv.md')
  writeFileSync(sp, stand('- [2026-12-01 10:00] alt\n', ''))
  writeFileSync(ap, ARCHIV)
  const zeit = new Date('2026-12-20T10:00:00Z')
  utimesSync(sp, zeit, zeit)
  const vorher = readFileSync(sp, 'utf8')
  assert.equal(pflegeDatei(sp, ap, { jetzt: JETZT }).geaendert, true)
  assert.equal(readFileSync(sp, 'utf8'), vorher, 'Trockenlauf schreibt nichts')
  assert.equal(readFileSync(ap, 'utf8'), ARCHIV)
  pflegeDatei(sp, ap, { schreiben: true, jetzt: JETZT })
  assert.doesNotMatch(readFileSync(sp, 'utf8'), /\] alt/)
  assert.match(readFileSync(ap, 'utf8'), /\] alt\n/)
  assert.equal(statSync(sp).mtimeMs, zeit.getTime(), 'stand.md behält die Änderungszeit')
  // nichts fällig: kein Schreibzugriff
  utimesSync(ap, zeit, zeit)
  assert.equal(pflegeDatei(sp, ap, { schreiben: true, jetzt: JETZT }).geaendert, false)
  assert.equal(statSync(ap).mtimeMs, zeit.getTime())
  assert.equal(existsSync(join(ordner, 'stand-archiv')), false, 'ohne Überlauf kein Teilordner')
  // CLI
  const cli = (...a) => spawnSync(process.execPath, ['tools/stand-pflege.mjs', ...a], { encoding: 'utf8', timeout: 20000 })
  assert.equal(cli().status, 2)
  const c = cli(sp, ap, '--schreiben')
  assert.equal(c.status, 0)
  assert.match(c.stdout, /nichts fällig/)
  assert.equal(cli(join(ordner, 'fehlt.md'), ap).status, 1)
  // Überlauf über die Dateien
  writeFileSync(ap, `# A\n\n## Archiv\n${Array.from({ length: 40 }, (_, i) => `- [e] ${i} ${'q'.repeat(200)}\n`).join('')}`)
  writeFileSync(sp, stand('- [2026-12-01 10:00] alt2\n', ''))
  const r3 = pflegeDatei(sp, ap, { schreiben: true, jetzt: JETZT })
  assert.ok(r3.teile.length >= 1)
  assert.ok(existsSync(join(ordner, 'stand-archiv', 'teil-001.md')))
  assert.match(readFileSync(join(ordner, 'stand-archiv', 'verzeichnis.md'), 'utf8'), /teil-001\.md/)
  assert.ok(statSync(ap).size <= EINSTIEG_MAX)
}
// Hook-Einbindung: höchstens einmal je Stunde, Fehler still protokolliert, Sperre wird freigegeben
{
  const hook = createRequire(import.meta.url)('../.claude/hooks/stand-prs.js')
  const ordner = mkdtempSync(join(tmpdir(), 'stand-pflege-hook-'))
  aufraeumen.push(ordner)
  const p = { stand: join(ordner, 'stand.md'), archiv: join(ordner, 'stand-archiv.md'), zustand: join(ordner, 'state', 'stand-prs.json') }
  mkdirSync(join(ordner, 'state'))
  writeFileSync(p.stand, '# Stand\n')
  const skript = join(ordner, 'attrappe.mjs')
  writeFileSync(skript, '')
  const aufrufe = []
  const ok = (_n, args) => (aufrufe.push(args), 'stand-pflege: nichts fällig')
  const merk = () => JSON.parse(readFileSync(join(ordner, 'state', 'stand-pflege.json'), 'utf8'))
  const env = { STAND_PFLEGE_SKRIPT: skript }
  const T = 1_000_000_000_000
  hook.pflegeLauf({ p, env, jetzt: T, ausfuehren: ok })
  assert.equal(aufrufe.length, 1)
  assert.deepEqual(aufrufe[0], [skript, p.stand, p.archiv, '--schreiben'])
  assert.equal(merk().t, T)
  hook.pflegeLauf({ p, env, jetzt: T + hook.PFLEGE_TAKT - 1, ausfuehren: ok })
  assert.equal(aufrufe.length, 1, 'innerhalb der Stunde kein zweiter Aufruf')
  hook.pflegeLauf({ p, env, jetzt: T + hook.PFLEGE_TAKT, ausfuehren: ok })
  assert.equal(aufrufe.length, 2, 'nach einer Stunde wieder')
  hook.pflegeLauf({ p, env, jetzt: T + 2 * hook.PFLEGE_TAKT, ausfuehren: () => { throw new Error('kaputt\nzweite Zeile') } })
  assert.deepEqual(merk(), { t: T + 2 * hook.PFLEGE_TAKT, fehler: 'kaputt' })
  assert.equal(existsSync(`${p.stand}.pr-sperre`), false, 'Sperre nach Fehler frei')
  hook.pflegeLauf({ p: { ...p, stand: join(ordner, 'fehlt.md') }, env, jetzt: T + 9 * hook.PFLEGE_TAKT, ausfuehren: ok })
  assert.equal(aufrufe.length, 2, 'ohne stand.md kein Aufruf, kein Wurf')
}
for (const o of aufraeumen) rmSync(o, { recursive: true, force: true })
console.log('stand-pflege.test.mjs: ok')
