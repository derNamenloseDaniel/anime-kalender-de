/**
 * Urteil ohne Modellaufruf (26.12.2026): Ist die PR-Prüfkette des Kopfes rot oder überlebt in der Mutationsprobe ein Mutant, steht
 * „ändern“ schon fest; ein bezahlter Prüfer-Lauf schriebe nur dasselbe auf. Aufruf (pr-pruefer.yml, Fassung von main, vor den Claude-Schritten):
 *
 *   node tools/pr-pruefer-mechanisch.mjs <prüfordner> <kopf-sha>     (Exit immer 0; gibt bei Treffer `mechanisch=1` aus)
 *
 * Bei Treffer schreibt es `urteil.json` und `protokoll.md`; den Kommentar in der gewohnten Form erzeugt der Schritt „Protokoll und Freigabe“.
 * Die Zeile `<!-- pruefer-mechanisch: … -->` im Protokoll trennt das Urteil von einer Prüfrunde: tools/pr-pruefer-modus.mjs zählt es nicht
 * (sonst prüfte die nächste Runde nur noch Auflagen, statt voll), tools/pr-pruefer-nach-kette.mjs prüft nach grüner Kette neu.
 * Im Zweifel (Datei fehlt, anderer Kopf, Kette offen, Basis offen, nur der Sammeljob rot) kein Treffer: dann urteilt der Prüfer wie bisher.
 */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const MARKE_MECHANISCH = /^<!-- pruefer-mechanisch: ([a-z]+(?:,[a-z]+)*) -->$/m
/** Der Sammeljob ist auch ohne roten Teiljob rot (Zug-Tor, abgebrochener Teiljob), der Sammler-Wächter sagt nichts über den PR. */
const OHNE_AUSSAGE = ['PR-Prüfkette', 'Zweig daten/ nur für Sammler']
const ROT = ['failure', 'timed_out']
const HOECHSTENS = 8

/** Gründe eines Urteils, null bei keiner Aussage: { jobs: [{ name, eintraege }] }. `stand` = kettenlog-stand.json. */
export function roteKette(stand, kopf) {
  if (stand?.kopf !== kopf || stand.basisOffen || !ROT.includes(stand.lauf?.conclusion)) return null
  const jobs = (stand.jobs ?? [])
    .filter((j) => ROT.includes(j.conclusion) && !OHNE_AUSSAGE.includes(j.name))
    .map((j) => ({ name: j.name, eintraege: (stand.rot ?? []).find((r) => r.job === j.name)?.eintraege ?? [] }))
  return jobs.length ? { jobs } : null
}

/** Listen der Mutationsprobe zum Kopf mit Überlebenden: [{ liste, anzahl, namen }]; `text` = mutationsprobe.txt. */
export function ueberlebende(text, kopf) {
  if (!String(text ?? '').startsWith(`Mutationsprobe zum Kopf ${kopf} `)) return []
  const aus = []
  for (const abschnitt of String(text).split('\n### ').slice(1)) {
    const zeile = /^Überlebende: (\d+) von \d+$/m.exec(abschnitt)
    if (!zeile || Number(zeile[1]) === 0) continue
    // Kontrollen (ohne Änderung, Spalte Dateien „-“) sind erwartet grün.
    const namen = [...abschnitt.matchAll(/^\| \d+ \| (.*?) \| (?!- \|)[^|]* \| GRÜN(?: \([^|]*\))? \|/gm)].map((m) => m[1])
    aus.push({ liste: abschnitt.split('\n')[0], anzahl: Number(zeile[1]), namen })
  }
  return aus
}

// Namen stammen aus dem Lauf des PR-Codes: keine Markdown-Auszeichnung, keine HTML-Marken, keine Erwähnungen.
const sauber = (t) => String(t).replace(/[\u0000-\u001f\u007f<>*`@|\\[\]]+/g, ' ').trim().slice(0, 160)
const kappe = (liste) => [...liste.slice(0, HOECHSTENS), ...(liste.length > HOECHSTENS ? [`… und ${liste.length - HOECHSTENS} weitere`] : [])]

/** Das Protokoll; `rot` aus roteKette (oder null), `mutanten` aus ueberlebende. */
export function protokoll(rot, mutanten) {
  const arten = [...(rot ? ['kette'] : []), ...(mutanten.length ? ['mutanten'] : [])]
  const punkte = []
  for (const j of rot?.jobs ?? []) punkte.push(`Kette rot im Job „${sauber(j.name)}“${j.eintraege.length ? `: ${kappe(j.eintraege).map(sauber).join('; ')}` : ''}.`)
  for (const m of mutanten) punkte.push(`Überlebende Mutanten in ${sauber(m.liste)} (${m.anzahl})${m.namen.length ? `: ${kappe(m.namen).map(sauber).join('; ')}` : ''}.`)
  return [
    'Urteil ohne Modellaufruf: Diese Punkte stehen schon fest. Inhaltlich geprüft wird der PR erst, wenn sie behoben sind.',
    '',
    '## Befunde',
    ...punkte.map((p, i) => `${i + 1}. ${p}`),
    '',
    `<!-- pruefer-mechanisch: ${arten.join(',')} -->`,
    '',
  ].join('\n')
}

const lies = (datei) => {
  try {
    return fs.readFileSync(datei, 'utf8')
  } catch {
    return ''
  }
}

/** Schreibt bei Treffer urteil.json und protokoll.md in `ordner`; true bei Treffer. */
export function lauf(ordner, kopf) {
  let stand = null
  try {
    stand = JSON.parse(lies(path.join(ordner, 'kettenlog-stand.json')))
  } catch {
    stand = null
  }
  const rot = roteKette(stand, kopf)
  const mutanten = ueberlebende(lies(path.join(ordner, 'mutationsprobe.txt')), kopf)
  if (!rot && !mutanten.length) return false
  fs.writeFileSync(path.join(ordner, 'protokoll.md'), protokoll(rot, mutanten))
  fs.writeFileSync(path.join(ordner, 'urteil.json'), JSON.stringify({ urteil: 'aendern', sha: kopf }))
  return true
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [ordner, kopf] = process.argv.slice(2)
  try {
    if (ordner && /^[0-9a-f]{40}$/.test(kopf ?? '') && lauf(ordner, kopf)) console.log('mechanisch=1')
  } catch (e) {
    console.error(`Urteil ohne Modell nicht möglich, Prüfer urteilt: ${e.message}`)
  }
}
