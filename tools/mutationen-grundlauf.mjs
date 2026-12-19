#!/usr/bin/env node
/**
 * Grundlauf aller Mutantenlisten (N-741, 19.12.2026): je Liste unter tools/mutationen/ nur die `tests`-Befehle OHNE Mutation fahren.
 * Anlass: sechs Listen der Erweiterung hatten einen roten Grundlauf (der Test war schon ohne Mutation rot) und prüften damit nichts;
 * tools/mutationsprobe-pr.mjs fährt nur Listen, die ein PR ändert, und mutationsanker-alle prüft nur Anker.
 *
 * Handwerkzeug ohne Wächterwirkung; eine Ratsche kommt erst mit einem Aufrufer (Nachtlauf, Workflow-Änderung beim Dirigenten).
 * Das Werkzeug berichtet nur: Es endet mit Exit 0, auch bei roten Listen oder Zeitüberschreitungen; Exit 2 nur bei Aufruf- oder Lesefehlern.
 *
 * Aufruf: node tools/mutationen-grundlauf.mjs [--frist <sek>] [--parallel <n>] [--liste <datei>]… [--json <datei>]
 *   fährt alle Listen, druckt je rote Liste eine Zeile und die Summe (grün, rot, Zeitüberschreitung, ohne tests).
 *   --liste <datei> nur diese Liste(n) (Pfad oder Dateiname); sonst alle.
 *   --json <datei>  schreibt das Urteil je Liste als JSON.
 * Ein Befehl, der in mehreren Listen steht, läuft nur einmal. Befehle mit `claude` werden wie im Läufer ausgelassen, wenn `claude` im PATH fehlt.
 * Eine Zeitüberschreitung wird einmal allein (ohne Parallellast) wiederholt, bevor sie zählt.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { ausfuehrbareTests, brauchtClaude, claudeImPfad, laufTest } from './mutationslaeufer.mjs'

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

export function parseArgs(argv) {
  const opt = { frist: FRIST_SEK, parallel: PARALLEL, listen: [], json: null, fehler: null }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    const wert = () => argv[++i]
    if (a === '--frist') opt.frist = Number(wert())
    else if (a === '--parallel') opt.parallel = Number(wert())
    else if (a === '--liste') opt.listen.push(wert())
    else if (a === '--json') opt.json = wert()
    else opt.fehler = `unbekanntes Argument: ${a}`
  }
  if (!(opt.frist > 0) || !(opt.parallel >= 1)) opt.fehler = 'frist und parallel müssen positive Zahlen sein'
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

/** Exit 0 nach dem Bericht (auch bei roten Listen); Exit 2 nur bei Aufruf- oder Lesefehlern. */
export async function main(argv, wurzel = fileURLToPath(new URL('../', import.meta.url)), lauf = (b, frist) => laufTest(b, wurzel, frist)) {
  const opt = parseArgs(argv)
  if (opt.fehler) {
    console.error(`${opt.fehler}\nAufruf: mutationen-grundlauf.mjs [--frist <sek>] [--parallel <n>] [--liste <datei>]… [--json <datei>]`)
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
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(await main(process.argv.slice(2)))
