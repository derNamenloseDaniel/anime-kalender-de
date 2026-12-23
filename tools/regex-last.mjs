#!/usr/bin/env node
/**
 * **Regex-Last-Wächter** (16.12.2026, Skill `performance-zuerst`, Fall 1b): `/\s+[-–—]\s+(?:Staffel|Season)\s+\d+/i` in `extension/prime-seitentitel.js`
 * brauchte auf 50 000 Leerzeichen ohne Treffer 1,9 s je Aufruf (quadratisch durch Rückverfolgung). Am Diff war das nicht zu sehen.
 *
 * Findet jedes Regex-Literal und jedes `new RegExp("fest")` in `extension/*.js`, `web/src` und `shared` (ohne Tests) und wirft es gegen feindliche Eingaben:
 * lange Blöcke aus Leerraum, Wiederholungen des ersten/letzten Musterzeichens und gängiger Zeichen, jeweils rein, mit Schwanz und mit Kopf (Varianten ohne Treffer).
 * Stufe 1: 50 000 Zeichen, Grenze 200 ms je Aufruf. Stufe 2 (nur wenn Stufe 1 über 2 ms brauchte, also nicht eindeutig linear war): 1 000 000 Zeichen, Grenze 1 s.
 * Eine Überschreitung zählt erst, wenn sie sich bestätigt (20.12.2026, PR 7627: `/tv|show|serie|season/i`, eine einfache Alternation, riss im CI einmal 200 ms durch eine Pause): dieselbe Eingabe wird bis zu zweimal nachgemessen,
 * gemeldet wird nur, wenn alle drei Messungen über der Grenze liegen; die nicht bestätigten zählt und druckt der Lauf („Ausreißer nachgemessen“). Nachgemessen wird nur bei Überschreitung.
 * Überschreiter melden Datei:Zeile. Bestand mit Begründung: `tools/regex-last-bekannt.json` (Schlüssel Datei + Musterquelle); ein Eintrag, der nicht mehr überschreitet, ist rot.
 *
 * Aufruf: `node tools/regex-last.mjs [--dateien a.js b.ts …] [--json]` (ohne `--dateien`: alle). Exit 1 bei neuem Überschreiter oder veraltetem Bestandseintrag.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'
import { createRequire } from 'node:module'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')
const ts = createRequire(join(wurzel, 'package.json'))('typescript')

export const STUFE1 = { laenge: 50_000, grenzeMs: 200 }
export const STUFE2 = { laenge: 1_000_000, grenzeMs: 1000, ab: 2 }
export const NACHMESSUNGEN = 2
export const BEKANNT_DATEI = 'tools/regex-last-bekannt.json'

const ENDUNGEN = /\.(?:js|mjs|cjs|ts|tsx)$/
const TESTDATEI = /\.(?:test|spec)\.[cm]?[jt]sx?$|(?:^|\/)__tests__\//

/** Alle zu prüfenden Quelldateien (relativ zur Wurzel): Erweiterung (flach), web/src und shared (rekursiv), ohne Tests und .d.ts. */
export function quellDateien(basis = wurzel) {
  const aus = []
  const gehe = (ordner, tief) => {
    if (!existsSync(join(basis, ordner))) return
    for (const e of readdirSync(join(basis, ordner), { withFileTypes: true })) {
      const rel = `${ordner}/${e.name}`
      if (e.isDirectory()) { if (tief && e.name !== 'node_modules') gehe(rel, true) } else if (zuPruefen(rel)) aus.push(rel)
    }
  }
  gehe('extension', false)
  gehe('web/src', true)
  gehe('shared', true)
  return aus.sort()
}

/** Gehört die Datei in den Prüfumfang? Wird auch für geänderte Dateien der Vorprüfung gebraucht. */
export function zuPruefen(rel) {
  if (!ENDUNGEN.test(rel) || /\.d\.[cm]?ts$/.test(rel) || TESTDATEI.test(rel)) return false
  return /^extension\/[^/]+\.js$/.test(rel) || rel.startsWith('web/src/') || rel.startsWith('shared/')
}

