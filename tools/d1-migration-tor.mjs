#!/usr/bin/env node
/**
 * **Das Tor für D1-Migrationen in CI** (06.12.2026, Anlass: Daniel „e149 ja - permanent lösen“, E149 = Migration 067, ein `CREATE INDEX`).
 *
 * Bis dahin spielte der Dirigent Worker-Migrationen lokal ein und brauchte dafür jedes Mal Daniels „ja“ im Chat. Jetzt spielt
 * `.github/workflows/d1-migrationen.yml` **additive** Migrationen nach dem Merge auf `main` selbst ein; Prüfung und Freigabe liefen
 * vorher über PR, Prüfer und Zug. Dieses Skript ist die Urteilsstelle des Workflows (eine Grenze, ein Ort) — vier Tore:
 *
 *   1. `tor`      — jede offene Migration darf nur additive Befehle enthalten (Allowlist, alles andere rot).
 *   2. `abgleich` — die offene Liste von `wrangler d1 migrations list` muss genau die im Push neu hinzugekommenen Dateien sein;
 *                   eine schon gebuchte Datei, die der Push ändert oder löscht, ist rot.
 *   3. `budget`   — über der Hälfte des Gratis-Tageskontingents (Lesen oder Schreiben) wird nicht eingespielt.
 *   4. `leer`     — nach dem Einspielen muss die offene Liste leer sein.
 *
 * Dazu `pr`: dasselbe Tor in der PR-Kette für geänderte Dateien unter `worker/migrations/` (Begründung der Stufen: `docs/wissen/betrieb.md`,
 * „D1-Migrationen über CI“). **Fehlschläge sind immer laut:** nicht lesbare Eingaben (leerer Diff-Text, unbekanntes Listenformat,
 * fehlende Verbrauchszahlen, ungeschlossener String) enden rot, nie grün — ein Tor, das bei Unklarem öffnet, wäre keins.
 *
 * Aufruf: `node tools/d1-migration-tor.mjs tor <ordner> <offen.txt>` · `abgleich <diff.txt> <liste.txt> <offen.txt>` ·
 * `budget <verbrauch.txt>` · `leer <liste.txt>` · `pr`
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { KONTINGENT_GELESEN, KONTINGENT_GESCHRIEBEN } from './d1-verbrauch-bewertung.mjs'
import { ladeBasis } from './pr-basis.mjs'

/**
 * Anteil des Gratis-Tageskontingents, ab dem **nicht** eingespielt wird (strikt darüber). D1 bleibt Free, es gibt keine Paid-Stufe:
 * ein Index über eine große Tabelle schreibt je Zeile, und D1 nimmt bei aufgebrauchtem Kontingent keine Migration mehr an
 * (`betrieb.md`, 38.747 Schreibzeilen an einem Tag mit drei Migrationen). Die Hälfte lässt der Meldungs-Route und dem Cron ihren Rest.
 */
export const BUDGET_ANTEIL = 0.5
export const GRENZE_BUDGET_GELESEN = KONTINGENT_GELESEN * BUDGET_ANTEIL
export const GRENZE_BUDGET_GESCHRIEBEN = KONTINGENT_GESCHRIEBEN * BUDGET_ANTEIL

const MIGRATIONEN = 'worker/migrations/'
const NAME = String.raw`("[^"]*"|\[[^\]]*\]|` + '`[^`]*`' + String.raw`|[^\s(]+)`

/** Erlaubte Befehlsformen (Allowlist). Alles, was hier nicht passt, ist nicht additiv. Auf dem Kopf des Befehls mit einfachen Leerzeichen. */
const ERLAUBT = [
  new RegExp(`^CREATE TABLE IF NOT EXISTS ${NAME}(?!\\s+AS\\b)(\\s|\\(|$)`, 'i'),
  new RegExp(`^CREATE (UNIQUE )?INDEX IF NOT EXISTS ${NAME}`, 'i'),
  new RegExp(`^ALTER TABLE ${NAME} ADD COLUMN ${NAME}`, 'i'),
]

