/**
 * Wächter gegen neue Kopien der Abnahme-Erkennung (N-176, 12.12.2026; Anlass PR 6566 / N-148: drei Stellen hatten je eine eigene Regex für
 * „## Nachtrag (Abnahme Dirigent) — Kopf <sha9>“ und liefen auseinander). Die Regel lebt nur in `tools/abnahme-freigabe.mjs`.
 *
 * Gesucht wird in Code unter tools/, pipeline/ und .github/ (nur gelesen). Eine Codezeile (Kommentarzeilen zählen nie) gilt als Eigenerkennung, wenn sie
 *  - „Abnahme Dirigent“ / „Abnahme (Dirigent“ nennt (Art A), oder
 *  - „abnahme“ und ein Hex-Muster für den Kopf (`[0-9a-f]`) zugleich trägt (Art B), oder
 *  - „Kopf“ unmittelbar vor einem Hex-Muster trägt (`Kopf [0-9a-f]`, Art C) und die Datei im Code irgendwo „abnahme“ nennt.
 * Nicht gezählt: Markdown, JSON, Tests (`*.test.*`, `*-test.*`), Mutationslisten, `abnahme-freigabe.mjs` selbst.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const WURZELN = ['tools', 'pipeline', '.github']
export const ENDUNGEN = ['.mjs', '.cjs', '.js', '.ts', '.sh', '.yml', '.yaml']
export const ERLAUBT = 'tools/abnahme-freigabe.mjs'
const MUSTER_A = /Abnahme(\s+|\s*\(\s*)Dirigent/i
const MUSTER_ABNAHME = /abnahme/i
const MUSTER_HEX = /\[0-9a-f\]/i
const MUSTER_KOPF_HEX = /Kopf\W{0,6}\[0-9a-f\]/i

const istKommentar = (zeile) => /^\s*(\/\/|\*|\/\*|#)/.test(zeile)
const istTest = (pfad) => /\.test\.|-test\.|\/mutationen\/|\/wissensbaum\//.test(pfad)

/** Alle prüfbaren Dateien (relativ, mit `/`) unter den Wurzeln von `wurzel`; fehlt eine Wurzel (ENOENT), wird sie übersprungen, jeder andere Lesefehler bricht ab (kein stilles Überspringen). */
export function dateien(wurzel) {
  const aus = []
  const gehe = (rel) => {
    let eintraege
    try { eintraege = readdirSync(join(wurzel, rel), { withFileTypes: true }) } catch (e) { if (e.code === 'ENOENT') return; throw e }
    for (const e of eintraege) {
      if (e.name === 'node_modules' || e.name === 'cache') continue
      const p = `${rel}/${e.name}`
      if (e.isDirectory()) gehe(p)
      else if (ENDUNGEN.some((x) => e.name.endsWith(x)) && !istTest(p) && p !== ERLAUBT) aus.push(p)
    }
  }
  for (const w of WURZELN) gehe(w)
  return aus.sort()
}

/** Fundstellen im Text einer Datei: `{ zeile, art, text }` (1-basiert); nur Codezeilen. */
export function findeInText(text) {
  const zeilen = text.split('\n')
  const funde = []
  let abnahmeImCode = false
  zeilen.forEach((z, i) => {
    if (istKommentar(z)) return
    if (MUSTER_ABNAHME.test(z)) abnahmeImCode = true
    const fund = (art) => funde.push({ zeile: i + 1, art, text: z.trim().slice(0, 120) })
    if (MUSTER_A.test(z)) fund('A')
    else if (MUSTER_HEX.test(z) && MUSTER_ABNAHME.test(z)) fund('B')
    else if (MUSTER_KOPF_HEX.test(z)) fund('C')
  })
  // C (nur `Kopf [0-9a-f]`) zählt erst in Kombination mit „abnahme“ irgendwo im Code derselben Datei
  return funde.filter((f) => f.art !== 'C' || abnahmeImCode)
}

/** `{ datei: [Fundstellen] }` für alle Dateien mit mindestens einem Fund. */
export function findeKopien(wurzel, liste = dateien(wurzel)) {
  const aus = {}
  for (const d of liste) {
    const funde = findeInText(readFileSync(join(wurzel, d), 'utf8'))
    if (funde.length > 0) aus[d] = funde
  }
  return aus
}

/**
 * Urteil: `neu` (Funde außerhalb der Bekannt-Liste), `veraltet` (Bekannt-Eintrag ohne Fund: streichen, die Liste darf nur sinken),
 * `ohneGrund` (Eintrag ohne Begründung von mindestens 20 Zeichen).
 */
export function urteil(funde, bekannt) {
  const namen = new Set(bekannt.map((b) => b.datei))
  return {
    neu: Object.keys(funde).filter((d) => !namen.has(d)),
    veraltet: bekannt.filter((b) => !(b.datei in funde)).map((b) => b.datei),
    ohneGrund: bekannt.filter((b) => typeof b.grund !== 'string' || b.grund.trim().length < 20).map((b) => b.datei),
  }
}
