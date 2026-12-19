#!/usr/bin/env node
/**
 * Grundlauf aller Mutantenlisten (N-741, 19.12.2026): je Liste unter tools/mutationen/ nur die `tests`-Befehle OHNE Mutation fahren.
 * Anlass: sechs Listen der Erweiterung hatten einen roten Grundlauf (der Test war schon ohne Mutation rot) und prüften damit nichts;
 * tools/mutationsprobe-pr.mjs fährt nur Listen, die ein PR ändert, und mutationsanker-alle prüft nur Anker.
 *
 * Aufruf: node tools/mutationen-grundlauf.mjs [--pruefen] [--schreiben] [--basis <ref>] [--frist <sek>] [--parallel <n>] [--liste <datei>]… [--json <datei>]
 *   ohne Schalter   fährt alle Listen, druckt je rote Liste eine Zeile und die Summe; Exit 1 bei einer roten Liste oder Zeitüberschreitung.
 *   --pruefen       Ratsche: Exit 1 nur, wenn eine Liste MEHR rote Befehle (oder Zeitüberschreitungen) hat als tools/mutationen-grundlauf-grenze.json
 *                   erlaubt. Eine Grenze ohne Befund (grün gewordene Liste) wird nur als Hinweis „STREICHEN“ gemeldet, kein Fehler. Die Grenze darf nur sinken.
 *   --schreiben     schreibt die Grenzdatei aus dem Ist-Stand, verweigert aber jeden Eintrag, der gegenüber der bisherigen Grenze steigt.
 *   --basis <ref>   (mit --pruefen) vergleicht die Grenzdatei mit der auf <ref>; jeder höhere oder neue Eintrag ist ein Fehler.
 *   --liste <datei> nur diese Liste(n) (Pfad oder Dateiname); sonst alle.
 * Ein Befehl, der in mehreren Listen steht, läuft nur einmal. Befehle mit `claude` werden wie im Läufer ausgelassen, wenn `claude` im PATH fehlt.
 * Eine Zeitüberschreitung wird einmal allein (ohne Parallellast) wiederholt, bevor sie zählt. Exit 2: Aufruf- oder Lesefehler.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ausfuehrbareTests, brauchtClaude, claudeImPfad, laufTest } from './mutationslaeufer.mjs'

export const GRENZE_PFAD = 'tools/mutationen-grundlauf-grenze.json'
export const LISTEN_ORDNER = 'tools/mutationen'
export const FRIST_SEK = 60
export const PARALLEL = 4

/** Befehle einer Liste: die `tests` aller Mutanten (auch der Kontrolle), ohne Dopplung; `ausgelassen` zählt claude-Befehle ohne claude im PATH. */
export function befehleDerListe(text, hatClaude) {
  const liste = JSON.parse(text.replace(/^﻿/, ''))
  if (!Array.isArray(liste)) throw new Error('Mutantenliste ist kein Array')
  const alle = [...new Set(liste.flatMap((m) => ausfuehrbareTests(Array.isArray(m?.tests) ? m.tests : [])))]
  const befehle = hatClaude ? alle : alle.filter((t) => !brauchtClaude(t))
  return { befehle, ausgelassen: alle.length - befehle.length, ohneTests: alle.length === 0 }
}

/** Urteil eines Laufs: grün, rot oder Zeitüberschreitung. */
export const status = (r) => (r.gruen ? 'gruen' : r.abgelaufen ? 'zeit' : 'rot')

/** Fährt jeden Befehl einmal (höchstens `parallel` gleichzeitig); Zeitüberschreitungen danach einzeln noch einmal. Ergebnis: Map befehl -> { status, code, ausgabe }. */
export async function fahreBefehle(befehle, lauf, parallel = PARALLEL, fortschritt = () => {}) {
  const ergebnis = new Map()
  const einzigartig = [...new Set(befehle)]
  let naechster = 0
  const arbeiter = async () => {
    while (naechster < einzigartig.length) {
      const b = einzigartig[naechster++]
      const r = await lauf(b)
      ergebnis.set(b, { status: status(r), code: r.code, ausgabe: r.ausgabe ?? '' })
      fortschritt(ergebnis.size, einzigartig.length)
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(parallel, einzigartig.length)) }, arbeiter))
  for (const b of einzigartig) {
    if (ergebnis.get(b).status !== 'zeit') continue
    const r = await lauf(b)
    ergebnis.set(b, { status: status(r), code: r.code, ausgabe: r.ausgabe ?? '' })
  }
  return ergebnis
}

/** Je Liste { gruen, rot, zeit, ausgelassen, ohneTests, rote: [Befehle], zeitlimit: [Befehle] } aus den Befehlen der Listen und den Ergebnissen. */
export function urteilJeListe(listen, ergebnis) {
  const aus = {}
  for (const [name, l] of Object.entries(listen)) {
    const rote = l.befehle.filter((b) => ergebnis.get(b)?.status === 'rot')
    const zeitlimit = l.befehle.filter((b) => ergebnis.get(b)?.status === 'zeit')
    aus[name] = { gruen: l.befehle.length - rote.length - zeitlimit.length, rot: rote.length, zeit: zeitlimit.length, ausgelassen: l.ausgelassen, ohneTests: l.ohneTests, rote, zeitlimit }
  }
  return aus
}

