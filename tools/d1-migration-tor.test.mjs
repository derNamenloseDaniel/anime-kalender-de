/**
 * Prüft das Tor für D1-Migrationen in CI (`tools/d1-migration-tor.mjs`, Workflow `d1-migrationen.yml`): erlaubte und verbotene Formen, Abgleich der
 * offenen Liste mit dem Push, Budget-Grenze, Nachprüfung, PR-Stufe, die CLI und die Verdrahtung des Workflows (Auslöser, Reihenfolge, Befund).
 * Aufruf: node tools/d1-migration-tor.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { parse } from 'yaml'
import {
  BUDGET_ANTEIL,
  GRENZE_BUDGET_GELESEN,
  GRENZE_BUDGET_GESCHRIEBEN,
  bewerteBudget,
  bewertePr,
  gleicheAb,
  parseNameStatus,
  parseOffen,
  pruefeLeer,
  pruefeMigration,
  zerlegeBefehle,
} from './d1-migration-tor.mjs'

const wurzel = fileURLToPath(new URL('..', import.meta.url))
const ok = (sql) => pruefeMigration('x.sql', sql)

test('erlaubte Formen, auch klein geschrieben, mit Kommentaren und mehreren Befehlen', () => {
  const erlaubt = [
    'CREATE TABLE IF NOT EXISTS t (id INTEGER PRIMARY KEY, n TEXT);',
    'create table if not exists t(id integer)',
    'CREATE INDEX IF NOT EXISTS i ON t (n);',
    'CREATE UNIQUE INDEX IF NOT EXISTS i ON t (n);',
    'create unique index if not exists "i" on t(n)',
    'CREATE INDEX IF NOT EXISTS pruefung_seite ON pruefung (seiten_kennung) WHERE seiten_kennung IS NOT NULL;',
    'ALTER TABLE t ADD COLUMN c TEXT;',
    'alter table t add column c integer not null default 0',
    'ALTER TABLE "t" ADD COLUMN c TEXT DEFAULT \'a;b\';',
    '-- nur ein Kommentar\n/* und ein Block; mit Semikolon */',
    '',
    '-- DROP TABLE t;\nCREATE TABLE IF NOT EXISTS t (a TEXT); -- DELETE FROM t;\n/* UPDATE t SET a=1; */ ALTER TABLE t ADD COLUMN b TEXT;',
    "CREATE TABLE IF NOT EXISTS t (a TEXT DEFAULT 'x;y', b TEXT DEFAULT 'it''s; DROP TABLE t');",
  ]
  for (const sql of erlaubt) assert.deepEqual(ok(sql), { ok: true, fehler: [] }, sql)
})

test('verbotene Formen sind rot und nennen Datei und Befehl', () => {
  const verboten = {
    'DROP TABLE t;': 'DROP TABLE',
    'drop index i;': 'DROP INDEX',
    'DROP VIEW v;': 'DROP VIEW',
    'DELETE FROM t;': 'DELETE',
    'UPDATE t SET a = 1;': 'UPDATE',
    'INSERT INTO t VALUES (1);': 'INSERT',
    'INSERT OR REPLACE INTO t VALUES (1);': 'INSERT',
    'REPLACE INTO t VALUES (1);': 'REPLACE',
    'ALTER TABLE t RENAME TO u;': 'ALTER TABLE … RENAME',
    'ALTER TABLE t RENAME COLUMN a TO b;': 'ALTER TABLE … RENAME',
    'ALTER TABLE t DROP COLUMN a;': 'ALTER TABLE … DROP',
    'CREATE TABLE t (a TEXT);': 'CREATE TABLE (ohne IF NOT EXISTS)',
    'CREATE INDEX i ON t (a);': 'CREATE INDEX (ohne IF NOT EXISTS)',
    'CREATE UNIQUE INDEX i ON t (a);': 'CREATE INDEX (ohne IF NOT EXISTS)',
    'CREATE TABLE IF NOT EXISTS u AS SELECT * FROM t;': 'CREATE TABLE … (Form nicht erlaubt, z. B. AS SELECT)',
    'PRAGMA foreign_keys = OFF;': 'PRAGMA',
    'CREATE TRIGGER IF NOT EXISTS tr AFTER INSERT ON t BEGIN SELECT 1; END;': 'CREATE TRIGGER',
    'CREATE VIEW v AS SELECT 1;': 'CREATE VIEW',
    'WITH x AS (SELECT 1) INSERT INTO t SELECT * FROM x;': 'WITH',
    'CREATE TEMP TABLE t (a);': 'CREATE TABLE (ohne IF NOT EXISTS)',
  }
  for (const [sql, befehl] of Object.entries(verboten)) {
    const r = pruefeMigration('068-x.sql', sql)
    assert.equal(r.ok, false, sql)
    assert.ok(r.fehler.includes(`Migration 068-x.sql nicht additiv: ${befehl} — Daniel spielt sie ein (E-Zeile)`), `${sql} → ${r.fehler}`)
  }
})

