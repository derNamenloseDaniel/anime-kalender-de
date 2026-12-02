// Eine Quelle für das Urteil des Agent-Prüfers im PR-Kommentar (.claude/agents/pruefer.md, „Runde und Urteil“).
// Leser: tools/liegegut.mjs (`urteile`, Zug-Freigabe und Merge-Reihe); Tor: .claude/hooks/urteilsformat-tor.js. Ohne Importe,
// damit der Hook (CommonJS) und die ESM-Werkzeuge sie gleich laden.

/** Erste Zeile eines Urteils: beginnt mit „Prüfer“, das Urteil ist „freigeben“ oder „ändern“ (ohne m-Flag: nur die erste Zeile). */
const URTEIL_ZEILE = /^Prüfer(?!\p{L}).*?(?<!\p{L})(freigeben|ändern)(?!\p{L})/iu

/** Geprüfter Kopf im Urteil. */
const URTEIL_KOPF = /Kopf ([0-9a-f]{7,40})/

/** Das Format in Worten, für Meldungen. */
const URTEIL_FORMAT = 'Prüfer Runde N: freigeben|ändern (Kopf <sha>)'

module.exports = { URTEIL_ZEILE, URTEIL_KOPF, URTEIL_FORMAT }
