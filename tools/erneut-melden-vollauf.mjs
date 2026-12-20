/**
 * **Vollauf Rohdaten: alle Titel eines Anbieters (oder aller) auf die Prüfliste** (20.12.2026).
 *
 * Die Erweiterung meldet seit 4.33 jede Folge roh und 1:1 (`docs/wissen/erweiterung/…roh…`). Damit der Bestand
 * einmal ganz neu aufgenommen wird, kommt jeder Titel mit Verweis beim Anbieter auf die Prüfliste:
 *
 *   node tools/erneut-melden.mjs --vollauf                      Trockenlauf, alle Anbieter mit Prüfliste
 *   node tools/erneut-melden.mjs --vollauf=netflix,disneyplus   Trockenlauf, nur diese
 *   node tools/erneut-melden.mjs --vollauf --scharf             schreibt wirklich (YAML, Listen, Prüfstand, PR)
 *
 * **Ohne `--scharf` wird nichts geschrieben.** Scharf geschaltet wird erst nach dem Black-Clover-Test (Hauptsitzung).
 * ADN und Crunchyroll haben keine Prüfliste in der Erweiterung (`ANBIETER` in `erneut-melden.mjs`); der Trockenlauf
 * nennt ihre Zahlen nur zur Einordnung.
 */
export const VOLLAUF_GRUND = 'Vollauf Rohdaten'

/** Anbieter mit Prüfliste (Schlüssel wie `ANBIETER` in `erneut-melden.mjs`). */
export const MIT_PRUEFLISTE = ['netflix', 'primevideo', 'disneyplus']
/** Anbieter, die Titel führen, aber keine Prüfliste haben. */
export const OHNE_PRUEFLISTE = ['adn', 'crunchyroll']

/**
 * Das Argument `--vollauf` / `--vollauf=a,b` → Anbieter, sonst `null` (kein Vollauf). Ein unbekannter Anbieter wirft.
 * @param {string[]} args
 */
export function vollaufAnbieter(args) {
  const a = args.find((x) => x === '--vollauf' || x.startsWith('--vollauf='))
  if (!a) return null
  if (a === '--vollauf') return [...MIT_PRUEFLISTE]
  const liste = a.slice('--vollauf='.length).split(',').map((s) => s.trim()).filter(Boolean)
  const falsch = liste.filter((p) => !MIT_PRUEFLISTE.includes(p))
  if (!liste.length || falsch.length)
    throw new Error(`--vollauf: Anbieter ${falsch.join(', ') || '(leer)'} hat keine Prüfliste; erlaubt: ${MIT_PRUEFLISTE.join(', ')}`)
  return [...new Set(liste)]
}

/**
 * Alle Titel mit Verweis beim Anbieter — je Anbieter einmal, in Kennungsreihenfolge.
 * @param {Iterable<{id: number, streams?: {platform: string}[]}>} titel
 * @param {string[]} plattformen
 */
export function vollaufZiele(titel, plattformen) {
  const ziele = []
  const jeAnbieter = Object.fromEntries(plattformen.map((p) => [p, 0]))
  const ohnePruefliste = Object.fromEntries(OHNE_PRUEFLISTE.map((p) => [p, 0]))
  for (const t of titel) {
    const da = new Set((t.streams ?? []).map((s) => s.platform))
    for (const p of plattformen) if (da.has(p)) (ziele.push({ id: t.id, plattform: p }), jeAnbieter[p]++)
    for (const p of OHNE_PRUEFLISTE) if (da.has(p)) ohnePruefliste[p]++
  }
  ziele.sort((a, b) => a.id - b.id || a.plattform.localeCompare(b.plattform))
  return { ziele, jeAnbieter, ohnePruefliste }
}

/** Die Zeilen des Trockenlaufs. */
export function vollaufBericht({ ziele, jeAnbieter, ohnePruefliste }) {
  return [
    `Vollauf Rohdaten — Trockenlauf, nichts geschrieben (scharf: --vollauf --scharf)`,
    ...Object.entries(jeAnbieter).map(([p, n]) => `  ${p}: ${n} Titel`),
    `  zusammen: ${ziele.length} Einträge für die Prüfliste (Grund „${VOLLAUF_GRUND}“)`,
    `  ohne Prüfliste in der Erweiterung: ${Object.entries(ohnePruefliste).map(([p, n]) => `${p} ${n}`).join(', ')}`,
  ]
}