/** Grenze aus dem Urteil: je Klasse nur Listen mit Befund, Wert = Zahl der Befehle. */
export function grenzeAusUrteil(urteil) {
  const klasse = (feld) => Object.fromEntries(Object.entries(urteil).filter(([, u]) => u[feld] > 0).sort(([a], [b]) => (a < b ? -1 : 1)).map(([n, u]) => [n, u[feld]]))
  return { rot: klasse('rot'), zeit: klasse('zeit') }
}

/** Ratsche: { zuviel: Listen über ihrer Grenze (oder neu), streichen: Grenzen ohne Befund oder über dem Ist }. */
export function vergleicheMitGrenze(urteil, grenze) {
  const zuviel = []
  const streichen = []
  for (const feld of ['rot', 'zeit']) {
    const erlaubt = grenze[feld] ?? {}
    for (const [name, u] of Object.entries(urteil)) {
      if (u[feld] > (erlaubt[name] ?? 0)) zuviel.push({ liste: name, klasse: feld, ist: u[feld], erlaubt: erlaubt[name] ?? 0 })
    }
    for (const [name, n] of Object.entries(erlaubt)) {
      const ist = urteil[name]?.[feld]
      if (ist === undefined) streichen.push({ liste: name, klasse: feld, ist: 0, erlaubt: n, grund: 'Liste fehlt' })
      else if (ist < n) streichen.push({ liste: name, klasse: feld, ist, erlaubt: n, grund: ist === 0 ? 'Befund weg' : 'Befund kleiner' })
    }
  }
  return { zuviel, streichen }
}

/** Steigt ein Eintrag der neuen Grenze gegenüber der alten (oder ist neu)? Liefert die Verstöße als Zeilen. */
export function steigendeEintraege(neu, alt, felder = ['rot', 'zeit']) {
  const aus = []
  for (const feld of felder) {
    for (const [name, n] of Object.entries(neu[feld] ?? {})) {
      const vorher = (alt?.[feld] ?? {})[name]
      if (vorher === undefined || n > vorher) aus.push(`${feld} ${name}: ${vorher ?? 'neu'} -> ${n}`)
    }
  }
  return aus
}

const alsGrenze = (text) => {
  const g = JSON.parse(text)
  return { rot: g.rot ?? {}, zeit: g.zeit ?? {} }
}

// Fehlende Datei = leere Grenze; kaputtes JSON wirft (kein stilles Leer).
const leseGrenze = (pfad) => (existsSync(pfad) ? alsGrenze(readFileSync(pfad, 'utf8')) : { rot: {}, zeit: {} })

const basisGrenze = (ref, wurzel) => {
  const r = spawnSync('git', ['show', `${ref}:${GRENZE_PFAD}`], { cwd: wurzel, encoding: 'utf8', timeout: 60000, windowsHide: true })
  return r.status === 0 ? alsGrenze(r.stdout) : null
}

export function parseArgs(argv) {
  const opt = { pruefen: false, schreiben: false, basis: null, frist: FRIST_SEK, parallel: PARALLEL, listen: [], json: null, fehler: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const wert = () => argv[++i]
    if (a === '--pruefen') opt.pruefen = true
    else if (a === '--schreiben') opt.schreiben = true
    else if (a === '--basis') opt.basis = wert()
    else if (a === '--frist') opt.frist = Number(wert())
    else if (a === '--parallel') opt.parallel = Number(wert())
    else if (a === '--liste') opt.listen.push(wert())
    else if (a === '--json') opt.json = wert()
    else opt.fehler = `unbekanntes Argument: ${a}`
  }
  if (!(opt.frist > 0) || !(opt.parallel >= 1)) opt.fehler = 'frist und parallel müssen positive Zahlen sein'
  if (opt.basis && !opt.pruefen) opt.fehler = '--basis gilt nur mit --pruefen'
  return opt
}

function sammleListen(wurzel, opt, hatClaude) {
  const ordner = join(wurzel, LISTEN_ORDNER)
  const gewollt = new Set(opt.listen.map((l) => basename(l)))
  const dateien = readdirSync(ordner).filter((f) => f.endsWith('.json') && (gewollt.size === 0 || gewollt.has(f))).sort((a, b) => (a < b ? -1 : 1))
  const listen = {}
  for (const f of dateien) listen[f] = befehleDerListe(readFileSync(join(ordner, f), 'utf8'), hatClaude)
  return listen
}

const kurz = (s) => s.replace(/\s+/g, ' ').trim().slice(-160)

