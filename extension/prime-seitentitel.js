/**
 * Serientitel einer Prime-Seite aus dem Quelltext (Auswahlfeld, `pageTitle`), aus `seitenTitel()` in `amazon.js`
 * herausgelöst (reiner Umbau). Beide lesen nur den übergebenen Quelltext; `saeubern` reicht `amazon.js` herein.
 * Lädt im Manifest vor `amazon.js`.
 */
{
  /**
   * Stelle des Ankers „␣– Staffel N“ (Beginn des Leerraums vor dem Strich), sonst null — dieselbe Stelle wie
   * `/\s+[-–—]\s+(?:Staffel|Season)\s+\d+/i.exec(html).index`, aber in linearer Zeit.
   *
   * **Das führende `\s+` war quadratisch (16.12.2026, E168):** Ohne Treffer — Devils' Crest hat kein Staffel-Auswahlfeld —
   * startet der Motor an jedem Zeichen eines Leerraumblocks und läuft bis zu dessen Ende: 20 000 Leerzeichen am Stück
   * 303 ms, 50 000 schon 1,9 s je Aufruf. In Daniels angemeldetem Prime-Tab waren das 82 % der Rechenzeit (Trace
   * 17:20, `akPrimeTitelAusAuswahlfeld` 9,9 s von 12 s), Tab über 100 % CPU. Jetzt beginnt die Suche am Strich, der
   * Leerraum davor wird rückwärts gezählt; jeder Leerraumblock wird höchstens zweimal gelesen.
   */
  const staffelAnker = (html) => {
    const nachStrich = /[-–—]\s+(?:Staffel|Season)\s+\d+/gi
    for (let m = nachStrich.exec(html); m; m = nachStrich.exec(html)) {
      let start = m.index
      while (start > 0 && /\s/.test(html[start - 1])) start--
      if (start < m.index) return start
    }
    return null
  }

  /** Der Serientitel aus dem Auswahlfeld der Staffeln, gelesen vor dem Anker „– Staffel N"; sonst null. */
  globalThis.akPrimeTitelAusAuswahlfeld = (html, saeubern) => {
    /**
     * Das Auswahlfeld der Staffeln — die verlässlichste Stelle.
     *
     * Gemessen am 23.08.2026 an „Oshi no Ko" Staffel 3: `og:title`,
     * `twitter:title` und `<h1>` sind **alle leer**, `document.title` trägt
     * „Amazon.de: Season 3 ansehen | Prime Video". Der Serientitel steht
     * einzig im Auswahlfeld:
     *
     *     <span class="_36qUej">[Oshi No Ko] - [Mein*Star] - Staffel 1</span>
     *
     * Die Klasse ist generiert und beim nächsten Amazon-Deploy eine andere —
     * gesucht wird deshalb nach dem **Textmuster**, nicht nach dem Element.
     *
     * **Nur der Teil vor „ - Staffel N" wird genommen, nie die Nummer.** Im
     * Auswahlfeld stand „Season 3", im Quelltext fand sich trotzdem
     * „… - Staffel 1" (Daniel, 23.08.2026, mit Bild): Der Quelltext führt alle
     * Einträge, nicht nur den gewählten. Der Serientitel ist bei allen
     * derselbe und deshalb brauchbar; die Staffelnummer kommt ausschließlich
     * aus dem Verweis-Parameter.
     */

    /**
     * **Erst den Anker suchen, dann rückwärts lesen — nicht umgekehrt.**
     *
     * Hier stand `([^<>"]{3,120}?)\s+[-–—]\s+(?:Staffel|Season)\s+\d+`, und
     * dieses Muster war mit Abstand der teuerste Posten der ganzen Erweiterung:
     * **81,4 ms je Durchlauf**, gemessen am 25.08.2026 über einen Quelltext von
     * knapp einer Million Zeichen — dreißigmal mehr als alle anderen Muster
     * zusammen.
     *
     * Der Grund ist nicht die Länge des Quelltextes, sondern das **faule
     * Zählquantiv**: An jeder der rund einer Million Startstellen probiert der
     * Regex-Motor die Längen 3, 4, 5 … durch, bis die Zeichenklasse abbricht.
     * Ohne Tags im Text sind es sogar 119 ms — die Zahl hängt also nicht an der
     * Füllmasse, sondern am Rückzugsverhalten.
     *
     * Und der Rückfall ist kein Sonderfall: Er greift, sobald `og:title`,
     * `twitter:title` und `<h1>` **alle** leer sind — genau so sah „Oshi no Ko"
     * Staffel 3 aus (23.08.2026). Dort ruft ein Takt `seitenTitel()` bis zu
     * fünfmal auf; fünfmal 81 ms sind 400 ms in einem 500-ms-Takt. Das deckt
     * sich mit der Messung in Daniels Sitzung: `taktMax: 417 ms`.
     *
     * Jetzt sucht ein billiges Muster den **Anker** („– Staffel 3"), und der
     * Titel wird aus den 120 Zeichen davor gelesen. Der Motor hat damit
     * höchstens so viele Startstellen wie es Trennzeichen gibt, statt einer je
     * Zeichen.
     */
    const anker = staffelAnker(html)
    if (anker !== null) {
      const davor = html.slice(Math.max(0, anker - 120), anker)
      const ausAuswahl = /([^<>"]{3,120})$/.exec(davor)?.[1]
      if (ausAuswahl) {
        const sauber = saeubern(ausAuswahl)
        if (sauber) return sauber
      }
    }
    return null
  }

  /** Amazons eigener Titel dieser Seite (`pageTitle` im Quelltext), gesäubert; sonst null. */
  globalThis.akPrimeTitelAusPageTitle = (html, saeubern) => {
    // Amazons eigener Titel für diese Seite — dasselbe Feld, das die
    // Freigabehinweise und die Besetzung trägt.
    const ausDaten = /"pageTitle"\\*"?\s*:\s*\\*"([^"\\]{3,120})/.exec(html)?.[1]
    if (ausDaten) {
      const sauber = saeubern(ausDaten)
      if (sauber) return sauber
    }
    return null
  }
}
