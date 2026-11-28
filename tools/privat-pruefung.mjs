/**
 * Privat-Prüfung für öffentliche Auftrags-Issues: nennt die ART jedes Treffers, nie den Text.
 * Kern ohne Node-Abhängigkeit (reine Funktion); `PRIVAT_MUSTER` (kommagetrennte Wörter, GitHub-Secret bzw. Cloud-Umgebungsvariable,
 * steht nie im Repo) kommt als Parameter.
 * Vorab wird der Text NFKC-normalisiert (Volltext-@ und -Ziffern) und `%40` zu `@` gelesen. Bekannte Grenzen: Token ohne Kennung (reine
 * Buchstaben-Base64), sonstige URL-Kodierung, bewusst verschleierte Schreibweisen; ein Treffer ist ein Verdacht, kein Beweis.
 */

export const ERLAUBTE_MAIL = 'kontakt@anime-kalender.de'

const REGELN = [
  ['Mailadresse', (t) => (t.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g) ?? []).some((m) => m.toLowerCase() !== ERLAUBTE_MAIL)],
  // C:\Users, C:/Users, Git-Bash /c/Users, Mac/Linux /Users/ am Wortanfang, URL-kodiert %5CUsers und %2FUsers.
  ['Windows-Benutzerpfad', (t) => /[A-Za-z]:[\\/]+Users[\\/]|(?:^|[\s"'(=])\/(?:[a-z]\/)?Users\/|%5CUsers|%2FUsers/i.test(t)],
  // Hex ab 41 Zeichen: eine Git-SHA (40) bleibt erlaubt. Bearer nur mit Ziffer im Wert („Bearer authentication“ ist Prosa).
  ['Token', (t) => /\bgh[pousr]_[A-Za-z0-9]{16,}|github_pat_[A-Za-z0-9_]{16,}|\bsk-[A-Za-z0-9_-]{16,}|\bBearer\s+(?=[A-Za-z0-9._~+/=-]*\d)[A-Za-z0-9._~+/=-]{8,}|\b[0-9a-f]{41,}\b|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}|\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/i.test(t)],
  // Ohne „/“ und „-“ in der Klasse: Pfade und Bindestrich-Namen zerfallen in kurze Teile.
  ['lange Zeichenfolge', (t) => (t.match(/[A-Za-z0-9+_]{40,}={0,2}/g) ?? []).some((s) => /[A-Z]/.test(s) && /[a-z]/.test(s) && /\d/.test(s))],
  // „$“ nur mit Dezimal-/Tausenderform (1,2 / 1.200), mindestens zwei Ziffern oder Betragswort („$1“ in Skripten ist kein Betrag); „€“ immer.
  ['Geldbetrag', (t) => /€\s?\d|\$\s?(?:\d+[.,]\d{1,2}|\d{2,}|\d+\s?(?:Mio|k|Euro|Dollar|EUR|USD)\b)|\b(?:EUR|USD)\s?\d|\d[\d.,]*\s?(?:[€$]|(?:Euro|EUR|Dollar|USD)\b)/i.test(t)],
]

/** Arten der Treffer (ohne Doppelte, leer = sauber). `privatMuster`: kommagetrennte Wörter, Groß-/Kleinschreibung egal, wörtlich (kein Regex). */
export function pruefePrivat(text, privatMuster = '') {
  const gelesen = text.normalize('NFKC').replace(/%40/gi, '@')
  const arten = REGELN.filter(([, trifft]) => trifft(gelesen)).map(([art]) => art)
  const eigene = privatMuster.split(',').map((m) => m.trim().toLowerCase()).filter(Boolean)
  const klein = gelesen.toLowerCase()
  if (eigene.some((m) => klein.includes(m))) arten.push('eigenes Muster')
  return arten
}
