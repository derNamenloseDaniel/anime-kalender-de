// Größenprüfung für Markdown (16.12.2026, Auftrag md-lese-tor-1612; Daniel: „alle .md files größer als 5kb“ nur bei Bedarf lesen).
// Ohne Argument: listet alle .md über 5 KB in .claude/, docs/ und der Repo-Wurzel (größte zuerst, mit Klasse).
// --pruefen: rot (Exit 1), wenn eine Anweisungs- oder Wissensdatei neu über 5 KB liegt oder gegenüber der Bestandsliste wächst;
//   Geschrumpfte oder erledigte Einträge sind nur ein Hinweis (kein Rot): laufende Zerlege-PRs dürfen nicht an der Liste scheitern.
// --nachziehen: schreibt die Bestandsliste herunter (Größen senken, erledigte Einträge löschen); nimmt nie eine Datei neu auf.
// Anweisungs-/Wissensdateien: .claude/{skills,baum,agents,handgriffe,rules}, docs/wissen, *.md in der Wurzel.
// Bestandsliste: tools/md-groesse-bestand.json { eintraege: { pfad: { bytes, grund } } }; jeder Eintrag braucht einen Grund.
// Die Grenze kommt aus .claude/hooks/md-lese-tor.js (eine Quelle, das Lese-Tor nutzt dieselbe).
// Nicht in der Kette und nicht in tools/pr-einreichen.sh; Einbindung ist ein Folgeauftrag.
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, relative, sep } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const { GRENZE } = createRequire(import.meta.url)('../.claude/hooks/md-lese-tor.js')
export { GRENZE }

const WURZEL = join(dirname(fileURLToPath(import.meta.url)), '..')
export const BESTAND = join(WURZEL, 'tools', 'md-groesse-bestand.json')
const SUCHE = ['.claude', 'docs']
const ANWEISUNG = ['.claude/skills', '.claude/baum', '.claude/agents', '.claude/handgriffe', '.claude/rules', 'docs/wissen']
const AUSGELASSEN = new Set(['node_modules', '.git', 'worktrees'])

const posix = (p) => p.split(sep).join('/')

/** Alle .md unter `wurzel` in .claude/, docs/ und (nur Ebene 1) der Wurzel: [{ pfad, bytes }]. */
export function alleMd(wurzel = WURZEL) {
  const funde = []
  const gehe = (ordner) => {
    for (const e of readdirSync(ordner, { withFileTypes: true })) {
      if (AUSGELASSEN.has(e.name)) continue
      const p = join(ordner, e.name)
      if (e.isDirectory()) gehe(p)
      else if (e.name.endsWith('.md')) funde.push({ pfad: posix(relative(wurzel, p)), bytes: statSync(p).size })
    }
  }
  for (const d of SUCHE) if (existsSync(join(wurzel, d))) gehe(join(wurzel, d))
  for (const e of readdirSync(wurzel, { withFileTypes: true })) {
    if (e.isFile() && e.name.endsWith('.md')) funde.push({ pfad: e.name, bytes: statSync(join(wurzel, e.name)).size })
  }
  return funde
}

/** Anweisungs- oder Wissensdatei (gilt für die Prüfung) oder sonstige (Berichte, Archiv, Recherche …). */
export const istAnweisung = (pfad) => !pfad.includes('/') || ANWEISUNG.some((o) => pfad.startsWith(`${o}/`))

/** Rote Funde der Prüfung als Textzeilen; leer = grün. Reine Funktion für Tests. */
export function pruefe(funde, bestand, grenze = GRENZE) {
  const zeilen = []
  for (const f of funde) {
    if (!istAnweisung(f.pfad) || f.bytes <= grenze) continue
    const eintrag = bestand[f.pfad]
    if (!eintrag) zeilen.push(`${f.pfad}: ${f.bytes} Bytes, neu über ${grenze} — aufteilen (Einstiegsdatei plus Teile ≤ ${grenze}), nicht in die Bestandsliste`)
    else if (f.bytes > eintrag.bytes) zeilen.push(`${f.pfad}: gewachsen von ${eintrag.bytes} auf ${f.bytes} Bytes — Bestand nur abbauen`)
  }
  for (const [pfad, eintrag] of Object.entries(bestand)) {
    if (!eintrag?.grund || typeof eintrag.grund !== 'string') zeilen.push(`${pfad}: Bestandseintrag ohne Grund`)
    if (!istAnweisung(pfad)) zeilen.push(`${pfad}: gehört nicht zu den Anweisungs- und Wissensdateien, Eintrag löschen`)
  }
  return zeilen
}