test('ein verbotener Befehl zwischen erlaubten macht die ganze Datei rot; Semikolon im String täuscht nicht', () => {
  assert.equal(ok('CREATE TABLE IF NOT EXISTS t (a);\nDROP TABLE t;\nALTER TABLE t ADD COLUMN b;').ok, false)
  assert.equal(ok("CREATE TABLE IF NOT EXISTS t (a DEFAULT 'x'); DELETE FROM t;").ok, false)
  // Der String versteckt kein Ende: nach dem echten `;` folgt ein verbotener Befehl.
  assert.deepEqual(zerlegeBefehle("ALTER TABLE t ADD COLUMN c TEXT DEFAULT 'a;b'; DROP TABLE t"), ["ALTER TABLE t ADD COLUMN c TEXT DEFAULT 'a;b'", 'DROP TABLE t'])
  // Ein Befehl im Kommentar zählt nicht, ein Kommentarzeichen im String auch nicht.
  assert.equal(ok("CREATE TABLE IF NOT EXISTS t (a DEFAULT '-- x'); DROP TABLE t;").ok, false)
})

test('ungeschlossener String, Bezeichner oder Kommentar ist rot, nicht grün', () => {
  for (const sql of ["CREATE TABLE IF NOT EXISTS t (a DEFAULT 'x);", 'CREATE TABLE IF NOT EXISTS "t (a);', '/* offen\nCREATE TABLE IF NOT EXISTS t (a);']) {
    const r = ok(sql)
    assert.equal(r.ok, false, sql)
    assert.match(r.fehler[0], /^Migration x\.sql nicht lesbar: .* nicht geschlossen — Daniel spielt sie ein \(E-Zeile\)$/)
  }
})

test('alle bis 067 vorhandenen Migrationen: genau die sechs bekannten Umbauten sind nicht additiv (Ratsche gegen ein stilles Aufweichen des Tors)', () => {
  const ordner = join(wurzel, 'worker', 'migrations')
  const dateien = readdirSync(ordner).filter((f) => /^\d+-.*\.sql$/.test(f) && Number.parseInt(f, 10) <= 67)
  assert.ok(dateien.length >= 60, `nur ${dateien.length} Dateien gelesen`)
  const nicht = dateien.filter((f) => !pruefeMigration(f, readFileSync(join(ordner, f), 'utf8')).ok)
  assert.deepEqual(nicht, [
    '047-schreiblast-indizes.sql',
    '051-prime-folge-offen-id.sql',
    '055-titel-zeile.sql',
    '056-titel-zeile-netflix.sql',
    '058-titel-zeile-seiten.sql',
    '062-push-je-ip.sql',
  ])
})

const WRANGLER_LISTE = `
 ⛅️ wrangler 4.1.0
Resource location: remote
Migrations to be applied:
┌─────────────────────────────┐
│ name                        │
├─────────────────────────────┤
│ 068-eins.sql                │
├─────────────────────────────┤
│ 069-zwei.sql                │
└─────────────────────────────┘
`

