/**
 * **Ein Takt, der im verdeckten Tab ruht** (17.12.2026, Takt-Wache `tools/takt-wache.mjs`). Am 16.12.2026 lief ein Takt der
 * Erweiterung im Hintergrund-Tab ungebremst weiter (Daniel: „solche performance probleme sind in zukunft absolut zu vermeiden“).
 *
 * `akSichtbarerTakt(rumpf, ms, { auchVerdeckt })` ruft `rumpf` alle `ms` Millisekunden wie `setInterval`, solange die Seite
 * sichtbar ist. Ist sie verdeckt (`document.hidden`), hält der nächste Schlag den Takt an; wird sie wieder sichtbar, läuft
 * `rumpf` sofort einmal (was sich verdeckt geändert hat, kommt ohne Wartezeit an) und der Takt geht weiter.
 * `auchVerdeckt()` hält ihn auch verdeckt am Laufen, solange es wahr ist: Ein Durchgang darf nicht stehen bleiben, weil Daniel
 * den Tab wechselt; dasselbe gilt für den Lauf von Hand (`akHandlauf`). Gelesen wird es nur, wenn die Seite verdeckt ist. Ein Durchgang beginnt nur per Klick im sichtbaren Tab,
 * ein ruhender Takt verpasst also keinen Anfang; lädt die Seite verdeckt mit laufendem Durchgang neu, läuft er von Beginn an.
 *
 * Steht im Manifest vor jeder Datei, die es nutzt (auch in der Seitenwelt: `leser.js`, `amazon-leser.js`); die Tests laden es
 * über `test-kontext.cjs` nach, Werkzeuge mit eigener Dateiliste (`tools/amazon-startseite-pruefen.cjs`,
 * `tools/melder-leiste-pruefen.cjs`) tragen es selbst. Liefert `{ stopp }`, das den Takt endgültig beendet.
 * Befund, Messrezept und Fallen: `.claude/skills/performance-zuerst/fall-2-verdeckter-tab.md`.
 */
globalThis.akSichtbarerTakt = (rumpf, ms, { auchVerdeckt = () => false } = {}) => {
  const dok = globalThis.document
  const ruht = () => Boolean(dok?.hidden) && !auchVerdeckt()
  let uhr = null
  let beendet = false
  const an = () => {
    if (uhr === null && !beendet) uhr = setInterval(schlag, ms)
  }
  const aus = () => {
    clearInterval(uhr)
    uhr = null
  }
  function schlag() {
    if (ruht()) return aus()
    rumpf()
  }
  dok?.addEventListener?.('visibilitychange', () => {
    if (beendet || uhr !== null || ruht()) return
    an()
    rumpf()
  })
  if (!ruht()) an()
  return {
    stopp() {
      beendet = true
      aus()
    },
  }
}

/**
 * Dasselbe als `setTimeout`-Kette (Prime-Takt in `amazon.js`, seit 25.09.2026 Kette statt `setInterval`): `rumpf` läuft `ms` nach
 * dem Ende des vorigen Laufs, auch wenn er warf (`finally`, 29.09.2026: sonst stand der Durchgang still). Verdeckt schläft die
 * Kette nach dem nächsten Lauf, außer `auchVerdeckt()`; wird die Seite sichtbar, läuft sie sofort weiter.
 */
globalThis.akSichtbareKette = (rumpf, ms, { auchVerdeckt = () => false } = {}) => {
  const dok = globalThis.document
  let schlaeft = false
  function kettenSchritt() {
    try {
      rumpf()
    } finally {
      if (Boolean(dok?.hidden) && !auchVerdeckt()) schlaeft = true
      else setTimeout(kettenSchritt, ms)
    }
  }
  dok?.addEventListener?.('visibilitychange', () => {
    if (!schlaeft || dok.hidden) return
    schlaeft = false
    kettenSchritt()
  })
  setTimeout(kettenSchritt, ms)
}

/** Trägt der `sessionStorage` dieses Tabs den Merker `name` (ein Durchgang läuft)? Nur ob er da ist, nicht seine Frist: im Zweifel ja. */
globalThis.akMerkerDa = (name) => {
  try {
    return Boolean(sessionStorage.getItem(name))
  } catch {
    return true
  }
}

/**
 * **Handlauf: ein Lauf, den ein Klick auf dieser Seite startet und der mit ihr endet** (Netflix „N Folgen prüfen", 25.12.2026).
 * Er läuft auch verdeckt weiter, also dürfen seine Takte nicht ruhen (`auchVerdeckt: akHandlaufDa`). Die Marke steht an `<html>`:
 * Das sehen Isolated World und Seitenwelt, und nach einem Neuladen ist sie weg wie der Lauf selbst. Bewusst nicht der Merker des
 * Sammeldurchgangs (`ak-netflix-lauf`): der schaltet den Player stumm, gilt sechs Stunden und startet nach einem Neuladen den
 * Sammeldurchgang. Gezählt wird, weil ein zweiter Klick den ersten Lauf überlappen kann.
 */
globalThis.akHandlauf = async (lauf) => {
  const marken = globalThis.document.documentElement.dataset
  marken.akHandlauf = String(Number(marken.akHandlauf ?? 0) + 1)
  try {
    return await lauf()
  } finally {
    const rest = Number(marken.akHandlauf) - 1
    if (rest > 0) marken.akHandlauf = String(rest)
    else delete marken.akHandlauf
  }
}

/** Läuft auf dieser Seite gerade ein Handlauf? */
globalThis.akHandlaufDa = () => globalThis.document?.documentElement?.dataset?.akHandlauf !== undefined