/** Zerlegt SQL an `;` außerhalb von Strings, Bezeichnern und Kommentaren; Kommentare fallen weg. Ungeschlossenes wirft. */
export function zerlegeBefehle(sql) {
  const befehle = []
  let aktuell = ''
  let i = 0
  const ende = (muster, ab, was) => {
    const j = sql.indexOf(muster, ab)
    if (j < 0) throw new Error(`${was} nicht geschlossen`)
    return j
  }
  while (i < sql.length) {
    const c = sql[i]
    const zwei = sql.slice(i, i + 2)
    if (zwei === '--') {
      const j = sql.indexOf('\n', i)
      i = j < 0 ? sql.length : j
    } else if (zwei === '/*') {
      i = ende('*/', i + 2, 'Blockkommentar') + 2
      aktuell += ' '
    } else if (c === "'" || c === '"' || c === '`' || c === '[') {
      const zu = c === '[' ? ']' : c
      let j = i + 1
      for (;;) {
        j = ende(zu, j, c === "'" ? 'String' : 'Bezeichner')
        // Verdoppeltes Zeichen ist ein Escape (`''`, `""`), gilt nicht für `[…]`.
        if (c !== '[' && sql[j + 1] === zu) j += 2
        else break
      }
      aktuell += sql.slice(i, j + 1)
      i = j + 1
    } else if (c === ';') {
      befehle.push(aktuell)
      aktuell = ''
      i++
    } else {
      aktuell += c
      i++
    }
  }
  befehle.push(aktuell)
  return befehle.map((b) => b.replace(/\s+/g, ' ').trim()).filter(Boolean)
}

/** Kurzname des Befehls für die Meldung: „DROP INDEX“, „CREATE TABLE (ohne IF NOT EXISTS)“, „ALTER TABLE … RENAME“. */
export function befehlName(befehl) {
  const k = befehl.match(/^CREATE (?:UNIQUE )?(?:TEMP(?:ORARY)? )?(?:VIRTUAL )?(TABLE|INDEX|TRIGGER|VIEW)\b/i)
  if (k) {
    const art = k[1].toUpperCase()
    if (art === 'TRIGGER' || art === 'VIEW') return `CREATE ${art}`
    return `CREATE ${art}${/ IF NOT EXISTS /i.test(befehl) ? ' … (Form nicht erlaubt, z. B. AS SELECT)' : ' (ohne IF NOT EXISTS)'}`
  }
  const a = befehl.match(new RegExp(`^ALTER TABLE ${NAME} (\\w+)`, 'i'))
  if (a) return `ALTER TABLE … ${a[2].toUpperCase()}`
  const w = befehl.split(' ')
  return (/^DROP$/i.test(w[0]) ? w.slice(0, 2) : w.slice(0, 1)).join(' ').toUpperCase()
}

/** Prüft den Text einer Migration: `{ ok, fehler }`; je nicht erlaubtem Befehl eine Meldung, nicht lesbares SQL ist ebenfalls rot. */
export function pruefeMigration(name, sql) {
  let befehle
  try {
    befehle = zerlegeBefehle(sql)
  } catch (fehler) {
    return { ok: false, fehler: [`Migration ${name} nicht lesbar: ${fehler.message} — Daniel spielt sie ein (E-Zeile)`] }
  }
  const fehler = []
  for (const b of befehle) {
    if (!ERLAUBT.some((m) => m.test(b))) fehler.push(`Migration ${name} nicht additiv: ${befehlName(b)} — Daniel spielt sie ein (E-Zeile)`)
  }
  const einmalig = [...new Set(fehler)]
  return { ok: einmalig.length === 0, fehler: einmalig }
}

/** Dateiname ohne Ordner; nur `.sql` unter `worker/migrations/` zählt. */
const migrationsName = (pfad) => (pfad.startsWith(MIGRATIONEN) && /^[^/]+\.sql$/.test(pfad.slice(MIGRATIONEN.length)) ? pfad.slice(MIGRATIONEN.length) : null)

