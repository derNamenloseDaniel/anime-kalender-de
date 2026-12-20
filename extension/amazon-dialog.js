/**
 * Das Füllen des Listen-Dialogs der Amazon-Seite (`dialogFuellen`), aus `amazon.js` herausgelöst (reiner Umbau).
 *
 * Gleiche Bauart wie `amazon-bericht.js`: Der Zustand von `amazon.js` liegt als `AK_DIALOG_WELT` bereit
 * (Getter, von `amazon.js` gefüllt, `letzteSignatur` auch mit Setter); `with` löst jeden bloßen Namen dort auf,
 * der Rumpf blieb Zeile für Zeile unverändert. Lädt im Manifest vor `amazon.js`; `amazon.js` nimmt `AK_DIALOG`
 * entgegen. Ein `let` von `amazon.js`, das beim Füllen noch nicht angelegt ist, wirft über den Getter dieselbe
 * „before initialization“-Meldung wie vorher.
 */
globalThis.AK_DIALOG_WELT = { __proto__: null }
// @ts-expect-error TS2410: `with` ist hier Absicht (siehe Kopf); die Namen darin gelten als any
with (globalThis.AK_DIALOG_WELT) {
  function dialogFuellen() {
    if (!dialog) return

    // Nur neu bauen, wenn sich etwas geändert hat (sonst blinkt das Suchfeld und ein Klick trifft ein verschwundenes Element, 24.08.2026);
    // ein frisch geöffneter Dialog ist leer und wird immer gefüllt.
    const signatur = listenSignatur()
    if (signatur === letzteSignatur && dialog.querySelector('.ak-kasten')) return
    letzteSignatur = signatur

    const gemerkt = dialogZustandMerken()
    dialog.textContent = ''

    const kasten = document.createElement('div')
    kasten.className = 'ak-kasten'
    dialog.appendChild(kasten)

    const { suche, umschalter } = listenKopfBauen(kasten)

    const inhalt = document.createElement('div')
    inhalt.className = 'ak-liste'
    kasten.appendChild(inhalt)

    listenZeilen().listenAbschnitte(inhalt, listenEintraegeSortiert(), listenId)
    auswahlAbschnitt(inhalt)
    suchAbschnittBauen(inhalt)

    const filtern = listenZeilen().listenFilter(suche, inhalt)
    suche.addEventListener('input', filtern)

    // Der gemerkte Zustand zurück: ein Neuaufbau soll für den Benutzer unsichtbar sein.
    if (gemerkt.suche) {
      suche.value = gemerkt.suche
      filtern()
    }
    if (gemerkt.erledigte) {
      kasten.classList.add('ak-mit-erledigten')
      umschalterZeigen(umschalter, true)
    }
    inhalt.scrollTop = gemerkt.scroll

    // Der Fokus kommt nur beim Öffnen ins Suchfeld — oder zurück, wenn er vorher schon dort war.
    if (!gemerkt.altesFeld || gemerkt.hatteFokus) suche.focus()
  }

  globalThis.AK_DIALOG = { fuellen: dialogFuellen }
}