/**
 * Hinweise ohne Rot: Datei kleiner als ihr Eintrag, unter der Grenze oder gelöscht. Wer eine Datei zerlegt, soll dafür nicht in
 * einer roten Kette landen (viele Zerlege-PRs laufen parallel); `--nachziehen` senkt die Liste, sobald es passt.
 */
export function hinweise(funde, bestand, grenze = GRENZE) {
  const heute = new Map(funde.map((f) => [f.pfad, f.bytes]))
  const zeilen = []
  for (const [pfad, eintrag] of Object.entries(bestand)) {
    const bytes = heute.get(pfad)
    if (bytes === undefined) zeilen.push(`${pfad}: Datei fehlt, Eintrag löschen (\`--nachziehen\`)`)
    else if (bytes <= grenze) zeilen.push(`${pfad}: nur noch ${bytes} Bytes (≤ ${grenze}), Eintrag löschen (\`--nachziehen\`)`)
    else if (bytes < eintrag.bytes) zeilen.push(`${pfad}: nur noch ${bytes} Bytes, Eintrag steht auf ${eintrag.bytes} (\`--nachziehen\`)`)
  }
  return zeilen
}

/** Bestandsliste nach unten nachgezogen: Größen gesenkt, erledigte Einträge entfernt, nie eine Datei neu aufgenommen. */
export function nachziehen(funde, bestand, grenze = GRENZE) {
  const heute = new Map(funde.map((f) => [f.pfad, f.bytes]))
  const neu = {}
  for (const [pfad, eintrag] of Object.entries(bestand)) {
    const bytes = heute.get(pfad)
    if (bytes === undefined || bytes <= grenze) continue
    neu[pfad] = { ...eintrag, bytes: Math.min(eintrag.bytes, bytes) }
  }
  return neu
}

export function leseBestand(datei = BESTAND) {
  return JSON.parse(readFileSync(datei, 'utf8')).eintraege ?? {}
}

const schreibeBestand = (eintraege, datei = BESTAND) => {
  const alt = JSON.parse(readFileSync(datei, 'utf8'))
  const sortiert = Object.fromEntries(Object.entries(eintraege).sort(([a], [b]) => a.localeCompare(b)))
  writeFileSync(datei, `${JSON.stringify({ ...alt, eintraege: sortiert }, null, 2)}\n`)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const modus = process.argv[2]
  const alle = alleMd()
  const funde = alle.filter((f) => f.bytes > GRENZE)
  if (modus === '--pruefen') {
    const bestand = leseBestand()
    const zeilen = pruefe(alle, bestand)
    const hinweisZeilen = hinweise(alle, bestand)
    if (hinweisZeilen.length) console.log(`md-groesse: ${hinweisZeilen.length} Hinweis(e), kein Rot:\n${hinweisZeilen.map((z) => `  - ${z}`).join('\n')}`)
    if (zeilen.length) {
      console.error(`md-groesse: ${zeilen.length} Fund(e):`)
      for (const z of zeilen) console.error(`  - ${z}`)
      process.exit(1)
    }
    const n = funde.filter((f) => istAnweisung(f.pfad)).length
    console.log(`md-groesse: ${alle.length} Dateien geprüft, ${n} Anweisungs-/Wissensdateien über ${GRENZE} Bytes, alle in der Bestandsliste und nicht gewachsen, grün`)
  } else if (modus === '--nachziehen') {
    schreibeBestand(nachziehen(alle, leseBestand()))
    console.log('md-groesse: Bestandsliste nachgezogen.')
  } else if (modus === undefined) {
    for (const f of funde.sort((a, b) => b.bytes - a.bytes)) console.log(`${String(f.bytes).padStart(8)}  ${istAnweisung(f.pfad) ? 'anweisung' : 'sonstige '}  ${f.pfad}`)
    console.log(`${funde.length} Dateien über ${GRENZE} Bytes (${funde.filter((f) => istAnweisung(f.pfad)).length} Anweisungs-/Wissensdateien).`)
  } else {
    console.error('Aufruf: node tools/md-groesse.mjs [--pruefen | --nachziehen]')
    process.exit(2)
  }
}
