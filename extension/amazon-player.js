/**
 * **Prime-Seite: läuft gerade der Player?** Aus `amazon.js` herausgelöst (Umzug, Text wörtlich).
 */
{
  /**
   * **Im laufenden Player hat die Erweiterung nichts zu suchen.**
   *
   * Gesammelt wird auf der Übersichtsseite — dort stehen die Folgenliste und
   * die Tonspuren. Der Player weiß darüber nichts und ist der einzige Ort, an
   * dem ein eingeblendeter Kasten wirklich stört.
   */
  function imPlayer() {
    /*
      Im Prüffenster des Durchgangs schaut niemand zu. Ein Vorschauvideo versteckte dort den Melde-Knopf, der Durchgang fand
      „kein Knopf“ und meldete nichts (Das Dschungelbuch, 30.12.2026).
    */
    if (window !== window.top && window.name === 'ak-durchgang') return false
    /* Dasselbe Element wie `querySelector('a, b')`, einzeln gefragt: die Liste kostete je Takt 0,8 ms, einzeln 0,1 ms (26.000 Elemente, 26.12.2026). */
    const ersterTreffer = (a, b) => {
      const x = document.querySelector(a)
      const y = document.querySelector(b)
      if (!x || !y || x === y) return x ?? y
      return x.compareDocumentPosition(y) & 4 /* DOCUMENT_POSITION_FOLLOWING */ ? x : y
    }
    try {
      /*
        **Nur ein sichtbarer Player zählt.** Die erste Fassung fragte auch nach
        `video[src]` — das gibt es auf jeder Übersichtsseite als Hintergrundvideo,
        und damit verschwand der Listen-Knopf dort ebenfalls (Daniel, 27.08.2026:
        „auf der overview jedes anime sollte die Liste öffenbar sein, nur wenn
        player da ist soll es verschwinden").

        Prime Video hängt seinen Player als `.webPlayerSDKContainer` ein. Der
        steht auf der Übersicht mitunter schon im DOM, aber ohne Höhe — deshalb
        entscheidet die gemessene Größe, nicht die bloße Anwesenheit.
      */
      /** @type {HTMLElement | null} */
      const el = ersterTreffer('.webPlayerSDKContainer', '[data-testid="player-container"]')
      if (el && el.offsetHeight > 200) return true

      /*
        **Der Container ist nicht der einzige Weg, und er hat nicht gereicht.**

        Am 02.09.2026 lief „Vom Landei zum Schwertheiligen" S2F9 im Vollbild auf
        `amazon.de/gp/video/detail/B0H1R24SVB?jic=…` — und über dem Bild standen
        Prüflisten-Knopf und Ruhemodus-Zeile. Daniels Wort: „in watch mode no
        extension should be visible." Es ist derselbe Fall, den die Regel
        „Beim Fernsehen ist die Erweiterung unsichtbar" (30.08.2026) schon meint;
        die Erkennung traf ihn nur nicht, weil Amazon den Player hier ohne den
        bekannten Container einhängt.

        **Ein Klassenname ist eine Vermutung über fremden Code, ein laufendes
        Video ist eine Messung.** Deshalb entscheidet als Zweites die Sache
        selbst: ein `<video>`, das mehr als die halbe Fensterhöhe einnimmt.

        Der Riegel dagegen ist `muted`. Das Hintergrundvideo einer Übersicht ist
        immer stumm — sonst lärmte jede Seite beim Blättern —, und genau daran
        war die erste Fassung dieser Funktion gescheitert: `video[src]` allein
        ließ den Listen-Knopf auf jeder Übersicht verschwinden (Daniel,
        27.08.2026). Ein Film, den jemand ansieht, ist nicht stumm; ist er es
        doch, greift der Container-Zweig darüber.
      */
      const hoehe = window.innerHeight || 0
      for (const v of document.getElementsByTagName('video')) {
        if (v.muted) continue
        if (v.readyState === 0) continue
        if (v.offsetHeight > hoehe * 0.5) return true
      }
      return false
    } catch {
      return false
    }
  }

  globalThis.akAmazonImPlayer = imPlayer
}
