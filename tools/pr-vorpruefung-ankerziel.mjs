/**
 * Teil der Vorprüfung (`pr-vorpruefung.mjs`), 22.12.2026: Trifft ein Mutationsanker nach dem PR noch dieselbe Quellzeile wie vorher?
 * Kommt der Suchtext mehrfach vor (`"2"`, `refs.find(`), findet der Läufer ihn auch auf einer falschen `zeile`. Der Mutant prüft dann still eine andere Stelle
 * (PRs 6822, 7155, 7246, 7370). Hier stehen die Listen, die der PR ändert, auch mit neu gesetzter `zeile`; unveränderte Einträge vergleicht `mutationsanker-zeilen.mjs`.
 * Soll ist die Zeile, die der Anker in der Basis traf, durch die Hunks des Diffs verschoben; verglichen wird mit der Zeile, die er jetzt trifft (`fundzeile`), nicht mit
 * seiner Nummer. Ausgenommen: geänderte oder gelöschte Zeilen, Anker, die hier oder in der Basis nichts trafen (die Ankerprüfung meldet sie), und Dubletten (zwei gleiche Mutanten auf einer Zeile: einer wird repariert).
 * Absicht: Zeile „Anker: absichtlich – Grund“ im PR-Text.
 */
import { leseDiff, neueZeile } from './lib/diff-lesen.mjs'
import { fundzeile } from './mutationsanker-bezug.mjs'
import { normalisiereListe, parseListeText } from './mutationslaeufer.mjs'

const LISTE = /^tools\/mutationen\/.*\.json$/
const MAX_ZEILEN = 12

/** Absichtlich umgesetzte Anker: eine Zeile „Anker: absichtlich – Grund“ im PR-Text. */
export const ankerAbsicht = (text) => /^Anker: absichtlich\s*[–-]\s*\S/m.test(text)

/** Anker einer Liste mit Zeile; `schluessel` ist über Verschiebungen gleich (Zeilenzahl im Namen gestrichen). Kaputte und Paar-Listen: leer (sie meldet `ankerRot`). */
function ankerVon(text) {
  if (text === null) return []
  let liste
  try {
    const roh = parseListeText(text)
    if (Array.isArray(roh) && roh.length > 0 && roh.every(Array.isArray)) return []
    liste = normalisiereListe(roh)
  } catch (e) {
    console.warn(`  ! Ankerziel: Mutantenliste nicht lesbar (${e.message}), sie meldet die Ankerprüfung`)
    return []
  }
  return liste.flatMap((m) =>
    m.aenderungen
      .filter((a) => typeof a.zeile === 'number')
      .map((a) => ({ name: m.name, datei: a.datei, anker: a, stelle: JSON.stringify([a.datei, a.suche, a.ersetze, a.zeile]), schluessel: JSON.stringify([m.name.replace(/:\d+/g, ':'), a.datei, a.suche, a.ersetze]) })),
  )
}

const nachSchluessel = (anker, feld) => {
  const je = new Map()
  for (const a of anker) je.set(a[feld], [...(je.get(a[feld]) ?? []), a])
  return je
}

/** Falsche Ankerziele einer Liste: `{ liste, name, datei, alt, ist, soll }`. */
export function falscheZiele(liste, neuText, altText, hunksVon, { lies, liesBasis }) {
  const alt = ankerVon(altText)
  const jeSchluessel = nachSchluessel(alt, 'schluessel')
  const jeStelle = nachSchluessel(alt, 'stelle')
  return ankerVon(neuText).flatMap((a) => {
    const vorher = jeSchluessel.get(a.schluessel) ?? []
    const hunks = hunksVon(a.datei)
    if (vorher.length !== 1 || !hunks || jeStelle.get(vorher[0].stelle).length > 1) return []
    const traf = fundzeile(liesBasis(a.datei) ?? '', vorher[0].anker)
    const ist = fundzeile(lies(a.datei) ?? '', a.anker)
    if (traf === null || ist === null) return []
    const soll = neueZeile(hunks, traf)
    return soll === null || soll === ist ? [] : [{ liste, name: a.name, datei: a.datei, alt: traf, ist, soll }]
  })
}

/** Roter Befund (höchstens einer) zu den Mutantenlisten, die der Diff ändert. `lies`/`liesBasis` liefern Text oder null. */
export function ankerZielRot({ nameStatus, diff, text, lies, liesBasis }) {
  if (ankerAbsicht(text)) return []
  const listen = nameStatus.split('\n').map((z) => z.split('\t')).filter(([s, p]) => s === 'M' && LISTE.test(p ?? '')).map(([, p]) => p)
  if (!listen.length) return []
  const dateien = leseDiff(diff)
  const funde = listen.flatMap((l) => falscheZiele(l, lies(l), liesBasis(l), (d) => dateien.get(d)?.hunks, { lies, liesBasis }))
  if (!funde.length) return []
  const zeilen = funde.slice(0, MAX_ZEILEN).map((f) => `  ${f.liste}: „${f.name}“: ${f.datei} zeile ${f.ist}, richtig ${f.soll} (vorher ${f.alt})`)
  if (funde.length > MAX_ZEILEN) zeilen.push(`  … und ${funde.length - MAX_ZEILEN} weitere`)
  return [`Mutationsanker zeigen nach dem PR auf eine andere Quellzeile, der Mutant prüft dort etwas anderes (${funde.length}):\n${zeilen.join('\n')}\nDie zeile in der Liste (und im Namen) auf „richtig“ setzen. Umgesetzt mit Absicht? Zeile „Anker: absichtlich – Grund“ in den PR-Text.`]
}