test('parseOffen: Tabelle, leere Liste und unbekanntes Format', () => {
  assert.deepEqual(parseOffen(WRANGLER_LISTE), ['068-eins.sql', '069-zwei.sql'])
  assert.deepEqual(parseOffen('Resource location: remote\n✅ No migrations to apply!\n'), [])
  assert.throws(() => parseOffen(''), /nicht lesbar/)
  assert.throws(() => parseOffen('✘ [ERROR] account is not valid or not authorized [code: 7403]'), /nicht lesbar/)
})

test('parseNameStatus: nur .sql unter worker/migrations; A = neu, alles andere = geändert', () => {
  const text = 'A\tworker/migrations/068-a.sql\nM\tworker/migrations/067-b.sql\nD\tworker/migrations/001-c.sql\nA\tworker/migrations/README.md\nA\tworker/src/x.sql\n'
  assert.deepEqual(parseNameStatus(text), { neu: ['068-a.sql'], geaendert: [{ name: '067-b.sql', status: 'M' }, { name: '001-c.sql', status: 'D' }] })
  assert.deepEqual(parseNameStatus(''), { neu: [], geaendert: [] })
})

test('Abgleich: offen = neu → ok; offen ⊄ neu → rot; geänderte gebuchte Datei → rot; keine offene → ok', () => {
  assert.equal(gleicheAb({ offen: ['068-a.sql'], neu: ['068-a.sql'], geaendert: [] }).ok, true)
  assert.equal(gleicheAb({ offen: ['068-a.sql'], neu: ['068-a.sql', '069-b.sql'], geaendert: [] }).ok, true, 'neu darf mehr sein (schon von Hand gebucht)')
  assert.deepEqual(gleicheAb({ offen: [], neu: [], geaendert: [] }), { ok: true, fehler: [], offen: [] })
  const fremd = gleicheAb({ offen: ['068-a.sql', '069-fremd.sql'], neu: ['068-a.sql'], geaendert: [] })
  assert.equal(fremd.ok, false)
  assert.match(fremd.fehler[0], /^Offen, aber nicht im Push neu hinzugekommen: 069-fremd\.sql/)
  const geaendert = gleicheAb({ offen: [], neu: [], geaendert: [{ name: '067-x.sql', status: 'M' }] })
  assert.equal(geaendert.ok, false)
  assert.match(geaendert.fehler[0], /Schon gebuchte Migration 067-x\.sql .*Status M/)
  assert.equal(gleicheAb({ offen: ['068-a.sql'], neu: ['068-a.sql'], geaendert: [{ name: '001-a.sql', status: 'D' }] }).ok, false, 'Löschen zählt wie Ändern')
})

const verbrauch = (gelesen, geschrieben) =>
  `D1-Verbrauch der letzten 9 h (UTC-Tag 2026-12-06 seit 00:00 UTC): ${gelesen.toLocaleString('de-DE')} gelesene Zeilen\nKontingent der freien Stufe: 5.000.000 am Tag — das sind 1.0 %\n\n` +
  `Geschriebene Zeilen der letzten 9 h: ${geschrieben.toLocaleString('de-DE')}\nSchreib-Kontingent der freien Stufe: 100.000 am Tag — das sind 1.0 %\n`

test('Budget: Grenze ist die Hälfte des Gratis-Kontingents, strikt darüber rot, ohne Zahlen rot', () => {
  assert.equal(BUDGET_ANTEIL, 0.5)
  assert.equal(GRENZE_BUDGET_GELESEN, 2_500_000)
  assert.equal(GRENZE_BUDGET_GESCHRIEBEN, 50_000)
  assert.equal(bewerteBudget(verbrauch(1_234_567, 12_345)).ok, true)
  assert.equal(bewerteBudget(verbrauch(2_500_000, 50_000)).ok, true, 'genau die Hälfte ist noch erlaubt')
  const gelesen = bewerteBudget(verbrauch(2_500_001, 10))
  assert.equal(gelesen.ok, false)
  assert.match(gelesen.fehler[0], /2\.500\.001 gelesene Zeilen, über 50 %/)
  const geschrieben = bewerteBudget(verbrauch(10, 50_001))
  assert.equal(geschrieben.ok, false)
  assert.match(geschrieben.fehler[0], /50\.001 geschriebene Zeilen, über 50 %/)
  assert.equal(bewerteBudget(verbrauch(3_000_000, 60_000)).fehler.length, 2)
  for (const text of ['', 'Kein CLOUDFLARE_API_TOKEN gesetzt — Verbrauchsprüfung übersprungen.\n', 'D1-Verbrauch der letzten 9 h: 5 gelesene Zeilen\n']) {
    const r = bewerteBudget(text)
    assert.equal(r.ok, false, text)
    assert.match(r.fehler[0], /nicht messbar/)
  }
})

