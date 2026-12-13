/**
 * Zählwerkzeug „Workflow-Werkzeuge ohne Mutationsliste“ (N-354, 13.12.2026): ein festes Maß statt je Bauer eigenem
 * Skript (in einer Nacht kamen vier Zählungen auf 21, 25, 30, 34 und 45).
 *
 * Werkzeug = `tools/<name>.mjs` im Wurzelordner von `tools/` (keine Unterordner, kein `*.test.mjs`).
 * „Von einem Workflow aufgerufen“ gilt, wenn eines davon zutrifft; Kommentarzeilen (`#`) der Workflows zählen nie:
 *  1. Eine Datei unter `.github/workflows/*.yml|yaml` nennt `tools/<name>.mjs` als eigenes Wort (also `node tools/x.mjs`,
 *     `tsx tools/x.mjs`, `bash -c "… tools/x.mjs"`, auch in `env:` oder `with:`). Eine Nennung genügt, es wird nicht
 *     zwischen `run` und anderen Feldern unterschieden.
 *  2. Ein Workflow ruft `npm run <skript>` (auch `npm run-script`) auf und `scripts.<skript>` der Wurzel-`package.json`
 *     nennt das Werkzeug; nennt dieses Skript selbst `npm run <anderes>`, wird das mitverfolgt (Kreise sind abgefangen).
 * Nicht verfolgt: `npm run ${{ … }}` mit dynamischem Namen, `package.json` unter `worker/` oder `weiche-vercel/`, Listen wie
 * `tools/check-logic-liste.txt` (ein Werkzeug, das nur dort steht, läuft über check:logic, nicht über einen Aufruf im
 * Workflow), `.sh`-Dateien und Werkzeuge, die ein anderes Werkzeug startet.
 *
 * „Mutationsliste“ = eine Datei `tools/mutationen/*.json` (Feld-Array), in der ein Mutant in `aenderungen[].datei` oder, ohne `aenderungen`, in
 * `datei` am Mutanten selbst (Einzelform, gleiche Regel wie `normalisiereListe` im Läufer) genau dieses Werkzeug nennt. Eine nicht lesbare Liste bricht mit Exit 2 ab (nie stillschweigend als leer gezählt).
 *
 * D1-/Deploy-Werkzeuge zählen mit, tragen aber den Zusatz „(Außenwirkung)“: Name beginnt mit `d1-`/`deploy-` oder der Code
 * (ohne Kommentare) enthält `wrangler d1|deploy|r2|secret`. Solche Werkzeuge nie zum Vergleich ausführen, nur die Liste
 * schreiben (Mutanten lesen den Quelltext, starten ihn aber nicht von selbst).
 *
 * Ausgabe: je Werkzeug `<Zeilenzahl> <Pfad>[ (Außenwirkung)]`, sortiert nach Pfad (Bytefolge), dann
 * `N von M Workflow-Werkzeugen ohne Liste`. Mit `--json`: `{ ohneListe: [{ datei, zeilen, aussenwirkung }], ohne, gesamt }`.
 * Aufruf: `node tools/mutationen-ohne-liste.mjs [--json] [wurzel]`. Exit immer 0 (Zählwerkzeug, kein Wächter).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const NPM_AUFRUF = /\bnpm\s+run(?:-script)?\s+([A-Za-z0-9:_.-]+)/g
const AUSSEN_NAME = /^(?:d1|deploy)-/
const AUSSEN_CODE = /\bwrangler\s+(?:d1|deploy|r2|secret)\b/

export const istWerkzeugName = (name) => name.endsWith('.mjs') && !name.endsWith('.test.mjs')

const ohneYamlKommentar = (text) => text.replace(/^\s*#.*$/gm, '')
const ohneJsKommentar = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\w'"`\\])\/\/.*$/gm, '$1')
export const zeilenzahl = (text) => (text === '' ? 0 : text.split('\n').length - (text.endsWith('\n') ? 1 : 0))
const maskiere = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Namen aller `tools/<name>.mjs`, die `text` als eigenes Wort nennt (kein Treffer in `tools/x/<name>.mjs`, `mytools/…`, `….mjs.bak`). */
export function genannteWerkzeuge(text, namen) {
  const treffer = new Set()
  for (const name of namen) {
    if (!text.includes(name)) continue
    if (new RegExp(`(?<![\\w./-])(?:\\./)?tools/${maskiere(name)}(?![\\w.-])`).test(text)) treffer.add(name)
  }
  return treffer
}

/** Skriptnamen aus `npm run …` in `text`. */
export const npmSkripte = (text) => [...text.matchAll(NPM_AUFRUF)].map((m) => m[1])

