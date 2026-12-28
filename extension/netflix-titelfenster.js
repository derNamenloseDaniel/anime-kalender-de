/*
  **Was das Netflix-Titelfenster über seinen Titel sagt** (28.12.2026): die eigene Handlung („Abspielen“ oder „Erinnern“) und ob
  es ein Film ist. Eigene Datei, weil `melder.js` über der Zeilengrenze liegt (check:umfang). Lädt laut Manifest vor `melder.js`.

  Anlass: Drachenzähmen leicht gemacht (`/title/70109893`) kam nur aus dem Stand des Workers, galt still als Serie und wartete 20 s
  auf eine Folgenliste, die ein Film nie hat.

  Belegt sind die Fenstertexte aus dem Bericht vom 18.11.2026 (`dialoge.anfang`): „Abspielen / 2024 / 24 Min. / HD …“ (Film) und
  „Erinnern“ mit Leerzeile. Einen Typ liefert der Leser auf der Titelseite nicht (`__typename` nur für Staffeln und Folgen).
*/

/** Ab dieser Überschrift stehen im Fenster fremde Titel. */
const FENSTER_VORSCHLAEGE = /^(?:Ähnliche Titel|More Like This)$/
const FENSTER_HANDLUNG = /^(?:Abspielen|Play|Erinnern|Remind me)$/
const FENSTER_JAHR = /^(?:19|20)\d{2}$/
const FENSTER_LAUFZEIT = /^(?:\d+\s*Std\.(?:\s*\d+\s*Min\.)?|\d+\s*Min\.)$/

/** Die Zeilen jedes Titelfensters mit Inhalt, ohne die Vorschläge darunter. */
const fensterZeilen = (doc) =>
  [...(doc.querySelectorAll?.('[role="dialog"]') ?? [])]
    .map((d) => (d.innerText ?? '').trim())
    .filter(Boolean)
    .map((text) => {
      const zeilen = text.split('\n').map((z) => z.trim())
      const ende = zeilen.findIndex((z) => FENSTER_VORSCHLAEGE.test(z))
      return ende < 0 ? zeilen : zeilen.slice(0, ende)
    })

/**
 * Ist „Erinnern“ die eigene Handlung des Titels? `null` ohne Fenster mit Inhalt: dann entscheidet der Seitentext wie bisher.
 * Hinter dem Fenster liegt die Startseite; ihr „Erinnern“ gehört einem anderen Titel.
 */
globalThis.akNetflixErinnernImTitelfenster = (doc) => {
  const fenster = fensterZeilen(doc)
  if (!fenster.length) return null
  return fenster.some((zeilen) => /^(?:Erinnern|Remind me)$/.test(zeilen.find((z) => FENSTER_HANDLUNG.test(z)) ?? ''))
}

/** Sicher ein Film: Im Kopf des Fensters folgt auf das Jahr die Laufzeit (bei Serien Staffeln oder Folgen), und die Seite zeigt keine Folge. */
const filmLautFenster = (doc) => {
  if (doc.querySelector?.('[data-uia*="episode"]')) return false
  return fensterZeilen(doc).some((zeilen) => {
    const leer = zeilen.indexOf('')
    const kopf = leer < 0 ? zeilen : zeilen.slice(0, leer)
    return kopf.some((z, i) => FENSTER_JAHR.test(z) && FENSTER_LAUFZEIT.test(kopf[i + 1] ?? ''))
  })
}

/**
 * `film`, `serie` oder `offen`. Die Prüfliste entscheidet; schweigt sie (`film: null`, älterer Stand des Workers, oder kein Eintrag),
 * gilt nur ein sicher erkanntes Fenster, sonst bleibt es offen. Ein so erkannter Film steht danach im Eintrag und geht den Filmweg.
 * Führt die Liste eine Serie und zeigt das Fenster einen Film, richtet sich nur die Anzeige danach: gemeldet wird, was die Liste führt.
 */
globalThis.akNetflixTitelArt = (eintrag, doc) => {
  const staffeln = eintrag?.staffeln ?? []
  const einzige = staffeln.length === 1 ? staffeln[0] : null
  if (einzige?.film) return 'film'
  if (filmLautFenster(doc)) {
    if (einzige && typeof einzige.film !== 'boolean') einzige.film = true
    return 'film'
  }
  return staffeln.length > 1 || einzige?.film === false ? 'serie' : 'offen'
}