test('Nachprüfung: leer → ok, noch offen oder unlesbar → rot', () => {
  assert.equal(pruefeLeer('✅ No migrations to apply!').ok, true)
  assert.equal(pruefeLeer(WRANGLER_LISTE).ok, false)
  assert.throws(() => pruefeLeer('???'), /nicht lesbar/)
})

test('PR-Stufe: geänderte gebuchte Datei rot, neue nicht additive Datei nur Warnung', () => {
  const lies = (name) => ({ '068-a.sql': 'CREATE INDEX IF NOT EXISTS i ON t (a);', '069-b.sql': 'DROP INDEX i;' })[name]
  const gut = bewertePr({ neu: ['068-a.sql'], geaendert: [] }, lies)
  assert.deepEqual(gut, { ok: true, fehler: [], warnungen: [] })
  const warn = bewertePr({ neu: ['069-b.sql'], geaendert: [] }, lies)
  assert.equal(warn.ok, true)
  assert.match(warn.warnungen[0], /Migration 069-b\.sql nicht additiv: DROP INDEX — der Workflow spielt sie nicht ein, Daniel spielt sie ein \(E-Zeile\)/)
  const rot = bewertePr({ neu: [], geaendert: [{ name: '067-x.sql', status: 'M' }] }, lies)
  assert.equal(rot.ok, false)
  assert.match(rot.fehler[0], /067-x\.sql/)
})

function cli(args) {
  const r = spawnSync(process.execPath, [join(wurzel, 'tools', 'd1-migration-tor.mjs'), ...args], { cwd: wurzel, encoding: 'utf8', timeout: 30_000 }) // gemessen: ein Aufruf < 0,1 s, alle 13 zusammen 0,5 s
  return { code: r.status, aus: r.stdout + r.stderr }
}