/** Alle Skripte der package.json, die über die Startmenge erreichbar sind (Kreise abgefangen): Set der Skriptnamen. */
export function erreichbareSkripte(start, skripte) {
  const gesehen = new Set()
  const offen = [...start]
  while (offen.length) {
    const name = offen.pop()
    if (gesehen.has(name) || typeof skripte[name] !== 'string') continue
    gesehen.add(name)
    offen.push(...npmSkripte(skripte[name]))
  }
  return gesehen
}

/** Werkzeugnamen, die ein Workflow aufruft (direkt oder über npm-Skripte). `workflowTexte`: Array roher Workflow-Texte. */
export function workflowAufrufe(workflowTexte, skripte, namen) {
  const texte = workflowTexte.map(ohneYamlKommentar)
  const aufgerufen = new Set()
  for (const t of texte) for (const n of genannteWerkzeuge(t, namen)) aufgerufen.add(n)
  const start = texte.flatMap(npmSkripte)
  for (const skript of erreichbareSkripte(start, skripte)) {
    for (const n of genannteWerkzeuge(skripte[skript], namen)) aufgerufen.add(n)
  }
  return aufgerufen
}

/** Werkzeugdateien, die eine Mutationsliste als `datei` nennt (Pfad mit `tools/`). `listen`: Array geparster JSON-Inhalte. */
export function mutierteDateien(listen) {
  const dateien = new Set()
  for (const liste of listen) {
    for (const mutant of Array.isArray(liste) ? liste : []) {
      // Gleiche Regel wie tools/mutationslaeufer.mjs normalisiereListe: ohne `aenderungen` gilt der Mutant selbst als eine Änderung (Einzelform).
      const aend = mutant?.aenderungen ?? [mutant]
      for (const a of Array.isArray(aend) ? aend : []) {
        if (typeof a?.datei === 'string') dateien.add(a.datei.replace(/\\/g, '/'))
      }
    }
  }
  return dateien
}

export const istAussenwirkung = (name, code) => AUSSEN_NAME.test(name) || AUSSEN_CODE.test(ohneJsKommentar(code))

/** Zählung am Wurzelordner: `{ ohneListe: [{ datei, zeilen, aussenwirkung }], ohne, gesamt }`. */
export function zaehle(wurzel) {
  const namen = readdirSync(join(wurzel, 'tools')).filter(istWerkzeugName).sort()
  const wfOrdner = join(wurzel, '.github', 'workflows')
  const wfTexte = existsSync(wfOrdner)
    ? readdirSync(wfOrdner).filter((f) => /\.ya?ml$/.test(f)).sort().map((f) => readFileSync(join(wfOrdner, f), 'utf8'))
    : []
  const paket = join(wurzel, 'package.json')
  const skripte = existsSync(paket) ? (JSON.parse(readFileSync(paket, 'utf8')).scripts ?? {}) : {}
  const listenOrdner = join(wurzel, 'tools', 'mutationen')
  const listen = existsSync(listenOrdner)
    ? readdirSync(listenOrdner).filter((f) => f.endsWith('.json')).sort().map((f) => {
        try {
          return JSON.parse(readFileSync(join(listenOrdner, f), 'utf8'))
        } catch (e) {
          throw new Error(`Mutationsliste ${f} nicht lesbar: ${e.message}`)
        }
      })
    : []
  const mutiert = mutierteDateien(listen)
  const aufgerufen = [...workflowAufrufe(wfTexte, skripte, namen)].sort()
  const ohneListe = aufgerufen.filter((n) => !mutiert.has(`tools/${n}`)).map((n) => {
    const code = readFileSync(join(wurzel, 'tools', n), 'utf8')
    return { datei: `tools/${n}`, zeilen: zeilenzahl(code), aussenwirkung: istAussenwirkung(n, code) }
  })
  return { ohneListe, ohne: ohneListe.length, gesamt: aufgerufen.length }
}

/** Ausgabezeilen der Textfassung. */
export function textZeilen(erg) {
  const zeilen = erg.ohneListe.map((w) => `${w.zeilen} ${w.datei}${w.aussenwirkung ? ' (Außenwirkung)' : ''}`)
  zeilen.push(`${erg.ohne} von ${erg.gesamt} Workflow-Werkzeugen ohne Liste`)
  return zeilen
}

function main() {
  const args = process.argv.slice(2)
  const json = args.includes('--json')
  const wurzel = args.find((a) => !a.startsWith('--')) ?? join(dirname(fileURLToPath(import.meta.url)), '..')
  let erg
  try {
    erg = zaehle(wurzel)
  } catch (e) {
    console.error(`mutationen-ohne-liste: ${e.message}`)
    process.exit(2)
  }
  console.log(json ? JSON.stringify(erg, null, 2) : textZeilen(erg).join('\n'))
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main()
