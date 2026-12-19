#!/usr/bin/env node
/**
 * Ratsche „Detektiv-Regeln ohne Test“ (04.12.2026): Zählt die exportierten Regelfunktionen in `tools/daten-detektiv/regeln-*.ts`
 * (Funktionen, in deren Rumpf `regel('DD-nn', …)` aufgerufen wird), die keine Testdatei nennt. Als getestet gilt eine Regel, wenn
 * ihr Funktionsname ODER ihre Kennung `DD-nn` (als ganzes Wort) im Code einer Testdatei steht (`pipeline/check-*.ts|mjs`,
 * `*.test.*` unter tools/, web/src/, pipeline/, shared/), Kommentare zählen nicht. Anlass: fünf Bauer zählten die Regeln ohne Test
 * von Hand mit eigenem grep und kamen auf 19, 23 und andere Zahlen; hier wird die Zahl amtlich.
 * Die Zahl steht in `tools/detektiv-ungetestet-grenze.json` und darf nur sinken. Bewusste Grenze: „Name oder Kennung kommt als
 * Wort im Test-Code vor“ (auch in einem String) heißt getestet; ob der Test die Regel wirklich prüft, sieht nur der Prüfer.
 *
 * Aufruf (in check:logic):
 *   node tools/detektiv-ungetestet.mjs [wurzel]       prüfen (Exit 1 bei Wachstum gegen die Grenzdatei oder gegen die Basis im PR-Ereignis)
 *   node tools/detektiv-ungetestet.mjs --liste        die Regeln ohne Test zeigen (Zeile: Modul, Name, Kennung)
 *   node tools/detektiv-ungetestet.mjs --woher [Modul|Name|DD-nn]  je Regel Modul, Name, Kennung, Zustand (getestet | ungetestet) und bei
 *                                                     getestet die Testdateien (höchstens drei, dazu die Gesamtzahl)
 *   node tools/detektiv-ungetestet.mjs --festschreiben gesunkenen Wert übernehmen (erhöht nie); nur der Bestandsbau, nie ein PR
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'
import { ladeBasis } from './pr-basis.mjs'
import { mitMainFehlern, netzZeile, ratscheFehlerExit, wirksameGrenzen } from './ratsche-main.mjs'
import { istTestdatei, liesDateien, woherFilter } from './shared-ungetestet.mjs'
import { ohneKommentar } from './skript-aufrufer-wache.mjs'

export const GRENZE = 'tools/detektiv-ungetestet-grenze.json'
const REGELDATEI = /^tools\/daten-detektiv\/regeln-[^/]+\.ts$/
const KENNUNG = /^DD-\d+$/
export const istRegelDatei = (pfad) => REGELDATEI.test(pfad) && !/\.test\./.test(pfad)

const exportiert = (n) => n.modifiers?.some((m) => m.kind === ts.SyntaxKind.ExportKeyword) ?? false

/** Kennung `DD-nn` des ersten Aufrufs `regel('DD-nn', …)` im Teilbaum, sonst null. */
function kennungIn(knoten) {
  let id = null
  const besuche = (n) => {
    if (id) return
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'regel') {
      const a = n.arguments[0]
      if (a && ts.isStringLiteralLike(a) && KENNUNG.test(a.text)) id = a.text
    }
    ts.forEachChild(n, besuche)
  }
  besuche(knoten)
  return id
}

/** Exportierte Regelfunktionen einer Datei: [{ name, id }] (`export function`, `export const f = () =>`/`function`, Rumpf ruft `regel('DD-nn', …)`). */
export function regelFunktionen(pfad, text) {
  const quelle = ts.createSourceFile(pfad, text, ts.ScriptTarget.Latest, false)
  const liste = []
  for (const n of quelle.statements) {
    if (ts.isFunctionDeclaration(n) && n.name && n.body && exportiert(n)) {
      const id = kennungIn(n.body)
      if (id) liste.push({ name: n.name.text, id })
    }
    if (ts.isVariableStatement(n) && exportiert(n)) {
      for (const d of n.declarationList.declarations) {
        const i = d.initializer
        if (!ts.isIdentifier(d.name) || !i || !(ts.isArrowFunction(i) || ts.isFunctionExpression(i))) continue
        const id = kennungIn(i.body)
        if (id) liste.push({ name: d.name.text, id })
      }
    }
  }
  return liste
}

/** Je Testdatei: Pfad, Wörter und Kennungen `DD-nn` des Codes ohne Kommentare. */
function testCode(dateien) {
  const liste = []
  for (const [pfad, text] of dateien) {
    if (!istTestdatei(pfad)) continue
    const code = ohneKommentar(pfad, text)
    liste.push({
      pfad,
      woerter: new Set(code.match(/[\w$]+/g) ?? []),
      kennungen: new Set(code.match(/(?<![\w-])DD-\d+(?![\w-])/g) ?? []),
    })
  }
  return liste
}

/** Eine Zeile je Regel: { modul, name, id, art, tests } mit art getestet | ungetestet; `tests` = Testdateien, die Namen oder Kennung im Code tragen. */
export function bewerte(dateien) {
  const tests = testCode(dateien)
  const zeilen = []
  for (const [pfad, text] of dateien) {
    if (!istRegelDatei(pfad)) continue
    for (const { name, id } of regelFunktionen(pfad, text)) {
      const treffer = tests.filter((t) => t.woerter.has(name) || t.kennungen.has(id)).map((t) => t.pfad)
      zeilen.push({ modul: pfad, name, id, art: treffer.length ? 'getestet' : 'ungetestet', tests: treffer })
    }
  }
  return zeilen
}

