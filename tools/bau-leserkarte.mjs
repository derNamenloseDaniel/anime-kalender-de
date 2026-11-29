#!/usr/bin/env node
/**
 * Leserkarte des Vorstands: Welche Stellen des Baus lesen eine ausgelieferte Datei, bevor der Bau sie selbst schreibt (also den vorigen
 * Stand, nicht den Nachstand)? Die Sonde `tools/bau-leserkarte.cjs` zeichnet im Bauprozess jeden Zugriff auf; dieses Werkzeug fährt den Bau und wertet aus.
 * Sollte jede dieser Stellen über `pipeline/lib/vorstand.ts` laufen (`ladeVorstand`, `ladeVorstandVerzeichnis`); eine andere ist ein Fund.
 *
 * Aufruf: node tools/bau-leserkarte.mjs [Wurzel] [Ordner]    Vorgabe: cwd, `public/data`; baut mit `npx tsx pipeline/build.ts` unter der Sonde.
 *   node tools/bau-leserkarte.mjs --auswerten <log>          nur eine vorhandene Aufzeichnung auswerten
 * Der Bau schreibt in die Wurzel: nur in einem Wegwerf-Arbeitsbaum fahren (`tools/bau-vergleich.mjs` baut so), nie im Hauptordner.
 * Exit 0 = Karte gedruckt, 2 = Aufruf oder Bau gescheitert.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

/** Zugriffe, die vor dem ersten Schreiben derselben Datei lesen, je Datei und Aufrufer einmal, sortiert. */
export function vorstandLeser(zeilen) {
  const treffer = new Map()
  for (const z of zeilen) {
    if (!z.vorGeschrieben && z.art !== 'schreiben' && z.art !== 'umbenennen') treffer.set(`${z.pfad} ← ${z.wo} (${z.art})`, z)
  }
  return [...treffer.keys()].sort()
}

export function leseAufzeichnung(text) {
  return text.split('\n').filter(Boolean).map((z) => JSON.parse(z))
}

function main(argv) {
  const hier = dirname(fileURLToPath(import.meta.url))
  if (argv[0] === '--auswerten' && argv[1]) {
    if (!existsSync(argv[1])) return console.error(`Aufzeichnung fehlt: ${argv[1]}`) ?? 2
    for (const z of vorstandLeser(leseAufzeichnung(readFileSync(argv[1], 'utf8')))) console.log(z)
    return 0
  }
  const wurzel = argv[0] ?? process.cwd()
  const ordner = argv[1] ?? ['public', 'data'].join('/')
  const tmp = mkdtempSync(join(tmpdir(), 'leserkarte-'))
  const log = join(tmp, 'zugriffe.jsonl')
  try {
    const r = spawnSync(process.execPath, [join(wurzel, 'node_modules/tsx/dist/cli.mjs'), 'pipeline/build.ts'], {
      cwd: wurzel,
      env: { ...process.env, NODE_OPTIONS: `--require ${join(hier, 'bau-leserkarte.cjs')}`, BAU_LESERKARTE_LOG: log, BAU_LESERKARTE_ORDNER: ordner, BAU_LESERKARTE_WURZEL: wurzel },
      stdio: 'inherit',
      windowsHide: true,
      timeout: 30 * 60 * 1000,
    })
    if (r.status !== 0 || !existsSync(log)) return console.error(`Bau gescheitert (Exit ${r.status})`) ?? 2
    for (const z of vorstandLeser(leseAufzeichnung(readFileSync(log, 'utf8')))) console.log(z)
    return 0
  } finally {
    rmSync(tmp, { recursive: true, force: true })
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
