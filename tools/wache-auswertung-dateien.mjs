/**
 * Wo die Einträge der Wache-Auswertung liegen (Auftrag token-wache-auswertung-2012, Ziel 0 Token-Effizienz).
 *
 * Zwei Formen, beide werden gelesen und geschrieben:
 *   alt:  `daniel-zum-abarbeiten/00-wache-auswertung.md` trägt die Einträge (`## <Datum>, <Zeit> — …`), neueste oben.
 *   neu:  die Einstiegsdatei trägt keinen `## `-Abschnitt mehr; die Einträge liegen je Monat in
 *         `daniel-zum-abarbeiten/archiv/wache-auswertung/JJJJ-MM.md` (neueste oben), `verzeichnis.md` zählt die Monate.
 *         Laufender Monat = Datei mit dem jüngsten Namen. Ein neuer Eintrag geht oben in die Datei des Berliner Monats des Eintrags.
 * Leser (Dossier der Urteils-Wache, Delta-Wache) gehen über `leseAlle` und `juengsteEintraege`, der Schreiber über `schreibeEintrag`.
 * Reine Logik für Tests: `istGeteilt`, `monatsDateinamen`, `baueVerzeichnis`; die Einträge selbst baut `wache-urteil-eintrag.mjs`.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { berlinMonat, eintragText, setzeEin } from './wache-urteil-eintrag.mjs'

export const EINSTIEG = 'daniel-zum-abarbeiten/00-wache-auswertung.md'
export const ARCHIV = 'daniel-zum-abarbeiten/archiv/wache-auswertung'
export const VERZEICHNIS = `${ARCHIV}/verzeichnis.md`
const MONATSNAME = /^\d{4}-\d{2}\.md$/

/** Neue Form: der Einstieg trägt keinen Eintrag mehr (kein `## `-Abschnitt). */
export const istGeteilt = (einstieg) => !/^## /m.test(einstieg)

/** Monatsdateien, jüngste zuerst (Namen sortieren wie Daten). */
export const monatsDateinamen = (namen) => namen.filter((n) => MONATSNAME.test(n)).sort().reverse()

const lies = (wurzel, pfad) => (existsSync(join(wurzel, pfad)) ? readFileSync(join(wurzel, pfad), 'utf8') : '')
const monatsnamen = (wurzel) => (existsSync(join(wurzel, ARCHIV)) ? monatsDateinamen(readdirSync(join(wurzel, ARCHIV))) : [])

/** Der gesamte Auswertungstext: Einstieg, dann alle Monatsdateien (jüngste zuerst). Fehlt alles, ist er leer. */
export function leseAlle(wurzel = '.') {
  return [lies(wurzel, EINSTIEG), ...monatsnamen(wurzel).map((n) => lies(wurzel, `${ARCHIV}/${n}`))].join('\n')
}

/** Die jüngsten `n` Einträge (je ab `## `); liest nur so viele Monatsdateien, wie dafür nötig sind. */
export function juengsteEintraege(n, wurzel = '.') {
  const eintraege = []
  const quellen = [EINSTIEG, ...monatsnamen(wurzel).map((m) => `${ARCHIV}/${m}`)]
  for (const pfad of quellen) {
    eintraege.push(...lies(wurzel, pfad).split(/^(?=## )/m).filter((t) => t.startsWith('## ')))
    if (eintraege.length >= n) break
  }
  return eintraege.slice(0, n)
}

/** Verzeichnis der Monatsdateien: je Monat eine Zeile (Anzahl Einträge, jüngster und ältester Zeitpunkt). */
export function baueVerzeichnis(dateien) {
  const zeilen = []
  for (const { name, text } of dateien) {
    const koepfe = [...text.matchAll(/^## (.+?)(?: — .*)?$/gm)].map((m) => m[1])
    if (!koepfe.length) continue
    zeilen.push(`- [${name.replace(/\.md$/, '')}](${name}): ${koepfe.length} Einträge, ${koepfe[0]} bis ${koepfe[koepfe.length - 1]}`)
  }
  return `# Verzeichnis der Wache-Auswertung\n\nJüngster Monat zuerst; der laufende Monat ist die oberste Datei. Wird von \`tools/wache-auswertung-dateien.mjs\` mit jedem Eintrag neu geschrieben.\n\n${zeilen.join('\n')}\n`
}

/**
 * Setzt einen Eintrag oben ein: alte Form in den Einstieg, neue Form in die Monatsdatei (angelegt, wenn der Monat neu ist),
 * danach das Verzeichnis neu. Liefert die geschriebenen Pfade.
 */
export function schreibeEintrag(urteil, jetzt, wurzel = '.') {
  const einstieg = lies(wurzel, EINSTIEG)
  // Neue Form erst, wenn der Einstieg ohne Eintrag ist UND es Monatsdateien gibt; ein bloßer Kopf ohne Archiv bleibt der Fehlerfall von `setzeEin`.
  if (!istGeteilt(einstieg) || !monatsnamen(wurzel).length) {
    writeFileSync(join(wurzel, EINSTIEG), setzeEin(einstieg, urteil, jetzt), 'utf8')
    return [EINSTIEG]
  }
  const monat = berlinMonat(jetzt)
  const pfad = `${ARCHIV}/${monat}.md`
  const vorhanden = lies(wurzel, pfad)
  const eintrag = eintragText(urteil, jetzt)
  const stelle = vorhanden.search(/^## /m)
  const neu = !vorhanden
    ? `# Wache-Auswertung ${monat}\n\n${eintrag}`
    : stelle < 0 ? `${vorhanden.trimEnd()}\n\n${eintrag}` : vorhanden.slice(0, stelle) + eintrag + vorhanden.slice(stelle)
  mkdirSync(join(wurzel, ARCHIV), { recursive: true })
  writeFileSync(join(wurzel, pfad), neu, 'utf8')
  const dateien = monatsnamen(wurzel).map((name) => ({ name, text: lies(wurzel, `${ARCHIV}/${name}`) }))
  writeFileSync(join(wurzel, VERZEICHNIS), baueVerzeichnis(dateien), 'utf8')
  return [pfad, VERZEICHNIS]
}
