/**
 * Marke „[Prüfung rot]“ fällt von selbst (25.11.2026): `tools/rote-sammler-erneut.sh` prüft einen markierten Sammler-PR neu (PR-Stand gemergt mit aktuellem main,
 * `quellen_pruefen` plus `quellen_neue_fehler`); hier steht nur die Entscheidung daraus und der Wortlaut des Kommentars.
 *
 * Befund: `gruen` (Prüfung grün), `gleich` (rot, aber nur aus Gründen, die main selbst hat), `neu` (rot mit neuen Fehlern), `konflikt` (Merge mit main nicht möglich),
 * `bau-offen` (check:logic grün oder wie main, aber der PR war am Probebau rot: den fährt diese Neuprüfung nicht, siehe `befundMitProbebau`).
 * Aufruf: `echo "<Text>" | node tools/rote-sammler-erneut.mjs entscheide <befund> <Kommentardatei>` schreibt den Kommentar, gibt `freigeben` oder `bleibt` aus;
 *         `node tools/rote-sammler-erneut.mjs ohne-marke "<Titel>"` gibt den Titel ohne Marke aus.
 */
import { writeFileSync } from 'node:fs'
import { MARKE } from './rote-sammler-prs.mjs'

/** Kennzeile im Kommentar: Der Lauf aktualisiert genau diesen einen Kommentar, statt je Durchgang einen neuen anzulegen. */
export const KOMMENTAR_KENNUNG = '<!-- sammler-rot-erneut -->'
const ZEILEN_MAX = 20

/** Der Probebau (`tools/quellen-bauprobe.sh`) beginnt jede seiner roten Meldungen mit „Der Probebau“; sie steht im PR-Text. */
export const istProbebauRot = (body) => /^Der Probebau /m.test(String(body ?? ''))

/**
 * Anlass 18.12.2026: Neun Probebau-PRs (5688, 5691, 5753, 5754, 5877, 5878, 5995, 7213, 7216) bekamen bei der Neuprüfung „grün“, acht wurden gemergt und alle acht vom
 * Bestandsbau zurückgenommen. Die Neuprüfung fährt nur `check:logic` (liest nie `public/data`), der Probebau baut den Datensatz und fährt `check:bestand`: ein „grün“
 * der Neuprüfung sagt über ein Probebau-Rot nichts. Solche PRs bleiben markiert, bis der nächste Sammel-Lauf auf frischem main neu baut und sie ablöst.
 */
export const befundMitProbebau = (befund, body) => ((befund === 'gruen' || befund === 'gleich') && istProbebauRot(body) ? 'bau-offen' : befund)

export const ohneMarke = (titel) => (titel.startsWith(MARKE) ? titel.slice(MARKE.length).trimStart() : titel)

/** `freigeben` nur, wenn der Stand geprüft werden konnte und keine neuen Fehler hat; ein Konflikt bleibt rot (der nächste Sammel-Lauf holt auf frischem main neu). */
export function entscheide(befund, text = '') {
  const zeilen = text.split('\n').filter(Boolean).slice(0, ZEILEN_MAX).join('\n')
  if (befund === 'gruen') return { freigeben: true, kommentar: `${KOMMENTAR_KENNUNG}\nNeu geprüft auf dem aktuellen main: die Datenprüfungen sind grün. Die Marke ist entfernt; der Daten-Merge nimmt den PR mit.` }
  if (befund === 'gleich') return { freigeben: true, kommentar: `${KOMMENTAR_KENNUNG}\nNeu geprüft auf dem aktuellen main: rot sind nur Prüfungen, die auf main selbst rot sind. Der Fund bringt keine neuen Fehler; die Marke ist entfernt, der Daten-Merge nimmt den PR mit.` }
  if (befund === 'konflikt') return { freigeben: false, kommentar: `${KOMMENTAR_KENNUNG}\nNeu prüfen ging nicht: der Zweig lässt sich nicht konfliktfrei mit dem aktuellen main zusammenführen. Die Marke bleibt; der nächste Sammel-Lauf holt auf frischem main neu und löst diesen PR ab.` }
  if (befund === 'neu') return { freigeben: false, kommentar: `${KOMMENTAR_KENNUNG}\nNeu geprüft auf dem aktuellen main: weiter rot, mit Fehlern, die erst der Fund bringt. Die Marke bleibt.\n\n\`\`\`\n${zeilen}\n\`\`\`` }
  if (befund === 'bau-offen') return { freigeben: false, kommentar: `${KOMMENTAR_KENNUNG}\nNeu geprüft auf dem aktuellen main: \`check:logic\` ist grün, aber der PR war am Probebau (Datensatzbau und \`check:bestand\`) rot, und den fährt diese Neuprüfung nicht. Die Marke bleibt; der nächste Sammel-Lauf baut auf frischem main neu und löst diesen PR ab.` }
  throw new Error(`Unbekannter Befund: ${befund}`)
}

/* `probebau-befund <befund>`: der PR-Text kommt auf stdin, ausgegeben wird der Befund nach `befundMitProbebau`. */
if (process.argv[2] === 'probebau-befund') {
  const body = await new Promise((fertig) => {
    let b = ''
    process.stdin.on('data', (d) => (b += d))
    process.stdin.on('end', () => fertig(b))
  })
  console.log(befundMitProbebau(process.argv[3], body))
}
if (process.argv[2] === 'ohne-marke') console.log(ohneMarke(process.argv[3] ?? ''))
if (process.argv[2] === 'entscheide') {
  const text = await new Promise((fertig) => {
    let t = ''
    process.stdin.on('data', (d) => (t += d))
    process.stdin.on('end', () => fertig(t))
  })
  const { freigeben, kommentar } = entscheide(process.argv[3], text)
  writeFileSync(process.argv[4], `${kommentar}\n`)
  console.log(freigeben ? 'freigeben' : 'bleibt')
}