test('CLI: tor, abgleich, budget, leer liefern Exit 0/1 und schreiben die offene Liste', () => {
  const dir = mkdtempSync(join(tmpdir(), 'd1tor-'))
  try {
    const w = (name, text) => {
      writeFileSync(join(dir, name), text)
      return join(dir, name)
    }
    w('068-gut.sql', 'CREATE INDEX IF NOT EXISTS i ON t (a);')
    w('069-schlecht.sql', 'DROP TABLE t;')
    assert.equal(cli(['tor', dir, w('offen-gut.txt', '068-gut.sql\n')]).code, 0)
    const schlecht = cli(['tor', dir, w('offen-schlecht.txt', '068-gut.sql\n069-schlecht.sql\n')])
    assert.equal(schlecht.code, 1)
    assert.match(schlecht.aus, /::error::Migration 069-schlecht\.sql nicht additiv: DROP TABLE — Daniel spielt sie ein \(E-Zeile\)/)

    const offen = join(dir, 'offen.txt')
    assert.equal(cli(['abgleich', w('d.txt', 'A\tworker/migrations/068-gut.sql\n'), w('l.txt', 'Migrations to be applied:\n│ 068-gut.sql │\n'), offen]).code, 0)
    assert.equal(readFileSync(offen, 'utf8'), '068-gut.sql\n')
    assert.equal(cli(['abgleich', w('d2.txt', ''), w('l2.txt', '✅ No migrations to apply!'), offen]).code, 0)
    assert.equal(readFileSync(offen, 'utf8'), '')
    assert.equal(cli(['abgleich', w('d3.txt', 'M\tworker/migrations/001-x.sql\n'), w('l3.txt', '✅ No migrations to apply!'), offen]).code, 1)
    assert.equal(cli(['abgleich', w('d4.txt', ''), w('l4.txt', 'Migrations to be applied:\n│ 070-fremd.sql │\n'), offen]).code, 1)
    assert.equal(cli(['abgleich', w('d5.txt', ''), w('l5.txt', 'Unsinn'), offen]).code, 1, 'unlesbare Liste ist rot')

    assert.equal(cli(['budget', w('v.txt', verbrauch(1, 1))]).code, 0)
    assert.equal(cli(['budget', w('v2.txt', verbrauch(1, 60_000))]).code, 1)
    assert.equal(cli(['leer', w('n.txt', '✅ No migrations to apply!')]).code, 0)
    assert.equal(cli(['leer', w('n2.txt', WRANGLER_LISTE)]).code, 1)
    assert.equal(cli(['gibtsnicht']).code, 1)
    assert.equal(cli(['pr']).code, 0, 'außerhalb des PR-Ereignisses übersprungen')
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
})

const wf = parse(readFileSync(join(wurzel, '.github', 'workflows', 'd1-migrationen.yml'), 'utf8'))
const schritte = wf.jobs.einspielen.steps
const index = (name) => schritte.findIndex((s) => s.name?.startsWith(name))

test('Workflow: nur push auf main mit Pfad, kein PR, kein Dispatch, keine Schreibrechte, eine Gruppe ohne Abbruch', () => {
  assert.deepEqual(Object.keys(wf.on), ['push'])
  assert.deepEqual(wf.on.push, { branches: ['main'], paths: ['worker/migrations/**'] })
  assert.deepEqual(wf.permissions, { contents: 'read' })
  assert.equal(wf.concurrency['cancel-in-progress'], false)
  assert.ok(wf.concurrency.group)
  assert.doesNotMatch(JSON.stringify(wf), /workflow_dispatch|pull_request|inputs/)
})

test('Workflow: Reihenfolge Diff → Liste → Abgleich → Tor → Verbrauch → Budget → Einspielen → Nachprüfung; Befund bei Rot', () => {
  const reihe = ['Dateien des Push', 'Offene Migrationen lesen', 'Abgleich', 'Tor', 'Verbrauch lesen', 'Budget', 'Einspielen', 'Nachprüfung', 'Zusammenfassung', 'Befund melden'].map(index)
  assert.ok(reihe.every((i) => i >= 0), `Schritt fehlt: ${reihe}`)
  assert.deepEqual([...reihe].sort((a, b) => a - b), reihe, 'Reihenfolge')
  const text = (name) => schritte[index(name)]
  assert.match(text('Einspielen').run, /migrations apply DB --remote --config wrangler\.toml/)
  assert.match(text('Abgleich').run, /d1-migration-tor\.mjs abgleich/)
  assert.match(text('Tor').run, /d1-migration-tor\.mjs tor/)
  assert.match(text('Budget').run, /d1-migration-tor\.mjs budget/)
  assert.match(text('Nachprüfung').run, /d1-migration-tor\.mjs leer/)
  // Alles Spätere läuft nur, wenn etwas offen ist; der Befund auch (und nur) bei Rot, ohne dass ein roter Vorgänger ihn überspringt.
  for (const n of ['Tor', 'Verbrauch lesen', 'Budget', 'Einspielen', 'Nachprüfung', 'Zusammenfassung']) assert.match(text(n).if, /steps\.abgleich\.outputs\.offen == 'ja'/, n)
  assert.match(text('Befund melden').if, /failure\(\)/)
  assert.match(wf.jobs.einspielen.env.CLOUDFLARE_API_TOKEN, /secrets\.CLOUDFLARE_API_TOKEN/)
  assert.equal(wf.jobs.einspielen.env.CI, 'true')
  assert.ok(text('Befund melden').env.LAUF_TOKEN)
  assert.doesNotMatch(readFileSync(join(wurzel, '.github', 'workflows', 'd1-migrationen.yml'), 'utf8'), /wrangler deploy/)
})
