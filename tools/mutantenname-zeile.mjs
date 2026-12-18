/**
 * Ratsche „Mutantenname mit falscher Zeilennummer“ (N-489, 17.12.2026): Viele Mutantennamen tragen `datei:zeile` („ankern.mjs:25 …“). `--ankern` zieht nur das Feld
 * `zeile` des Ankers nach, nie den Namen; danach zeigt der Name auf eine falsche Zeile und führt Leser (Prüfer, Bauer) in die Irre.
 * Gezählt wird ein Mutant, wenn sein Name `datei:zeile` (auch `datei:von-bis`) nennt, eine Änderung des Mutanten dieselbe Datei trägt (Dateiname gleich, Ordner egal),
 * mindestens eine dieser Änderungen eine `zeile` hat und keine davon im genannten Bereich liegt. Nicht geprüft und nie gezählt: Name ohne Muster, Datei im Namen ohne Änderung des Mutanten,
 * Änderungen ohne `zeile`. Gemeint ist die Zahl im Feld `zeile`, nicht die Ist-Zeile (die Läufer-Suche `findeStelle` ist Sache von tools/mutationsanker-zeilen.mjs).
 * Namen werden nicht umbenannt: tools/modul-umzug-anker.mjs schlüsselt Funde nach Name, tools/mutationsanker-umhaengen.mjs ändert Listen über den Namen, der Läufer nutzt ihn für Bericht und Dateinamen.
 * Grenze: Zahl je Liste in tools/mutantenname-zeile-grenze.json (nur Listen mit Treffern), Grundstand 17.12.2026. Sie darf nur sinken (Basis wie tools/mutationsanker-zeilen.mjs:
 * erster Elternteil des Merge-Commits, sonst origin/zug bei aktivem Sammelzug, sonst origin/main; `basisRefImOrdner`, tools/ratsche-basis.mjs).
 * Aufruf: node tools/mutantenname-zeile.mjs [--liste] [--festschreiben] [<basis-ref>]; --liste nennt jeden Fund, --festschreiben senkt die Grenze auf den gesunkenen Stand (erhöht nie; nur der Bestandsbau, nie ein PR).
 * Verwaist (N-554, 18.12.2026): Führt die Grenzdatei eine Liste ohne Treffer (oder ohne Liste im Ordner), meldet das Werkzeug selbst rot (Exit 1, Listenname, Hinweis `--festschreiben`) – dieselbe Regel wie der Bestandstest. Die Zahlzeile im grünen Fall ist nur Info („Bestand (nur Info): …“), kein Fund.
 * Beheben: `--korrigieren [<liste>…]` setzt die Zahl im Namen auf die Ankerzeile (N-563; Namen, die anderswo im Repo stehen, bleiben und werden gemeldet; Grenzdatei unberührt, tools/mutantenname-korrigieren.mjs), sonst von Hand. Test: tools/mutantenname-zeile.test.mjs.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { basename, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { angehobeneListen, basisImOrdner, basisRefImOrdner } from './ratsche-basis.mjs'
import { normalisiereListe, parseListeText } from './mutationslaeufer.mjs'
import { korrigiereListen, listenPfade } from './mutantenname-korrigieren.mjs'

export const GRENZE_PFAD = 'tools/mutantenname-zeile-grenze.json'
const MUSTER = /([\w./-]+\.[A-Za-z0-9]+):(\d+)(?:[-–](\d+))?/g

/** Alle `datei:zeile`-Nennungen eines Namens als `{ datei, von, bis }` (Dateiname ohne Ordner; Bereich `von-bis`, sonst von = bis). */
export const zeilenImNamen = (name) => [...String(name).matchAll(MUSTER)].map((t) => ({ datei: basename(t[1]), von: Number(t[2]), bis: Number(t[3] ?? t[2]) }))

/** Fund je Mutant, dessen Name eine Zeile nennt, die zu keiner `zeile` seiner Anker in dieser Datei passt: `{ name, datei, imName, zeilen }`. */
export function abweichendeNamen(listeText) {
  const roh = parseListeText(listeText)
  if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return [] // Paar-Listen gehören zu mutationsprobe.mjs, nicht zum Läufer
  const funde = []
  for (const m of normalisiereListe(roh)) {
    for (const n of zeilenImNamen(m.name)) {
      const zeilen = m.aenderungen.filter((a) => basename(a.datei) === n.datei && typeof a.zeile === 'number').map((a) => a.zeile)
      if (zeilen.length === 0 || zeilen.some((z) => z >= n.von && z <= n.bis)) continue
      funde.push({ name: m.name, datei: n.datei, imName: n.von === n.bis ? String(n.von) : `${n.von}-${n.bis}`, zeilen })
      break // ein Mutant zählt einmal, auch bei mehreren falschen Nennungen im Namen
    }
  }
  return funde
}

/** Zahl je Liste (Schlüssel: Dateiname ohne Ordner), auch 0. `lies(pfad)` liefert den Listentext. */
export const abweichungenJeListe = (listen, lies) => Object.fromEntries(listen.map((pfad) => [basename(pfad), abweichendeNamen(lies(pfad) ?? '[]').length]))

