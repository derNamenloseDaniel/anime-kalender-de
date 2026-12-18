/**
 * Ratsche „Mutantenname Regel:Zeile mit falscher Zeilennummer“ (N-567, 18.12.2026): Mutantennamen wie „DD-15:88 Einzeltitel-Grenze …“ nennen statt einer Datei eine Detektiv-Regel und eine Zeile.
 * Das Muster `datei:zeile` der Schwester-Ratsche (tools/mutantenname-zeile.mjs) greift dort nicht (keine Dateiendung); nach `--ankern` führt der Name auf eine falsche Zeile.
 * Zuordnung: Die Regel steht in tools/daten-detektiv/regeln-*.ts. Gezählt wird ein Mutant, wenn sein Name `<Regel>:<zeile>` (auch `<Regel>:von-bis`, Regel = zwei oder mehr Großbuchstaben, Bindestrich, Zahl) nennt,
 * mindestens eine seiner Änderungen in eine solche regeln-Datei zeigt und eine `zeile` hat und keine dieser Zeilen im genannten Bereich liegt. Welche der Regel-Dateien zur Kennung gehört, wird nicht
 * unterschieden (jede Zeile einer Regel-Datei des Mutanten kann passen: nachsichtig, kein Fehlalarm); Änderungen an Testdateien oder anderen Dateien zählen nicht mit. Nicht gezählt, nie geprüft:
 * Name ohne Muster, Mutant ohne Änderung in einer regeln-Datei, Änderungen ohne `zeile`. Namen werden nicht umbenannt (Gründe wie bei mutantenname-zeile.mjs: modul-umzug-anker, mutationsanker-umhaengen, Läufer).
 * Grenze: Zahl je Liste in tools/mutantenname-regelzeile-grenze.json (nur Listen mit Treffern), Grundstand 18.12.2026; sie darf nur sinken, Basis wie bei der Schwester (`basisRefImOrdner`), verwaiste Einträge sind rot (N-554).
 * Aufruf: node tools/mutantenname-regelzeile.mjs [--liste] [--festschreiben] [<basis-ref>]; --liste nennt jeden Fund, --festschreiben senkt die Grenze (erhöht nie; nur der Bestandsbau, nie ein PR).
 * Beheben: Zahl im Namen von Hand auf die `zeile` setzen; `--korrigieren` (tools/mutantenname-korrigieren.mjs) und `--ankern` (ziehNamenNach, tools/mutationsanker-ankern.mjs) kennen das Muster seit N-574 und nutzen REGEL_MUSTER und REGEL_DATEI von hier. Test: tools/mutantenname-regelzeile.test.mjs.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { basisImOrdner, basisRefImOrdner } from './ratsche-basis.mjs'
import { normalisiereListe, parseListeText } from './mutationslaeufer.mjs'
import { gesenkteGrenze, namenRatscheRot, verwaisteGrenzen, verwaisteMeldung } from './mutantenname-zeile.mjs'

export const REGEL_GRENZE_PFAD = 'tools/mutantenname-regelzeile-grenze.json'
export const REGEL_MUSTER = /(?<![\w-])([A-Z]{2,}-\d+):(\d+)(?:[-–](\d+))?/g
export const REGEL_DATEI = /(?:^|\/)daten-detektiv\/regeln-[^/]+\.ts$/

/** Alle `Regel:zeile`-Nennungen eines Namens als `{ regel, von, bis }` (Bereich `von-bis`, sonst von = bis). */
export const regelnImNamen = (name) => [...String(name).matchAll(REGEL_MUSTER)].map((t) => ({ regel: t[1], von: Number(t[2]), bis: Number(t[3] ?? t[2]) }))

/** Fund je Mutant, dessen Name eine Regel-Zeile nennt, die zu keiner `zeile` seiner Änderungen in tools/daten-detektiv/regeln-*.ts passt: `{ name, regel, imName, zeilen }`. */
export function abweichendeRegelNamen(listeText) {
  const roh = parseListeText(listeText)
  if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return [] // Paar-Listen gehören zu mutationsprobe.mjs, nicht zum Läufer
  const funde = []
  for (const m of normalisiereListe(roh)) {
    const zeilen = m.aenderungen.filter((a) => REGEL_DATEI.test(String(a.datei).replaceAll('\\', '/')) && typeof a.zeile === 'number').map((a) => a.zeile)
    if (zeilen.length === 0) continue
    for (const n of regelnImNamen(m.name)) {
      if (zeilen.some((z) => z >= n.von && z <= n.bis)) continue
      funde.push({ name: m.name, regel: n.regel, imName: n.von === n.bis ? String(n.von) : `${n.von}-${n.bis}`, zeilen })
      break // ein Mutant zählt einmal, auch bei mehreren falschen Nennungen im Namen
    }
  }
  return funde
}

/** Zahl je Liste (Schlüssel: Dateiname ohne Ordner), auch 0. `lies(pfad)` liefert den Listentext. */
export const regelAbweichungenJeListe = (listen, lies) => Object.fromEntries(listen.map((pfad) => [basename(pfad), abweichendeRegelNamen(lies(pfad) ?? '[]').length]))

/** Bestand eines Repo-Ordners: Ist je Liste, Funde je Liste, eigene Datei, Basis (samt Ref und Grund) und rote Zeilen (Ratsche und verwaiste Einträge). `optionen`: `argument` (Basis-Ref). */
export function regelBestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, REGEL_GRENZE_PFAD), 'utf8'))
  const namen = readdirSync(join(wurzel, 'tools', 'mutationen')).filter((n) => n.endsWith('.json')).sort()
  const text = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
  const pfade = namen.map((n) => `tools/mutationen/${n}`)
  const ist = regelAbweichungenJeListe(pfade, text)
  const funde = Object.fromEntries(pfade.map((p) => [basename(p), abweichendeRegelNamen(text(p) ?? '[]')]))
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, REGEL_GRENZE_PFAD, gewaehlt.ref)
  return { eigen, ist, funde, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: [...namenRatscheRot(ist, eigen, basis), ...verwaisteGrenzen(ist, eigen).map(verwaisteMeldung)] }
}

/** Werkzeug-Lauf gegen eine Wurzel (Standard: dieses Repo); liefert den Exit-Code. */
export function main(argv, wurzel = fileURLToPath(new URL('../', import.meta.url))) {
  const b = regelBestand(wurzel, process.env, { argument: argv.find((a) => !a.startsWith('--')) })
  const summe = Object.values(b.ist).reduce((x, y) => x + y, 0)
  if (argv.includes('--liste')) for (const [liste, fs] of Object.entries(b.funde)) for (const f of fs) console.log(`${liste}: „${f.name}“: Name nennt ${f.regel}:${f.imName}, Änderung steht auf ${f.zeilen.join('/')}`)
  if (argv.includes('--festschreiben')) {
    writeFileSync(join(wurzel, REGEL_GRENZE_PFAD), JSON.stringify(gesenkteGrenze(b.ist, b.eigen), null, 2) + '\n')
    console.log(`Grenze gesetzt: ${summe} Regel:Zeile-Namen mit falscher Zeilennummer.`)
    return 0
  }
  console.log(`Bestand (nur Info): Regel:Zeile-Namen mit falscher Zeilennummer: ${summe} in ${Object.values(b.ist).filter(Boolean).length} Listen (Basis ${b.ref}, ${b.grund}).`)
  for (const z of b.rot) console.error(`✗ ${z}`)
  return b.rot.length === 0 ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
