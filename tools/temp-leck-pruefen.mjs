/**
 * Ratsche „mkdtemp ohne Aufräumen“ (N-767, 19.12.2026). Anlass: 27.420 Einträge im System-Temp von Daniels Rechner, fast alle von Tests und Prüfungen,
 * die `mkdtempSync(join(tmpdir(), '<präfix>-'))` anlegen und nie löschen (Grundstand 76 Dateien unter tools/, pipeline/, shared/, extension/).
 * Gezählt wird je Datei: ruft sie `mkdtemp`/`mkdtempSync` auf und kommt in ihr kein `rmSync`/`rm`/`rmdir`/`unlinkSync`/`rimraf` vor (tools/temp-muster.mjs).
 * Die Läufer (`tests-alle`, `check-logic-alle`) fangen die Reste je Lauf über `TMPDIR`/`TEMP`/`TMP` ab (tools/temp-lauf.mjs); die Ratsche hält die Zahl der Lecks, die dabei bleiben, nach unten.
 * Grenze: tools/temp-leck-grenze.json, `{ "<datei>": 1 }` je leckender Datei. Neue leckende Dateien sind rot, behobene sind grün mit Hinweis zum Nachziehen
 * (`--festschreiben`; senkt, erhöht nie; nur der Bestandsbau, nie ein PR). Basis wie tools/fester-exit-pruefen.mjs (Merge-Commit-Elternteil, sonst origin/zug bei aktivem Sammelzug, sonst origin/main).
 * Beheben: in der Datei `rmSync(ordner, { recursive: true, force: true })` in `finally` (auch bei rotem Lauf).
 * Aufruf: node tools/temp-leck-pruefen.mjs [--liste] [--festschreiben] [<basis-ref>]. Test: tools/temp-lauf.test.mjs (Ratsche), tools/temp-laeufer-verdrahtung.test.mjs (Läufer).
 * Grob: gezählt wird je Datei, nicht je mkdtemp-Aufruf; eine Datei mit zwei mkdtemp und einem Aufräumen gilt als sauber (tools/temp-muster.mjs, `raeumtAuf`).
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { angehobeneListen, basisImOrdner, basisRefImOrdner } from './ratsche-basis.mjs'
import { lecks } from './temp-muster.mjs'

export const GRENZE_PFAD = 'tools/temp-leck-grenze.json'
const SORTIERT = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

/** Leckende Dateien als `{ datei: 1 }` (sortiert). */
export const istAusLecks = (leckListe) => Object.fromEntries([...leckListe].sort(SORTIERT).map((d) => [d, 1]))

/** Rote Zeilen: mit Basis darf weder das Ist noch die Datei über der Basis liegen, ohne Basis zählt die eigene Datei; neue Dateien starten bei 0. */
export function ratscheRot(ist, eigen, basis) {
  const grenze = basis ?? eigen
  const ueber = Object.entries(ist).filter(([d, n]) => n > (grenze[d] ?? 0)).map(([d]) => `${d}: mkdtemp ohne Aufräumen – \`rmSync(ordner, { recursive: true, force: true })\` in finally ergänzen`)
  return basis ? [...ueber, ...angehobeneListen(eigen, basis)] : ueber
}

/** Hinweise zum Nachziehen: Dateien der Grenze, die nicht mehr lecken; sortiert. */
export const nachziehHinweise = (ist, eigen) => Object.keys(eigen).filter((d) => (ist[d] ?? 0) < eigen[d]).sort(SORTIERT).map((d) => `${d}: leckt nicht mehr`)

/** Grenze nach --festschreiben: nur leckende Dateien, nie neue. */
export const gesenkteGrenze = (ist, eigen) => Object.fromEntries(Object.entries(ist).filter(([d, n]) => n > 0 && n <= (eigen[d] ?? 0)).sort(([a], [b]) => SORTIERT(a, b)))

/** Bestand eines Repo-Ordners: Ist, eigene Grenze, Basis (samt Ref und Grund), rote Zeilen und Nachzieh-Hinweise. */
export function bestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, GRENZE_PFAD), 'utf8'))
  const { aufrufer, leck } = lecks(wurzel)
  const ist = istAusLecks(leck)
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, GRENZE_PFAD, gewaehlt.ref)
  return { aufrufer: aufrufer.length, ist, eigen, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: ratscheRot(ist, eigen, basis), hinweise: nachziehHinweise(ist, eigen) }
}

/** Werkzeug-Lauf gegen eine Wurzel (Standard: dieses Repo); liefert den Exit-Code. */
export function main(argv, wurzel = fileURLToPath(new URL('../', import.meta.url))) {
  const b = bestand(wurzel, process.env, { argument: argv.find((a) => !a.startsWith('--')) })
  const summe = Object.keys(b.ist).length
  if (argv.includes('--liste')) for (const d of Object.keys(b.ist)) console.log(d)
  if (argv.includes('--festschreiben')) {
    writeFileSync(join(wurzel, GRENZE_PFAD), JSON.stringify(gesenkteGrenze(b.ist, b.eigen), null, 2) + '\n')
    console.log(`Grenze gesetzt: ${summe} Dateien mit mkdtemp ohne Aufräumen.`)
    return 0
  }
  console.log(`temp-leck: ${summe} von ${b.aufrufer} Dateien mit mkdtemp räumen nicht auf (Grenze ${Object.keys(b.eigen).length}; Basis ${b.ref}, ${b.grund}).`)
  for (const h of b.hinweise) console.log(`Nachziehen: ${h} – \`node tools/temp-leck-pruefen.mjs --festschreiben\` senkt die Grenze (nur im Bestandsbau).`)
  for (const z of b.rot) console.error(`✗ ${z}`)
  return b.rot.length === 0 ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
