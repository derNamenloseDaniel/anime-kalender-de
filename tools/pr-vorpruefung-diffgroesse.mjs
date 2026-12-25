/**
 * Teil der Vorprüfung (`pr-vorpruefung.mjs`), 22.12.2026: Passt der Diff in die Eingabe des Prüfers? Ist er nach dem Stubben größer als GRENZE_GESAMT,
 * lautet das Urteil zwingend „aendern“ (13 Urteile seit dem 14.12.2026, z. B. PRs 7072, 7560, 7610). Gerechnet wird mit derselben Funktion wie im Prüfer (`baueDiff`).
 */
import { baueDiff, GRENZE_GESAMT, ladeQuellen } from './pr-diff-bauen.mjs'

/**
 * Die Quellen-Liste, mit der der Prüfer stubbt: Er liest sie von main, nicht aus dem PR. Eine Datendatei, die erst dieser PR einträgt, steht für ihn
 * ungekürzt im Diff (PR 8149, 25.12.2026: 4,6 MB, der Code dahinter war abgeschnitten). `lies(objekt)` gibt den Text eines Git-Objekts oder null.
 */
export function quellenDesPruefers(lies) {
  const text = lies('origin/main:tools/quellen-liste.sh')
  return text === null ? null : ladeQuellen(text)
}

const zaehle = (patch, zeichen) => patch.split('\n').filter((z) => z.startsWith(zeichen)).length

/** Dateiobjekte wie von `gh api …/pulls/N/files` aus `git diff -M` (Pfade ungequotet: `core.quotepath=false`). */
export function dateienAusDiff(diff) {
  return diff.split(/^(?=diff --git )/m).filter((b) => b.startsWith('diff --git ')).map((block) => {
    const ab = block.search(/^@@ /m)
    const kopf = ab < 0 ? block : block.slice(0, ab)
    const patch = ab < 0 ? '' : block.slice(ab).replace(/\n$/, '')
    const alt = /^rename from (.*)$/m.exec(kopf)?.[1]
    const neu = /^rename to (.*)$/m.exec(kopf)?.[1] ?? /^\+\+\+ b\/(.*?)\t?$/m.exec(kopf)?.[1] ?? /^--- a\/(.*?)\t?$/m.exec(kopf)?.[1] ?? /^diff --git a\/.* b\/(.*)$/m.exec(kopf)[1]
    const status = alt ? 'renamed' : /^new file/m.test(kopf) ? 'added' : /^deleted file/m.test(kopf) ? 'removed' : 'modified'
    return { filename: neu, ...(alt ? { previous_filename: alt } : {}), status, patch, additions: zaehle(patch, '+'), deletions: zaehle(patch, '-') }
  })
}

/** Roter Befund, wenn der Prüfer den Diff nicht vollständig bekäme; nennt die größten Dateien. `inhalt(d)` liefert den Dateitext am Kopf oder null. */
export function diffGroesseRot(diff, quellen, inhalt) {
  if (Buffer.byteLength(diff) <= GRENZE_GESAMT) return []
  const dateien = dateienAusDiff(diff)
  const { zustand, gestubbt, verschiebung } = baueDiff(dateien, quellen, () => null, inhalt)
  if (zustand === 'ok') return []
  const weg = new Set([...gestubbt, ...verschiebung])
  const groesste = dateien.filter((d) => !weg.has(d.filename)).map((d) => ({ name: d.filename, kb: Math.round(Buffer.byteLength(d.patch) / 1000) })).sort((a, b) => b.kb - a.kb).slice(0, 5)
  return [`Diff zu groß für den Prüfer (Grenze ${GRENZE_GESAMT / 1000} KB nach dem Stubben), das Urteil wäre zwingend „aendern“. PR teilen, reine Ergänzung zuerst; eine neue Datendatei wird erst gekürzt, wenn ihre Zeile in tools/quellen-liste.sh auf main steht. Größte Dateien: ${groesste.map((d) => `${d.name} (${d.kb} KB)`).join(', ')}.`]
}