/** Regex-Literale und `new RegExp("fest", "flags")` samt Zeile. Dynamische Muster (keine Zeichenkette) fallen aus. */
export function regexFunde(text, datei) {
  const art = /\.tsx$/.test(datei) ? ts.ScriptKind.TSX : /\.ts$/.test(datei) ? ts.ScriptKind.TS : ts.ScriptKind.JS
  const quelle = ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true, art)
  const funde = []
  const zeile = (n) => quelle.getLineAndCharacterOfPosition(n.getStart(quelle)).line + 1
  const besuche = (n) => {
    if (n.kind === ts.SyntaxKind.RegularExpressionLiteral) {
      const t = n.getText(quelle)
      const i = t.lastIndexOf('/')
      funde.push({ datei, zeile: zeile(n), muster: t.slice(1, i), flags: t.slice(i + 1) })
    } else if ((ts.isNewExpression(n) || ts.isCallExpression(n)) && n.expression.getText(quelle) === 'RegExp' && n.arguments?.length) {
      const [a, f] = n.arguments
      if (ts.isStringLiteralLike(a) && (!f || ts.isStringLiteralLike(f))) funde.push({ datei, zeile: zeile(n), muster: a.text, flags: f?.text ?? '' })
    }
    ts.forEachChild(n, besuche)
  }
  besuche(quelle)
  return funde
}

/** Feindliche Eingaben der Länge n: gängige Füllzeichen und die Randzeichen des Musters, je rein, mit Schwanz und mit Kopf. */
export function feindlicheEingaben(muster, n) {
  const roh = muster.replace(/\\./g, '').replace(/[^\p{L}\p{N}\s–—-]/gu, '')
  const zeichen = new Set([' ', '\n', '\t', 'a', '0', '-', '–', '.', ',', '/'])
  if (roh.length) { zeichen.add(roh[0]); zeichen.add(roh[roh.length - 1]) }
  const eingaben = []
  for (const z of zeichen) {
    const block = z.repeat(n)
    eingaben.push(block, `${block}!`, `!${block}`)
  }
  eingaben.push('\t '.repeat(n / 2) + '!', ' a'.repeat(n / 2) + '!', '- '.repeat(n / 2) + 'x')
  return eingaben
}

/** Ein Kontext und ein Skript für alle Messungen (ein neuer Kontext je Aufruf kostete ~1 ms, bei 15 000 Aufrufen einen großen Teil der Laufzeit). */
const kasten = vm.createContext({ re: null, s: '' })
const skript = new vm.Script('re.test(s)')