/** Stand: { regeln, gesamt, ungetestet: [{ modul, name, id }] } aus `Map Pfad → Text`. */
export function messe(dateien) {
  const zeilen = bewerte(dateien)
  const ungetestet = zeilen.filter((z) => z.art === 'ungetestet').map(({ modul, name, id }) => ({ modul, name, id }))
  return { regeln: zeilen.length, gesamt: ungetestet.length, ungetestet }
}

const WOHER_MAX = 3

/** `--woher`-Zeilen: „Modul Name Kennung Zustand“, bei getestet „N Testdateien: …“ (höchstens drei genannt); Filter = Modulpfad, Name oder Kennung, leer = alle. */
export function woherZeilen(zeilen, filter = null) {
  return zeilen
    .filter((z) => !filter || z.modul === filter || z.name === filter || z.id === filter)
    .map((z) => {
      const kopf = `${z.modul} ${z.name} ${z.id} ${z.art}`
      if (z.art !== 'getestet') return kopf
      const mehr = z.tests.length > WOHER_MAX ? `, … (+${z.tests.length - WOHER_MAX})` : ''
      return `${kopf} ${z.tests.length} Testdateien: ${z.tests.slice(0, WOHER_MAX).join(', ')}${mehr}`
    })
}

/** Fehlertexte: Stand gegen die Grenzdatei und (falls vorhanden) gegen die Grenze der Basis; `neu` = gesunkene Grenze. */
export function gegenGrenze(stand, erlaubt, basis = null) {
  const fehler = []
  const neu = { ...erlaubt }
  const grenze = erlaubt.gesamt
  if (!Number.isInteger(grenze)) fehler.push(`${GRENZE}: „gesamt“ fehlt oder ist keine Zahl.`)
  else if (stand.gesamt > grenze) fehler.push(`Detektiv-Regeln ohne Test: ${stand.gesamt} statt höchstens ${grenze}: Test für die neue oder berührte Regel schreiben (Funktionsname oder Kennung DD-nn im Code eines Tests, nicht im Kommentar).`)
  else if (stand.gesamt < grenze) neu.gesamt = stand.gesamt
  if (basis && Number.isInteger(basis.gesamt) && grenze > basis.gesamt) fehler.push(`${GRENZE}: „gesamt“ ${grenze} ist höher als auf der Basis (${basis.gesamt}), die Grenze darf nur sinken.`)
  return { fehler, neu }
}

const FRIST_MS = 60000
const git = (args, cwd) => execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28, timeout: FRIST_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] })

/** Grenze auf der Basis (PR-Ereignis: `HEAD^1`, Fehler wirft); sonst null. Fehlt die Datei dort, null (neue Datei). */
export function basisGrenze(cwd, env = process.env) {
  if (env.GITHUB_EVENT_NAME !== 'pull_request') return null
  const sha = ladeBasis((...a) => git(a, cwd))
  if (!git(['ls-tree', '--name-only', sha, GRENZE], cwd).trim()) return null
  return JSON.parse(git(['show', `${sha}:${GRENZE}`], cwd))
}

function main(wurzel) {
  const dateien = liesDateien(wurzel)
  const stand = messe(dateien)
  if (stand.regeln === 0) {
    console.error('check:logic: 0 Regelfunktionen in tools/daten-detektiv/regeln-*.ts gefunden, der Wächter wäre blind.')
    return 1
  }
  const filter = woherFilter(process.argv)
  if (filter !== undefined) {
    const zeilen = woherZeilen(bewerte(dateien), filter)
    if (!zeilen.length) {
      console.error(`detektiv-ungetestet --woher: keine Regel zu „${filter}“ (Modulpfad, Funktionsname oder Kennung DD-nn).`)
      return 1
    }
    for (const z of zeilen) console.log(z)
    return 0
  }
  if (process.argv.includes('--liste')) {
    for (const u of stand.ungetestet) console.log(`${u.modul} ${u.name} ${u.id}`)
    return 0
  }
  const pfad = join(wurzel, GRENZE)
  const erlaubt = JSON.parse(readFileSync(pfad, 'utf8'))
  const festschreiben = process.argv.includes('--festschreiben')
  let basis = null
  let wirksam = erlaubt
  try {
    basis = festschreiben ? null : basisGrenze(wurzel)
    wirksam = festschreiben ? erlaubt : wirksameGrenzen(erlaubt, GRENZE, { cwd: wurzel })
  } catch (e) {
    console.error(e.netz ? netzZeile(e) : `check:logic: Basis nicht lesbar (${e.message.split('\n')[0]}): kein Urteil möglich.`)
    return ratscheFehlerExit(e)
  }
  const { fehler: eigene, neu } = gegenGrenze(stand, erlaubt, basis)
  // Der Stand zusätzlich gegen die wirksame Grenze (bei Basis zug das Minimum mit main, tools/ratsche-main.mjs).
  const fehler = mitMainFehlern(eigene, gegenGrenze(stand, wirksam).fehler)
  for (const f of fehler) console.error(`check:logic: ${f}`)
  if (fehler.length) return 1
  if (festschreiben) {
    writeFileSync(pfad, JSON.stringify(neu, null, 2) + '\n')
    console.log('Gesunkenen Wert übernommen.')
    return 0
  }
  const gesunken = JSON.stringify(neu) !== JSON.stringify(erlaubt)
  console.log(`detektiv-ungetestet: ${stand.gesamt} von ${stand.regeln} Detektiv-Regeln ohne Test, nur sinkend.${gesunken ? ' Gesunken: der nächste Bestandsbau übernimmt es, im PR nicht festschreiben.' : ''}`)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const wurzel = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--woher')
  process.exit(main(wurzel ?? join(dirname(fileURLToPath(import.meta.url)), '..')))
}
