/**
 * **Ein Takt, der im verdeckten Tab ruht** (17.12.2026, Takt-Wache `tools/takt-wache.mjs`). Am 16.12.2026 lief ein Takt der
 * Erweiterung im Hintergrund-Tab ungebremst weiter (Daniel: „solche performance probleme sind in zukunft absolut zu vermeiden“).
 *
 * `akSichtbarerTakt(rumpf, ms, { auchVerdeckt })` ruft `rumpf` alle `ms` Millisekunden wie `setInterval`, solange die Seite
 * sichtbar ist. Ist sie verdeckt (`document.hidden`), hält der nächste Schlag den Takt an; wird sie wieder sichtbar, läuft
 * `rumpf` sofort einmal (was sich verdeckt geändert hat, kommt ohne Wartezeit an) und der Takt geht weiter.
 * `auchVerdeckt()` hält ihn auch verdeckt am Laufen, solange es wahr ist: Ein Durchgang darf nicht stehen bleiben, weil Daniel
 * den Tab wechselt. Gelesen wird es nur, wenn die Seite verdeckt ist. Ein Durchgang beginnt nur per Klick im sichtbaren Tab,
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
