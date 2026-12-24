/**
 * Ratsche für die Sperrbreite des Bestandsbaus (26.10.2026): Ein roter Wächter in `tools/check-bestand-liste.txt` hielt bisher den ganzen
 * Datensatz zurück (84 rote Bestandsbauten in 7 Tagen, einer 5 Stunden), außer er nannte die betroffenen Titel (`melde`, Quarantäne,
 * `tools/quarantaene.mjs`). Jeder Wächter mit einem möglichen Fehlerausgang muss deshalb Titel melden — oder steht mit Grund in
 * `tools/bestand-ohne-marke.json`. Die Liste darf nur sinken; ein neuer Wächter ohne Marke und ohne Eintrag macht den Test rot.
 * Der Wächter selbst wird als Syntaxbaum gelesen (kein Regex): Aufruf eines der Helfer aus `MARKEN_AUFRUFE` irgendwo in der Datei.
 * Ob die Marke auch den richtigen Titel nennt, sagt der Syntaxbaum nicht; das prüfen `tools/quarantaene-pruefungen.test.ts` und
 * `tools/bestand-nennt-titel.test.ts` an Kulissen.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { zaehleFehlerAusgaenge } from './bestand-verstoss-zeile.mjs'

/** `meldeNeueTreffer` (`pipeline/lib/kalender-plausibilitaet-grenzen.ts`) und `markenZeile` (`tools/quarantaene.mjs`) drucken dieselbe Marke. */
const MARKEN_AUFRUFE = new Set(['melde', 'meldeVerletzte', 'meldeTitel', 'meldeNeueTreffer', 'markenZeile'])

/** Ruft die Datei einen der Helfer auf? Namensräume und Aliase zählen nicht (dann steht der Wächter in der Liste und fällt auf). */
export function hatMarke(quelltext, dateiname = 'x.ts') {
  const quelle = ts.createSourceFile(dateiname, quelltext, ts.ScriptTarget.Latest, true)
  let gefunden = false
  const besuche = (k) => {
    if (ts.isCallExpression(k) && ts.isIdentifier(k.expression) && MARKEN_AUFRUFE.has(k.expression.text)) gefunden = true
    ts.forEachChild(k, besuche)
  }
  besuche(quelle)
  return gefunden
}

/**
 * Einträge der Ausnahmeliste, deren Grund nichts erklärt: fehlt, unter 40 Zeichen, steht wortgleich an einem zweiten Wächter oder verspricht nur,
 * die Marke später nachzurüsten. Rückgabe: ihre Dateien in Listenreihenfolge.
 */
export function schwacheGruende(eintraege) {
  const zahl = new Map()
  for (const { grund } of eintraege) zahl.set(grund, (zahl.get(grund) ?? 0) + 1)
  return eintraege.filter(({ grund }) => typeof grund !== 'string' || grund.length < 40 || zahl.get(grund) > 1 || /sobald der Wächter Titel meldet/.test(grund)).map((e) => e.datei)
}

/** Die Wächter der Liste (Zeilen ohne `#`), die rot enden können und keine Marke melden. */
export function ohneMarke(wurzel) {
  const liste = readFileSync(join(wurzel, 'tools/check-bestand-liste.txt'), 'utf8')
    .split('\n')
    .map((z) => z.trim())
    .filter((z) => z && !z.startsWith('#'))
  return liste.filter((datei) => {
    const text = readFileSync(join(wurzel, datei), 'utf8')
    return zaehleFehlerAusgaenge(text, datei) > 0 && !hatMarke(text, datei)
  })
}
