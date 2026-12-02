// PreToolUse(Agent): lehnt einen Prüferauftrag (subagent_type "pruefer") ab, der für den PR-Kommentar ein eigenes Urteilsformat vorgibt.
// tools/liegegut.mjs (`urteile`: Zug-Freigabe, Merge-Reihe) liest nur eine erste Zeile „Prüfer … freigeben|ändern“; das vorgegebene
// „## Prüfer-Urteil für <kopf>: ok“ blieb bei PR 5708/5709 unlesbar (Lehre 02.12.2026). Das Muster kommt aus tools/pruefer-urteil.cjs,
// derselben Quelle wie der Leser. Geprüft werden nur Absätze, die vom PR-Kommentar sprechen: ein Urteil nur im Bericht liest liegegut nicht.
// require löst relative Pfade gegen diese Datei auf, nicht gegen das Arbeitsverzeichnis.
const QUELLE = '../../tools/pruefer-urteil.cjs'
// Zitate in „…“, “…”, "…" und `…`; je Treffer genau eine Gruppe gesetzt.
const ZITAT = /„([^“”\n]*)[“”]|“([^”\n]*)”|"([^"\n]*)"|`([^`\n]*)`/gu
const URTEILSWORT = /(?<!\p{L})(ok|frei|freigeben|ändern|aendern|approve|request-changes)(?!\p{L})/iu
// Wörter, die liegegut als Urteil des Agent-Prüfers nie liest.
const FREMDES_WORT = /(?<!\p{L})(ok|frei|aendern|approve|request-changes)(?!\p{L})/iu
// Ein Zitat ist erst mit Kopf-Merkmal eine Formatzeile; ein bloßes „ok“ prüft die Zeilenregel.
const FORMATZEILE = /Prüfer|Urteil|#|:|\*\*/u
const URTEIL_ERWAEHNT = /(?<!\p{L})Urteil/u
const KOMMENTAR = /Kommentar|comment|gh pr review/iu
const KEIN_KOMMENTAR = /nicht (?:als )?(?:PR-)?Kommentar|nicht kommentieren|keine?n? (?:PR-)?Kommentar/giu
// Satzteil ab „Bericht“ bis Satzende: ein Urteil für den Bericht an den Auftraggeber liest liegegut nicht.
const BERICHT_TEIL = /(?<!\p{L})Bericht\p{L}*.*?(?=\.\s+\p{Lu}|\.\s*$|;|$)/gu

/** Absätze (durch Leerzeile getrennt), die den PR-Kommentar nennen; verneinte Nennungen („nicht als PR-Kommentar“) zählen nicht. */
function kommentarAbsaetze(prompt) {
  return prompt.split(/\n\s*\n/).filter((a) => KOMMENTAR.test(a.replace(KEIN_KOMMENTAR, '')))
}

/** Fremde Urteilsformate eines Absatzes: Zitate mit Urteilswort, die der Leser nicht liest, und Zeilen „Urteil … ok/frei/aendern“. */
function fremdeFormateImAbsatz(absatz, urteilZeile) {
  const funde = []
  for (const zeile of absatz.split('\n').map((z) => z.replace(BERICHT_TEIL, ''))) {
    const zitate = [...zeile.matchAll(ZITAT)].map((m) => (m[1] ?? m[2] ?? m[3] ?? m[4]).trim())
    const fremd = zitate.filter((z) => URTEILSWORT.test(z) && FORMATZEILE.test(z) && !urteilZeile.test(z))
    if (fremd.length) funde.push(...fremd)
    else if (URTEIL_ERWAEHNT.test(zeile) && FREMDES_WORT.test(zeile)) funde.push(zeile.trim().slice(0, 120))
  }
  return funde
}

/** Alle fremden Formatvorgaben eines Auftrags (leer = durchlassen). */
function fremdeFormate(prompt, urteilZeile) {
  return kommentarAbsaetze(prompt).flatMap((a) => fremdeFormateImAbsatz(a, urteilZeile))
}

/** Verweigerungstext oder null. */
function pruefe(input) {
  if (input.tool_name !== 'Agent' && input.tool_name !== 'Task') return null
  const ti = input.tool_input || {}
  if (ti.subagent_type !== 'pruefer') return null
  const { URTEIL_ZEILE, URTEIL_FORMAT } = require(QUELLE)
  const funde = fremdeFormate(String(ti.prompt || ''), URTEIL_ZEILE)
  if (!funde.length) return null
  return `Urteilsformat-Tor: Der Prüferauftrag gibt für den PR-Kommentar ein eigenes Urteilsformat vor („${funde[0]}“). ` +
    `tools/liegegut.mjs (Zug-Freigabe, Merge-Reihe) liest nur die erste Zeile „${URTEIL_FORMAT}“ (.claude/agents/pruefer.md, „Runde und Urteil“). ` +
    'Formatvorgabe streichen oder genau dieses Format nennen.'
}

module.exports = { pruefe, fremdeFormate }
