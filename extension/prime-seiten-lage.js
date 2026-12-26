/**
 * **Prime-Seite: was der sichtbare Text und der Quelltext über die Lage sagen.**
 *
 * Aus `seitenLage()` in amazon.js herausgelöst (Umbau, Text wörtlich). `regionFolgen` und
 * `folgenLautSeite` liest der Aufrufer aus dem DOM und reicht sie durch; alles andere entsteht
 * hier aus `sichtbar` (`body.innerText`) und `html` (Quelltext).
 */
{
  /* „N Staffel(n)" als Anzahl: Zahl und Wort auf einer Zeile, keine Zahl dahinter (siehe `seitenLage`). */
  const STAFFEL_ANZAHL = /(?<!\d)(\d+)[  ]*Staffeln?\b(?![  ]*\d)/

  const ZEILENENDE = /[\n\r\u2028\u2029]/

  /**
   * „Folgen" als eigene Zeile oder zwischen Tags: dasselbe wie `/(^|>)\s*Folgen\s*(<|$)/m.test(text)`, ohne dass jeder
   * Zeilenanfang einen langen Leerraum neu durchläuft (Last auf ganzem `body.innerText`, `tools/regex-last.mjs`).
   */
  function folgenReiter(text) {
    for (let i = text.indexOf('Folgen'); i >= 0; i = text.indexOf('Folgen', i + 1)) {
      let a = i
      let umbruch = false
      while (a > 0 && /\s/.test(text[a - 1])) {
        a--
        if (ZEILENENDE.test(text[a])) umbruch = true
      }
      if (!umbruch && a > 0 && text[a - 1] !== '>') continue
      for (let b = i + 6; ; b++) {
        if (b >= text.length || text[b] === '<' || ZEILENENDE.test(text[b])) return true
        if (!/\s/.test(text[b])) break
      }
    }
    return false
  }

  /**
   * Die erste Nummer („12. "), mit der eine Zeile des Textes beginnt, oder `undefined` (für `regionFolgenAusDom()` in amazon.js).
   * Dasselbe wie `/(?:^|\n)\s*(\d{1,3})\.\s+\S/.exec(text)?.[1]`, aber ohne dass jeder Zeilenumbruch einen langen
   * Leerraum neu durchläuft (Last auf `innerText` ganzer Ahnenelemente, `tools/regex-last.mjs`).
   */
  globalThis.akPrimeZeilenNummer = (text) => {
    /* Ohne Umbruch zählt nur der Textanfang (der Hydration-Block: zwei Millionen Zeichen in einer Zeile). */
    if (!text.includes('\n')) return /^\s*(\d{1,3})\.\s+\S/.exec(text)?.[1]
    const nummer = /(\d{1,3})\.\s+(?=\S)/g
    for (let m; (m = nummer.exec(text)); ) {
      let a = m.index
      let umbruch = false
      while (a > 0 && /\s/.test(text[a - 1])) {
        a--
        if (text[a] === '\n') umbruch = true
      }
      if (umbruch || a === 0) return m[1]
    }
    return undefined
  }

  /** Amazons feste Sätze (und der Folgen-Reiter) aus sichtbarem Text bzw. aus Text oder Quelltext (einzeln geprüft: Zusammenkleben kopierte je Lesung Megabytes). */
  function saetze(sichtbar, html) {
    const steht = (satz) => satz.test(sichtbar) || satz.test(html)
    return {
      /** Amazons Satz auf einer Suche ohne Treffer — gelesen in `suchTreffer()`. */
      keineErgebnisse: /keine\s+ergebnisse|no\s+results\s+for/i.test(sichtbar),
      fehlerseite: steht(/keine funktionsf(?:ä|ae)hige Seite|Suchen Sie etwas?/i),
      regionWeg: steht(/In deiner Region nicht mehr auf Prime Video verf(?:ü|ue)gbar/i),
      /**
       * Amazons dritter Satz für dasselbe Nein — und der einzige, den Filme
       * bekommen.
       *
       * „Dieses Video ist derzeit nicht verfügbar." steht dort, wo sonst der
       * Abspiel-Knopf sitzt. Belegt am 25.08.2026 an „Onigamiden — Legend of
       * the Millennium Dragon" (Daniel, mit Bild): ein Film, also ohne
       * Folgenliste und ohne „Folgen"-Reiter. Der Knopf schickte ihn deshalb
       * zur „anderen Fassung im Auswahlfeld" — eine, die es bei einem Film
       * nicht gibt: „kann nicht melden, dass dieses video nicht verfügbar ist".
       *
       * Das „derzeit" ändert nichts am Befund: Was heute nicht läuft, ist
       * heute kein Angebot. Es wird als `weg` gemeldet, wie jedes andere Nein
       * auch, und ein späterer Lauf darf es zurücknehmen.
       */
      nichtAbrufbar: steht(/Dieses Video ist derzeit nicht verf(?:ü|ue)gbar/i),
      stoerung: steht(/Bei der Verarbeitung deiner Anfrage ist ein Fehler aufgetreten/i),
      hatFolgenReiter: folgenReiter(sichtbar),
    }
  }

  /**
   * Wie viele Staffeln diese Serie führt — aus dem **sichtbaren** Text.
   *
   * Bis zum 25.08.2026 suchte `staffelZahl()` `(\\d+)\\s*Staffeln` im ganzen
   * Quelltext. Der ist 1,6 MB groß und voller Empfehlungskacheln, und die
   * erste Fundstelle ist dort fast nie die richtige — dieselbe Falle, die
   * `seitenTitel()` am 24.08. eine fremde Serie lesen ließ.
   *
   * Bei „Gurren Lagann" kam beides zusammen: Der Kopf schreibt „1 Staffel"
   * im **Singular**, die Regex verlangte den Plural und suchte weiter — bis
   * sie irgendwo „20 Staffeln" fand. Die Übersicht zeigte daraufhin „3/20"
   * für eine Serie mit einer Staffel (Daniel, 25.08.2026, mit Bild).
   *
   * Der sichtbare Text ist um ein Vielfaches kleiner, und der Kopf steht
   * darin vor allen Kacheln. Findet sich nichts, gilt eine Staffel — die
   * Annahme, mit der jede Seite ohne Auswahlfeld richtig liegt.
   *
   * **Zahl und Wort auf derselben Zeile, und keine Zahl dahinter.** Bei
   * „Grisaia Phantom Trigger" steht das Altersfeld „18" als letzte Zeile
   * vor der Überschrift „Staffel 1"; `\s*` lief über den Zeilenumbruch und
   * las „18 Staffel" — die Erweiterung verlangte „weiter mit Staffel 2" für
   * eine Serie mit einer Staffel (Daniel, 19.09.2026, Diagnosebericht:
   * `staffelZahl: 18`). „Staffel 1" ist eine Überschrift, keine Anzahl.
   */
  function staffelZahl(sichtbar, html) {
    return (
      Number(STAFFEL_ANZAHL.exec(sichtbar)?.[1]) ||
      // Rückfall auf den Quelltext, solange die Seite noch nichts gerendert
      // hat. Der Singular gehört dabei dazu: Ohne ihn übersprang die Suche
      // „1 Staffel" im Kopf und lief bis zur nächsten Empfehlungskachel.
      Number(STAFFEL_ANZAHL.exec(html)?.[1]) ||
      1
    )
  }

  globalThis.akPrimeSeitenLage = (sichtbar, html, regionFolgen, folgenLautSeite) => {
    return {
      ...saetze(sichtbar, html),
      staffelZahl: staffelZahl(sichtbar, html),
      /**
       * Welche **einzelnen Folgen** den Regionshinweis in ihrer Kachel tragen.
       *
       * Daniel am 25.08.2026 zu „Mahouka" Staffel 2, zweimal: „folge 1 und 2
       * sind in deiner region nicht mehr verfügbar, aber alle anderen folgen
       * der staffel sind doch verfügbar" — und dann: „kann ich trotzdem nicht
       * melden, dass die ersten 2 nicht in region sind, die anderen 11 schon".
       *
       * Die Staffel als Ganzes ist abrufbar, ein `weg` wäre also falsch. Die
       * Auskunft geht deshalb als **Notiz** mit: Sie geht nicht verloren, und
       * sie behauptet nichts, was der Datensatz nicht abbilden kann.
       *
       * Gesucht wird über die Baumstruktur, nicht über einen Abstand in
       * Zeichen: Vom Element mit dem Satz aus aufwärts, bis ein Vorfahre eine
       * Folgenüberschrift der Form „N. Titel" trägt. Ein Ausschnitt fester
       * Länge hinge davon ab, wie lang die Beschreibung daneben gerade ist —
       * genau die Sorte Zufall mit Frist, an der die Folgenerkennung schon
       * einmal gescheitert ist (siehe CLAUDE.md).
       */
      regionFolgen,
      /**
       * Wie viele Folgen die Seite über der Liste **anzeigt** — „13 Folgen".
       *
       * Das ist die einzige Angabe zur gewählten Staffel, die ein Dropdown-
       * Wechsel wirklich aktualisiert: Sie wird gerendert, während die
       * JSON-Fracht im Skriptblock stehen bleibt (CLAUDE.md, „Der Quelltext
       * veraltet beim Staffelwechsel").
       *
       * Damit ist sie der Prüfstein für alles, was aus dem Quelltext kommt.
       * Widersprechen sich beide, hat die Seite recht — Daniel am 25.08.2026
       * an „Solar Impulse": Wechsel von Staffel 7 auf 8, die Seite schreibt
       * „1 Folge", der Knopf sagte „3 von 26".
       */
      folgenLautSeite,
      /**
       * Nennt die Seite eine **Laufzeit** — „1 Std. 26 Min." oder „97 Min."?
       *
       * Zusammen mit dem fehlenden „Folgen"-Reiter ist das der Film (siehe
       * `istFilmSeite()`). Der Wert entsteht hier, weil `body.innerText` ein
       * Neuberechnen des Layouts erzwingt und deshalb nur an dieser einen
       * Stelle gelesen wird.
       */
      hatLaufzeit: /(?<!\d)\d+\s*Std\.\s*\d+\s*Min\.|\b\d{2,3}\s*Min\.\B/.test(sichtbar),
    }
  }
}