/** `git diff --name-status --no-renames`: `neu` = hinzugefügt (A), `geaendert` = alles andere (M, D, T …) mit Status. Leerer Text ist gültig (kein Unterschied). */
export function parseNameStatus(text) {
  const neu = []
  const geaendert = []
  for (const zeile of text.split('\n').filter(Boolean)) {
    const [status, pfad] = zeile.split('\t')
    const name = pfad && migrationsName(pfad)
    if (!name) continue
    if (status === 'A') neu.push(name)
    else geaendert.push({ name, status })
  }
  return { neu, geaendert }
}

const KEINE_OFFENEN = /No migrations to apply/i

/** Liest die Ausgabe von `wrangler d1 migrations list`: Namen der offenen Migrationen; unbekanntes Format wirft (nie stillschweigend „leer“). */
export function parseOffen(text) {
  const namen = [...text.matchAll(/(?:^|[\s│|])(\d+[\w.-]*\.sql)(?=[\s│|]|$)/gm)].map((m) => m[1])
  if (namen.length) return [...new Set(namen)]
  if (KEINE_OFFENEN.test(text)) return []
  throw new Error('Ausgabe von `migrations list` nicht lesbar (weder offene Dateien noch „No migrations to apply“)')
}

/** Abgleich: die offene Liste muss in den neu hinzugekommenen Dateien aufgehen, und keine gebuchte Datei darf sich ändern. */
export function gleicheAb({ offen, neu, geaendert }) {
  const fehler = []
  for (const g of geaendert) {
    fehler.push(`Schon gebuchte Migration ${g.name} im Push geändert oder entfernt (Status ${g.status}) — Daniel prüft (E-Zeile)`)
  }
  const fremd = offen.filter((n) => !neu.includes(n))
  if (fremd.length) {
    fehler.push(`Offen, aber nicht im Push neu hinzugekommen: ${fremd.join(', ')} — Daniel spielt sie ein (E-Zeile)`)
  }
  return { ok: fehler.length === 0, fehler, offen }
}

const zahl = (s) => Number(String(s).replace(/\D/g, ''))

/** Liest Gelesen/Geschrieben aus der Ausgabe von `d1-verbrauch.mjs` (Zeilen „… N gelesene Zeilen“, „Geschriebene Zeilen der …: N“). */
export function leseVerbrauch(text) {
  const g = text.match(/^D1-Verbrauch der .*: ([\d.,\s  ]+) gelesene Zeilen/m)
  const s = text.match(/^Geschriebene Zeilen der .*: ([\d.,\s  ]+)$/m)
  if (!g || !s) return null
  return { gelesen: zahl(g[1]), geschrieben: zahl(s[1]) }
}

/** Budget-Tor: über der Hälfte des Tageskontingents bei Lesen oder Schreiben → nicht einspielen. Ohne Zahlen rot (nicht messbar = nicht einspielen). */
export function bewerteBudget(text) {
  const v = leseVerbrauch(text)
  if (!v) return { ok: false, fehler: ['D1-Verbrauch nicht messbar (keine Zahlen in der Ausgabe von d1-verbrauch.mjs) — Migration nicht eingespielt, Daniel prüft (E-Zeile)'] }
  const fehler = []
  const de = (n) => n.toLocaleString('de-DE')
  if (v.gelesen > GRENZE_BUDGET_GELESEN) fehler.push(`D1-Tagesbudget: ${de(v.gelesen)} gelesene Zeilen, über ${BUDGET_ANTEIL * 100} % von ${de(KONTINGENT_GELESEN)} — Migration nicht eingespielt`)
  if (v.geschrieben > GRENZE_BUDGET_GESCHRIEBEN) fehler.push(`D1-Tagesbudget: ${de(v.geschrieben)} geschriebene Zeilen, über ${BUDGET_ANTEIL * 100} % von ${de(KONTINGENT_GESCHRIEBEN)} — Migration nicht eingespielt`)
  return { ok: fehler.length === 0, fehler, ...v }
}

/** Nachprüfung: nach dem Einspielen darf nichts mehr offen sein. */
export function pruefeLeer(text) {
  const offen = parseOffen(text)
  return offen.length ? { ok: false, fehler: [`Nach dem Einspielen noch offen: ${offen.join(', ')}`] } : { ok: true, fehler: [] }
}