function druckeBefunde(urteil, ergebnis) {
  for (const [name, u] of Object.entries(urteil)) {
    if (u.rot + u.zeit === 0) continue
    console.log(`${u.rot > 0 ? 'ROT' : 'ZEIT'} ${name}: ${u.rot} rot, ${u.zeit} Zeitüberschreitung, ${u.gruen} grün`)
    for (const b of u.rote) console.log(`    rot (Exit ${ergebnis.get(b).code}): ${b} | ${kurz(ergebnis.get(b).ausgabe)}`)
    for (const b of u.zeitlimit) console.log(`    Zeit: ${b}`)
  }
}

function summe(urteil, befehle, dauerSek) {
  const w = Object.values(urteil)
  const zahl = (f) => w.filter(f).length
  return `${w.length} Listen, ${befehle} verschiedene Befehle in ${dauerSek} s: ${zahl((u) => u.rot + u.zeit === 0 && !u.ohneTests)} grün, ${zahl((u) => u.rot > 0)} rot, ${zahl((u) => u.zeit > 0)} mit Zeitüberschreitung, ${zahl((u) => u.ohneTests)} ohne tests (nicht gefahren)`
}

/** Ratsche und Schreiben nach dem Lauf; Exit-Code. */
export function bewerte(urteil, opt, wurzel, ausgabe = console.log) {
  const pfad = join(wurzel, GRENZE_PFAD)
  const alt = leseGrenze(pfad)
  if (opt.schreiben) {
    const neu = grenzeAusUrteil(urteil)
    const steigt = steigendeEintraege(neu, alt, ['rot'])
    if (steigt.length > 0 && Object.keys(alt.rot).length + Object.keys(alt.zeit).length > 0) {
      ausgabe(`Grenze steigt, nicht geschrieben (nur sinkend erlaubt):\n${steigt.map((s) => `  ${s}`).join('\n')}`)
      return 1
    }
    writeFileSync(pfad, `${JSON.stringify(neu, null, 2)}\n`)
    ausgabe(`Grenze geschrieben: ${Object.keys(neu.rot).length} rote Listen, ${Object.keys(neu.zeit).length} mit Zeitüberschreitung`)
    return 0
  }
  if (!opt.pruefen) return Object.values(urteil).some((u) => u.rot + u.zeit > 0) ? 1 : 0
  const { zuviel, streichen } = vergleicheMitGrenze(urteil, alt)
  const teilLauf = opt.listen.length > 0
  const offen = teilLauf ? streichen.filter((s) => s.grund !== 'Liste fehlt') : streichen
  for (const z of zuviel) ausgabe(`${z.klasse === 'rot' ? 'ZUVIEL' : 'Hinweis ZEIT (kein Fehler, Last kann schuld sein)'} ${z.liste}: ${z.ist} ${z.klasse === 'rot' ? 'rote Befehle' : 'Zeitüberschreitungen'}, erlaubt ${z.erlaubt} (Grundlauf rot: die Liste prüft nichts)`)
  for (const s of offen) ausgabe(`Hinweis STREICHEN ${s.liste}: ${s.klasse} ${s.erlaubt} -> ${s.ist} (${s.grund}); Grenze bei nächster Gelegenheit mit --schreiben senken (kein Fehler: die Umgebung kann abweichen, z. B. ohne Chromium)`)
  let basisFehler = 0
  if (opt.basis) {
    const basis = basisGrenze(opt.basis, wurzel)
    if (basis) for (const s of steigendeEintraege(alt, basis, ['rot'])) (basisFehler++, ausgabe(`GRENZE GEWACHSEN gegenüber ${opt.basis}: ${s}`))
    else ausgabe(`Hinweis: keine Grenzdatei auf ${opt.basis}, kein Basisvergleich`)
  }
  return zuviel.filter((z) => z.klasse === 'rot').length + basisFehler > 0 ? 1 : 0
}

export async function main(argv, wurzel = fileURLToPath(new URL('../', import.meta.url)), lauf = (b, frist) => laufTest(b, wurzel, frist)) {
  const opt = parseArgs(argv)
  if (opt.fehler) {
    console.error(`${opt.fehler}\nAufruf: mutationen-grundlauf.mjs [--pruefen] [--schreiben] [--basis <ref>] [--frist <sek>] [--parallel <n>] [--liste <datei>]… [--json <datei>]`)
    return 2
  }
  let listen
  try {
    listen = sammleListen(wurzel, opt, claudeImPfad())
  } catch (e) {
    console.error(`Liste nicht lesbar: ${e instanceof Error ? e.message : e}`)
    return 2
  }
  const befehle = [...new Set(Object.values(listen).flatMap((l) => l.befehle))]
  const beginn = Date.now()
  const ergebnis = await fahreBefehle(befehle, (b) => lauf(b, opt.frist), opt.parallel)
  const urteil = urteilJeListe(listen, ergebnis)
  druckeBefunde(urteil, ergebnis)
  console.log(summe(urteil, befehle.length, Math.round((Date.now() - beginn) / 1000)))
  if (opt.json) writeFileSync(opt.json, `${JSON.stringify(urteil, null, 2)}\n`)
  return bewerte(urteil, opt, wurzel)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main(process.argv.slice(2)))