/** Eine Eingabe gegen das Muster mit harter Zeitgrenze; liefert Millisekunden oder `Infinity` bei Überschreitung. */
function messe(re, text, grenzeMs) {
  const t0 = process.hrtime.bigint()
  try {
    re.lastIndex = 0
    kasten.re = re
    kasten.s = text
    skript.runInContext(kasten, { timeout: grenzeMs })
  } catch (fehler) {
    if (fehler?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT') return Infinity
    throw fehler
  }
  return Number(process.hrtime.bigint() - t0) / 1e6
}

/**
 * Misst eine Eingabe; liegt sie über der Grenze, bis zu `NACHMESSUNGEN`-mal nach. Bestätigt (alle Messungen über der Grenze): liefert den ersten Wert;
 * sonst den ersten Wert unter der Grenze und zählt einen Ausreißer in `zaehler.ausreisser`.
 */
function messeBestaetigt(messfunktion, re, text, grenzeMs, zaehler) {
  const erst = messfunktion(re, text, grenzeMs)
  if (erst <= grenzeMs) return erst
  for (let i = 0; i < NACHMESSUNGEN; i++) {
    const nochmal = messfunktion(re, text, grenzeMs)
    if (nochmal <= grenzeMs) { zaehler.ausreisser++; return nochmal }
  }
  return erst
}

/**
 * Prüft ein Muster in beiden Stufen; liefert `{ laenge, ms, eingabe }` bei bestätigter Überschreitung, sonst `null`.
 * Optional: `messfunktion` (Test ohne echte Zeit) und `zaehler` (`{ ausreisser }`, wird hochgezählt).
 */
export function pruefeMuster(muster, flags, stufen = [STUFE1, STUFE2], { messfunktion = messe, zaehler = { ausreisser: 0 } } = {}) {
  let re
  try { re = new RegExp(muster, flags) } catch (fehler) { console.warn(`regex-last: Ausdruck nicht prüfbar (/${muster}/${flags}): ${fehler.message}`); return null }
  let spitze = 0
  for (const [i, s] of stufen.entries()) {
    if (i > 0 && spitze <= s.ab) return null
    spitze = 0
    for (const text of feindlicheEingaben(muster, s.laenge)) {
      const ms = messeBestaetigt(messfunktion, re, text, s.grenzeMs, zaehler)
      if (ms > s.grenzeMs) return { laenge: s.laenge, ms: ms === Infinity ? `> ${s.grenzeMs}` : Math.round(ms), eingabe: text.slice(0, 3) === text.slice(0, 1).repeat(3) ? `${JSON.stringify(text[0])} × ${s.laenge}` : 'gemischt' }
      spitze = Math.max(spitze, ms)
    }
  }
  return null
}

/** Schlüssel eines Bestandseintrags. */
const schluessel = (datei, muster) => `${datei}\u0000${muster}`

/** Text der Datei; null, wenn sie zwischen Auflisten und Lesen verschwunden ist (paralleler Lauf, im Diff gelöscht). Andere Fehler bleiben laut. */
function liesOderNull(pfad) {
  try {
    return readFileSync(pfad, 'utf8')
  } catch (e) {
    if (e.code !== 'ENOENT') throw e
    console.warn(`regex-last: ${pfad} ist verschwunden, übersprungen`)
    return null
  }
}

/** Prüft die Dateien; `texte` (datei → Inhalt) für Tests, sonst von der Platte. Liefert Überschreiter, neue Überschreiter und veraltete Bestandseinträge. */
export function pruefeDateien(dateien, { bekannt = [], texte = null, basis = wurzel, stufen, messfunktion } = {}) {
  const funde = []
  const zaehler = { ausreisser: 0 }
  let gesehen = 0
  const mustergeprueft = new Map()
  const geprueftDateien = new Set()
  for (const d of dateien) {
    const text = texte ? texte[d] : liesOderNull(join(basis, d))
    if (text === null) continue
    geprueftDateien.add(d)
    for (const f of regexFunde(text, d)) {
      gesehen++
      const k = `${f.muster}\u0000${f.flags}`
      if (!mustergeprueft.has(k)) mustergeprueft.set(k, pruefeMuster(f.muster, f.flags, stufen, { messfunktion, zaehler }))
      const u = mustergeprueft.get(k)
      if (u) funde.push({ ...f, ...u })
    }
  }
  const bekanntSchluessel = new Map(bekannt.map((b) => [schluessel(b.datei, b.muster), b]))
  const neu = funde.filter((f) => !bekanntSchluessel.has(schluessel(f.datei, f.muster)))
  const genutzt = new Set(funde.map((f) => schluessel(f.datei, f.muster)))
  const veraltet = bekannt.filter((b) => geprueftDateien.has(b.datei) && !genutzt.has(schluessel(b.datei, b.muster)))
  return { gesehen, funde, neu, veraltet, ausreisser: zaehler.ausreisser }
}

export function leseBekannt(basis = wurzel) {
  const pfad = join(basis, BEKANNT_DATEI)
  return existsSync(pfad) ? JSON.parse(readFileSync(pfad, 'utf8')) : []
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const i = process.argv.indexOf('--dateien')
  const dateien = i > 0 ? process.argv.slice(i + 1).filter((a) => !a.startsWith('--')).map((p) => relative(wurzel, join(process.cwd(), p))).filter(zuPruefen) : quellDateien()
  const t0 = Date.now()
  const { gesehen, funde, neu, veraltet, ausreisser } = pruefeDateien(dateien, { bekannt: leseBekannt() })
  console.log(`regex-last: ${gesehen} Ausdrücke in ${dateien.length} Dateien, ${funde.length} über der Grenze (${neu.length} neu, ${funde.length - neu.length} im Bestand), ${Date.now() - t0} ms`)
  if (ausreisser) console.log(`regex-last: ${ausreisser} Ausreißer nachgemessen, nicht bestätigt`)
  for (const f of neu) console.error(`✖ ${f.datei}:${f.zeile}  /${f.muster}/${f.flags}  ${f.eingabe}: ${f.ms} ms bei ${f.laenge} Zeichen. Möglichst ohne Rückverfolgung bauen (Anker, kein \\s+ vor optionalem Rest, einmal teilen statt backtracken) oder mit Begründung in ${BEKANNT_DATEI}.`)
  for (const b of veraltet) console.error(`✖ Bestandseintrag veraltet (Ausdruck überschreitet nicht mehr oder ist weg): ${b.datei}  /${b.muster}/ in ${BEKANNT_DATEI} streichen.`)
  process.exit(neu.length || veraltet.length ? 1 : 0)
}