/** PR-Kette: gebuchte Dateien ändern/löschen = rot; neue nicht additive Datei = Warnung (der Workflow spielt sie nicht ein, Daniel schon). */
export function bewertePr({ neu, geaendert }, lies) {
  const fehler = geaendert.map((g) => `Schon gebuchte Migration ${g.name} geändert oder entfernt (Status ${g.status}): Der Workflow bricht darauf ab. Änderung als neue Migration schreiben`)
  const warnungen = []
  for (const name of neu) {
    const r = pruefeMigration(name, lies(name))
    warnungen.push(...r.fehler.map((f) => f.replace(/ — Daniel spielt sie ein \(E-Zeile\)$/, ' — der Workflow spielt sie nicht ein, Daniel spielt sie ein (E-Zeile)')))
  }
  return { ok: fehler.length === 0, fehler, warnungen }
}

const zeilen = (pfad) => readFileSync(pfad, 'utf8').split('\n').map((z) => z.trim()).filter(Boolean)

/** Gibt Meldungen als GitHub-Anmerkung aus; Rückgabe: Exit-Code. */
function melde({ ok, fehler, warnungen = [] }) {
  for (const w of warnungen) console.log(`::warning::${w}`)
  for (const f of fehler) console.log(`::error::${f}`)
  return ok ? 0 : 1
}

function befehlTor(ordner, offenDatei) {
  const alle = { ok: true, fehler: [] }
  for (const name of zeilen(offenDatei)) {
    const r = pruefeMigration(name, readFileSync(join(ordner, basename(name)), 'utf8'))
    alle.ok &&= r.ok
    alle.fehler.push(...r.fehler)
  }
  if (alle.ok) console.log('Tor: alle offenen Migrationen sind additiv.')
  return melde(alle)
}

function befehlAbgleich(diffDatei, listeDatei, offenDatei) {
  const { neu, geaendert } = parseNameStatus(readFileSync(diffDatei, 'utf8'))
  const r = gleicheAb({ offen: parseOffen(readFileSync(listeDatei, 'utf8')), neu, geaendert })
  writeFileSync(offenDatei, r.ok ? r.offen.map((n) => `${n}\n`).join('') : '')
  if (r.ok) console.log(r.offen.length ? `Abgleich: offen = neu im Push: ${r.offen.join(', ')}` : 'Abgleich: keine offene Migration, nichts zu tun.')
  return melde(r)
}

function befehlPr() {
  if (process.env.GITHUB_EVENT_NAME !== 'pull_request') {
    console.log('d1-migration-tor pr: kein PR-Ereignis, übersprungen.')
    return 0
  }
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', windowsHide: true, timeout: 60_000, stdio: ['ignore', 'pipe', 'pipe'] })
  const diff = parseNameStatus(git('diff', '--name-status', '--no-renames', ladeBasis(git), 'HEAD', '--', MIGRATIONEN))
  return melde(bewertePr(diff, (name) => readFileSync(join(MIGRATIONEN, name), 'utf8')))
}

const BEFEHLE = {
  tor: (a) => befehlTor(a[0], a[1]),
  abgleich: (a) => befehlAbgleich(a[0], a[1], a[2]),
  budget: (a) => {
    const r = bewerteBudget(readFileSync(a[0], 'utf8'))
    if (r.ok) console.log(`Budget: ${r.gelesen.toLocaleString('de-DE')} gelesen, ${r.geschrieben.toLocaleString('de-DE')} geschrieben — unter ${BUDGET_ANTEIL * 100} % des Tageskontingents.`)
    return melde(r)
  },
  leer: (a) => melde(pruefeLeer(readFileSync(a[0], 'utf8'))),
  pr: () => befehlPr(),
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [befehl, ...rest] = process.argv.slice(2)
  try {
    if (!BEFEHLE[befehl]) throw new Error(`Befehl unbekannt: ${befehl ?? '(keiner)'}`)
    process.exit(BEFEHLE[befehl](rest))
  } catch (fehler) {
    console.log(`::error::d1-migration-tor ${befehl ?? ''}: ${fehler.message}`)
    process.exit(1)
  }
}
