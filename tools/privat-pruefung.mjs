/**
 * Privat-Prüfung für öffentliche Auftrags-Issues: nennt die ART jedes Treffers, nie den Text.
 * Kern ohne Node-Abhängigkeit (reine Funktion); `PRIVAT_MUSTER` (kommagetrennte Wörter, GitHub-Secret bzw. Cloud-Umgebungsvariable,
 * steht nie im Repo) kommt als Parameter.
 */

export const ERLAUBTE_MAIL = 'kontakt@anime-kalender.de'

/** Einmal URL-dekodieren (kaputte Folgen bleiben stehen), dazu Unicode NFKC (Breitzeichen ＠ → @); NFKC davor fängt ％４０. */
export function normalisiere(text) {
  const dekodiert = text.normalize('NFKC').replace(/(?:%[0-9a-f]{2})+/gi, (s) => { try { return decodeURIComponent(s) } catch { return s } })
  return dekodiert.normalize('NFKC')
}

// Pfadanfang: Zeilenanfang oder Trenner davor, damit `docs/home/x` kein Benutzerpfad ist.
const PFAD_ANFANG = '(?:^|[\\s"\'`(=<\\[,;])'
// Geldformat mit Dezimal- oder Tausenderstellen: `$1` (Rückverweis) und `$HOME` sind keine Beträge.
const FORMAT = '\\d{1,3}(?:[.,]\\d{3})+(?:[.,]\\d{1,2})?|\\d+[.,]\\d{1,2}'

const REGELN = [
  ['Mailadresse', (t) => (t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g) ?? []).some((m) => m.toLowerCase() !== ERLAUBTE_MAIL)],
  ['Windows-Benutzerpfad', (t) => /[A-Za-z]:[\\/]+Users[\\/]/i.test(t) || new RegExp(`${PFAD_ANFANG}/(?:[a-z]/Users|Users|home)/[^\\s/]+`, 'i').test(t)],
  // Hex ab 41 Zeichen: eine Git-SHA (40) bleibt erlaubt. Bearer nur mit Ziffer im Wert („Bearer authentication“ ist Prosa).
  ['Token', (t) => /\bgh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|\bsk-[A-Za-z0-9_-]{16,}|\bBearer\s+(?=[A-Za-z0-9._~+/=-]*\d)[A-Za-z0-9._~+/=-]{8,}|\b[0-9a-f]{41,}\b|\beyJ[\w-]{5,}\.[\w-]{5,}\.[\w-]{5,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/i.test(t)],
  // Base64-Zeichen ohne Pfadtrenner; ab 4 Ziffern, damit camelCase-Bezeichner (0–3 Ziffern) Prosa bleiben.
  ['lange Zeichenfolge', (t) => (t.match(/[A-Za-z0-9+]{40,}={0,2}/g) ?? []).some((s) => /[A-Z]/.test(s) && /[a-z]/.test(s) && (s.match(/\d/g) ?? []).length >= 4)],
  ['Geldbetrag', (t) => new RegExp(`(?:€|\\b(?:EUR|USD))\\s?\\d|\\d[\\d.,]*\\s?(?:€|(?:Euro|EUR|Dollar|USD)\\b)|\\$\\s?(?:${FORMAT})|(?:${FORMAT})\\s?\\$`, 'i').test(t)],
]

/** Arten der Treffer (ohne Doppelte, leer = sauber). `privatMuster`: kommagetrennte Wörter, Groß-/Kleinschreibung egal, wörtlich (kein Regex). */
export function pruefePrivat(text, privatMuster = '') {
  const norm = normalisiere(text)
  const arten = REGELN.filter(([, trifft]) => trifft(norm)).map(([art]) => art)
  const eigene = privatMuster.split(',').map((m) => m.trim().toLowerCase()).filter(Boolean)
  const klein = norm.toLowerCase()
  if (eigene.some((m) => klein.includes(m))) arten.push('eigenes Muster')
  return arten
}
