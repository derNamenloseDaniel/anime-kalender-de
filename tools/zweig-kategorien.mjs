#!/usr/bin/env node
/**
 * Zweig-Kategorien (Daniel, 10.12.2026: „Zweignamen nach Art scopen, <kategorie>/<name>“): die einzige Quelle für die Vorsätze von Zweignamen.
 * Gelesen von `tools/pr-einreichen.sh` (Aufruf unten) und `tools/cloud-abgabe.mjs`; die Regel steht in `.claude/baum/bauen/regeln/git-und-projekte.md`.
 * Es sind die Wörter, die Commits schon tragen, keine Planungsbegriffe (task, story).
 *
 * Aufruf: `node tools/zweig-kategorien.mjs <zweig>`: Exit 0 = erlaubt für Bauer und Dirigent, Exit 1 = abgelehnt (Meldung mit Liste und Beispiel auf stderr).
 */
import { pathToFileURL } from 'node:url'

/** Arbeit von Bauern und Dirigent: Vorsatz → wofür. */
export const BAUER_KATEGORIEN = {
  feat: 'neue sichtbare oder nutzbare Fähigkeit',
  fix: 'Fehlerbehebung (auch der Standard-Code-Zweig einer Cloud-Abgabe: fix/<auftrag>)',
  data: 'Datensatz: kuratierte Daten, Belege, Termine',
  pipeline: 'Sammler, Bau und Prüfungen des Datensatzes (tools/, shared/)',
  ci: 'Workflows unter .github/',
  config: 'Regeln, Skills, Hooks und Agenten unter .claude/',
  docs: 'Dokumentation, Wissen, Doku für Menschen',
  test: 'nur Tests',
  refactor: 'Umbau ohne Verhaltensänderung',
  chore: 'Pflege ohne Fachwirkung (Abhängigkeiten, Aufräumen, Skripte)',
}

/** Automatik: nur von Werkzeugen und Bots angelegt, nie von Hand; kein Vorsatz für Bauer. Wert = wer den Zweig anlegt (Fundstelle). */
export const AUTOMATIK_KATEGORIEN = {
  prtext: 'Cloud-Übergabe (pr.md, bericht.md); angelegt von der Cloud-Routine, gelesen von tools/cloud-abgabe.mjs',
  patchnotes: 'tägliche Patch-Notes-Routine (Skill patchnotes-autor); die Routine nennt ihren Zweig seit 10.12.2026 data/patchnotes-<Datum>; Ziel immer keins (zielLabel)',
  daten: 'Sammler-Läufe der Daten-App: tools/quellen-pr.sh (daten/<Lauf>-<Job>-<Zeit>), Annahme in .github/workflows/claude-daten-merge.yml',
  bilder: 'PR-Bilder über tools/pr-bilder.mjs (bilder/<name>)',
  notbetrieb: 'Sicherung der Notbetrieb-VM: tools/notbetrieb-vm/sync-main.sh (notbetrieb/<Zeit>)',
}

/** Vorsatz = alles vor dem ersten Schrägstrich; `null` ohne Schrägstrich oder mit leerem Vorsatz oder Namen. */
export function vorsatz(zweig) {
  const i = zweig.indexOf('/')
  return i > 0 && i < zweig.length - 1 ? zweig.slice(0, i) : null
}

/** `null` = Zweig erlaubt; sonst die Meldung samt erlaubter Liste und Beispiel. */
export function bauerZweigAbweisung(zweig) {
  const v = vorsatz(zweig)
  if (v !== null && Object.hasOwn(BAUER_KATEGORIEN, v)) return null
  const liste = Object.keys(BAUER_KATEGORIEN).join(', ')
  const thema = (v === null ? zweig : zweig.slice(v.length + 1)).replace(/^\/+|\/+$/g, '').replace(/\//g, '-') || 'thema'
  const grund = v !== null && Object.hasOwn(AUTOMATIK_KATEGORIEN, v) ? `„${v}/“ ist Automatik (nur Werkzeuge und Bots)` : `Vorsatz ${v === null ? '(keiner)' : `„${v}/“`} steht nicht in der Liste`
  return `Zweig „${zweig}“ abgelehnt: ${grund}. Erlaubt ist <kategorie>/<thema> mit kategorie aus: ${liste} (Quelle: tools/zweig-kategorien.mjs). Beispiel: git branch -m config/${thema}`
}

/**
 * Ziel-Tag je PR (Daniel, 13.12.2026: „jeder task bekommt ein tag; ist es ein Ziel, aktualisieren sich die Ziele-Zeilen sofort“).
 * Label `ziel-<name>`; gelesen vom Ziele-Kasten des Mods arbeitsliste (zuletzt, aktiv, Kugelfarbe). Die Kategorie gibt den Standard,
 * `PR_ZIEL` (daten, autonomie, fehlerfrei, schnell-live, keins) überschreibt ihn. Automatik-Zweige (Sammler, Bilder …) bekommen keins.
 */
export const ZIELE = ['token', 'daten', 'autonomie', 'fehlerfrei', 'schnell-live', 'keins']
export const ZIEL_JE_KATEGORIE = {
  feat: 'keins',
  fix: 'fehlerfrei',
  data: 'daten',
  pipeline: 'daten',
  ci: 'autonomie',
  config: 'autonomie',
  docs: 'keins',
  test: 'fehlerfrei',
  refactor: 'fehlerfrei',
  chore: 'keins',
}

/** Label `ziel-<name>` für einen Zweig; `ausdruecklich` (PR_ZIEL) gewinnt, muss aber in ZIELE stehen. Wirft bei unbekanntem PR_ZIEL. */
export function zielLabel(zweig, ausdruecklich = '') {
  const w = String(ausdruecklich).trim()
  if (w !== '') {
    if (!ZIELE.includes(w)) throw new Error(`PR_ZIEL „${w}“ unbekannt; erlaubt: ${ZIELE.join(', ')}`)
    return `ziel-${w}`
  }
  // Patch Notes beschreiben Änderungen an der Webseite, nicht den Titelbestand (Daniel 20.12.2026): nie ein Ziel, gleich welcher Vorsatz
  // (die Routine nennt ihren Zweig seit 10.12. data/patchnotes-<Datum>; zehn PRs landeten so bei „Volle Daten“).
  if (/(^|\/)patchnotes[-/]/.test(zweig)) return 'ziel-keins'
  return `ziel-${ZIEL_JE_KATEGORIE[vorsatz(zweig) ?? ''] ?? 'keins'}`
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href && process.argv[2] === '--ziel') {
  try {
    console.log(zielLabel(process.argv[3] ?? '', process.argv[4] ?? ''))
  } catch (e) {
    console.error(`✖ ${e.message}. Nichts gepusht.`)
    process.exit(1)
  }
} else if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const meldung = bauerZweigAbweisung(process.argv[2] ?? '')
  if (meldung !== null) {
    console.error(`✖ ${meldung}. Nichts gepusht.`)
    process.exit(1)
  }
}