/** Rote Zeilen: ohne Basis zählt die eigene Datei, mit Basis darf weder das Ist noch die Datei über der Basis liegen; neue Listen starten bei 0. */
export function namenRatscheRot(ist, eigen, basis) {
  const grenze = basis ?? eigen
  const ueber = Object.entries(ist).filter(([liste, n]) => n > (grenze[liste] ?? 0)).map(([liste, n]) => `${liste}: ${n} Mutantennamen mit falscher Zeilennummer, erlaubt ${grenze[liste] ?? 0} (Zahl im Namen auf die zeile des Ankers setzen)`)
  return basis ? [...ueber, ...angehobeneListen(eigen, basis)] : ueber
}

/** Die Grenze nach --festschreiben: nur Listen mit Treffern, nie höher als die bisherige Grenze. */
export const gesenkteGrenze = (ist, eigen) => Object.fromEntries(Object.entries(ist).filter(([liste, n]) => n > 0 && n <= (eigen[liste] ?? n)).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))

/** Listen der Grenzdatei ohne Treffer (auch ohne Liste im Ordner), sortiert: verwaiste Einträge (N-554), dieselbe Regel wie der Bestandstest. */
export const verwaisteGrenzen = (ist, eigen) => Object.keys(eigen).filter((liste) => (ist[liste] ?? 0) <= 0).sort()

/** Rote Zeile zu einer verwaisten Liste: Name und Hinweis. */
export const verwaisteMeldung = (liste) => `${liste}: Grenzdatei führt die Liste, aber sie hat keine Mutantennamen mit falscher Zeilennummer mehr – Eintrag aus der Grenzdatei entfernen (\`--festschreiben\`)`

/** Bestand eines Repo-Ordners: Ist je Liste, Funde je Liste, eigene Datei, Basis (samt Ref und Grund) und rote Zeilen (Ratsche und verwaiste Einträge). `optionen`: `argument` (Basis-Ref), `kopf` (Standard HEAD). */
export function namenBestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, GRENZE_PFAD), 'utf8'))
  const ordner = join(wurzel, 'tools', 'mutationen')
  const namen = readdirSync(ordner).filter((n) => n.endsWith('.json')).sort()
  const text = (pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : null)
  const pfade = namen.map((n) => `tools/mutationen/${n}`)
  const ist = abweichungenJeListe(pfade, text)
  const funde = Object.fromEntries(pfade.map((p) => [basename(p), abweichendeNamen(text(p) ?? '[]')]))
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, GRENZE_PFAD, gewaehlt.ref)
  return { eigen, ist, funde, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: [...namenRatscheRot(ist, eigen, basis), ...verwaisteGrenzen(ist, eigen).map(verwaisteMeldung)] }
}

/** `--korrigieren [<liste>…]`: Zahl im Namen auf die Ankerzeile (tools/mutantenname-korrigieren.mjs); je Liste eine Zeile, Name mit Fundorten bei Übersprungenen; Exit 1 nur bei unbekannter Liste. */
function korrigiere(listen, wurzel) {
  const { pfade, unbekannt } = listenPfade(wurzel, listen)
  for (const u of unbekannt) console.error(`✗ ${u}: keine Liste in tools/mutationen`)
  const ergebnis = korrigiereListen(wurzel, pfade)
  for (const r of ergebnis) {
    console.log(`${r.liste}: ${r.geaendert} geändert, ${r.uebersprungen.length} übersprungen`)
    for (const u of r.uebersprungen) console.log(`  übersprungen „${u.name}“ (neu wäre „${u.neu}“), der Name steht auch in: ${u.orte.join(', ')}`)
  }
  const summe = ergebnis.reduce((x, r) => x + r.geaendert, 0)
  console.log(`Korrigiert: ${summe} Namen in ${ergebnis.filter((r) => r.geaendert > 0).length} Listen, übersprungen ${ergebnis.reduce((x, r) => x + r.uebersprungen.length, 0)}. Die Grenzdatei bleibt unberührt: \`--festschreiben\` senkt sie (nur der Bestandsbau, nie ein PR).`)
  return unbekannt.length === 0 ? 0 : 1
}

/** Werkzeug-Lauf gegen eine Wurzel (Standard: dieses Repo); liefert den Exit-Code. */
export function main(argv, wurzel = fileURLToPath(new URL('../', import.meta.url))) {
  if (argv.includes('--korrigieren')) return korrigiere(argv.filter((a) => !a.startsWith('--')), wurzel)
  const b = namenBestand(wurzel, process.env, { argument: argv.find((a) => !a.startsWith('--')) })
  const summe = Object.values(b.ist).reduce((x, y) => x + y, 0)
  if (argv.includes('--liste')) for (const [liste, fs] of Object.entries(b.funde)) for (const f of fs) console.log(`${liste}: „${f.name}“: Name nennt ${f.datei}:${f.imName}, Anker steht auf ${f.zeilen.join('/')}`)
  if (argv.includes('--festschreiben')) {
    writeFileSync(join(wurzel, GRENZE_PFAD), JSON.stringify(gesenkteGrenze(b.ist, b.eigen), null, 2) + '\n')
    console.log(`Grenze gesetzt: ${summe} Mutantennamen mit falscher Zeilennummer.`)
    return 0
  }
  console.log(`Bestand (nur Info): Mutantennamen mit falscher Zeilennummer: ${summe} in ${Object.values(b.ist).filter(Boolean).length} Listen (Basis ${b.ref}, ${b.grund}).`)
  for (const z of b.rot) console.error(`✗ ${z}`)
  return b.rot.length === 0 ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
