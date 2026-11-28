/**
 * Privat-Prüfung für öffentliche Auftrags-Issues: nennt die ART jedes Treffers, nie den Text.
 * Kern ohne Node-Abhängigkeit (reine Funktion); `PRIVAT_MUSTER` (kommagetrennte Wörter, GitHub-Secret bzw. Cloud-Umgebungsvariable,
 * steht nie im Repo) kommt als Parameter.
 */

export const ERLAUBTE_MAIL = 'kontakt@anime-kalender.de'

const REGELN = [
  ['Mailadresse', (t) => (t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g) ?? []).some((m) => m.toLowerCase() !== ERLAUBTE_MAIL)],
  ['Windows-Benutzerpfad', (t) => /[A-Za-z]:[\\/]+Users[\\/]/i.test(t)],
  // Hex ab 41 Zeichen: eine Git-SHA (40) bleibt erlaubt.
  ['Token', (t) => /\bgh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|\bsk-[A-Za-z0-9_-]{16,}|\bBearer\s+[A-Za-z0-9._~+/=-]{8,}|\b[0-9a-f]{41,}\b/i.test(t)],
  ['lange Zeichenfolge', (t) => (t.match(/[A-Za-z0-9+/_-]{40,}={0,2}/g) ?? []).some((s) => /[A-Z]/.test(s) && /[a-z]/.test(s) && /\d/.test(s))],
  ['Geldbetrag', (t) => /(?:[€$]|\b(?:EUR|USD))\s?\d|\d[\d.,]*\s?(?:[€$]|(?:Euro|EUR|Dollar|USD)\b)/i.test(t)],
]

/** Arten der Treffer (ohne Doppelte, leer = sauber). `privatMuster`: kommagetrennte Wörter, Groß-/Kleinschreibung egal, wörtlich (kein Regex). */
export function pruefePrivat(text, privatMuster = '') {
  const arten = REGELN.filter(([, trifft]) => trifft(text)).map(([art]) => art)
  const eigene = privatMuster.split(',').map((m) => m.trim().toLowerCase()).filter(Boolean)
  const klein = text.toLowerCase()
  if (eigene.some((m) => klein.includes(m))) arten.push('eigenes Muster')
  return arten
}
