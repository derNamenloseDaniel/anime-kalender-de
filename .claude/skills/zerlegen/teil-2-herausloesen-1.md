# Zerlegen ohne Verhaltensänderung — 3. Herauslösen

Teil 2 von 3 des Skills `zerlegen`; Einstieg: [SKILL.md](SKILL.md).

## 3. Herauslösen — mit dem Werkzeug, nicht von Hand

```bash
node tools/modul-umzug.mjs namen     <quelle> <ziel> a,b,c            # Deklarationen verschieben
node tools/modul-umzug.mjs abschnitt <quelle> <von> <bis> <ziel> fn   # Anweisungen → Funktion
node tools/modul-umzug.mjs jsx       <quelle> <von> <bis> <ziel> Name # JSX-Kinder → Komponente
node tools/modul-umzug.mjs aufraeumen <datei…>                        # unbenutzte Importe weg
```

Es verschiebt wörtlich, setzt Parameter/Props mit Typen vom Typprüfer (eingeengt am Ort der
Verwendung), ergänzt Importe auf beiden Seiten und räumt sie auf. Zu wissen:

- **Importe, Alias, Kommentare, Konstanten macht das Werkzeug** (14.11.2026): je Quelle genau ein
  Importsatz (Namen sortiert, in Quelle und Ziel); `@shared/…` im Ziel, wenn dessen tsconfig den
  Alias kennt (Worker nicht: dort bleibt es relativ); der Kommentarblock ohne Leerzeile direkt über
  einer Deklaration wandert mit (ein durch Leerzeile getrennter bleibt); Konstanten, die nur die
  verschobenen Teile benutzen, wandern mit und stehen hinter den Importen des Ziels („mitgenommen“-Zeile).
  Nach dem Lauf trotzdem `git diff` lesen — nicht von Hand nachziehen, was das Werkzeug kann.
- **Importeure und Rückbezug (02.12.2026, `namen`):** Dateien, die verschobene Namen aus der Quelle
  importieren, zeigen danach aufs Ziel (Zeile „N Importeur(e) umgeschrieben“; Namensraum-Importe nur
  gewarnt, von Hand prüfen). Was das Ziel aus der Quelle noch braucht, importiert es von dort, die Quelle
  exportiert es (Zyklus, gewarnt: besser mitverschieben). Die Zählung nennt auch Mitgenommene.
  **Pflicht nach „N Importeur(e) umgeschrieben“ (N-193, Befund N-186/PR 6599):** Das Umschreiben ändert
  Zeilen in fremden Dateien (z. B. `titel-hilfen.ts`) und verschiebt so Anker fremder Mutantenlisten.
  Sofort `node tools/mutationsanker-zeilen.test.mjs` und `node tools/mutationsanker-alle.test.mjs`
  fahren; rot → je betroffener Datei `node tools/mutationsanker.mjs --schieben <datei> <ab> <n>`
  (die umgeschriebene Quelldatei, nicht die Liste), danach beide erneut, erst dann weiter.
  `<ab>` ist die erste Zeile, die nach unten rutscht (Einfügestelle in der Zählung VOR der Einfügung), nicht die
  Zeile nach ihr. „0 Anker verschoben“ heißt fast immer: `<ab>` liegt hinter den Ankern; das Werkzeug nennt dann die Anker
  der Datei mit ihren Zeilen, den passenden `<ab>` wählst du darunter (Anlass N-304, 4× von Hand per sed).
  **Neue Listen des Zweigs (N-310):** `--schieben` und `--ankern` lassen Listen aus, die der Zweig neu anlegt (nicht im Baum von
  `origin/zug`); die Ergebniszeile nennt dann „N neue Listen ausgelassen“ samt Schalter. Schrieb der Bauer die neue Liste VOR der
  Einfügung (Zeilen im alten Stand), hängt er `--mit-neuen` an (`--schieben <datei> <ab> <n> --mit-neuen`, `--ankern [<datei>] --mit-neuen`):
  dann werden auch die neuen Listen bearbeitet, kein Schieben von Hand mehr. Stand die neue Liste schon im Endstand,
  den Schalter nicht setzen (`--schieben` verrückte sie); `--ankern --mit-neuen` ist in beiden Fällen sicher, weil es nur auf die Ist-Zeile setzt.
  **N-485 (17.12.):** `--ankern` fasst neue Listen immer an und kennt beide Listenformate; der Schalter gilt nur noch für `--schieben`, bei `--ankern` ist er ohne Wirkung.
- **Ziel nie gleich Quelle** (12.11.2026): `abschnitt <datei> … <datei> fn` überschreibt die
  Datei und verliert die neue Funktion. Teilschritte einer schon ausgelagerten Funktion zuerst in
  der Ursprungsdatei herauslösen (Zieldatei = neue Datei), dann die große Funktion dorthin.
- **Tote Mutationsanker nach dem Verschieben** (13.11.2026): `node tools/mutationsanker.mjs --alle --umhaengen`
  trägt bei totem Anker die einzige Quelldatei ein, die die `suche` enthält (Tests zählen nicht);
  mehrere oder keine Treffer meldet es nur (`→`-Zeile), die trägst du von Hand um. Der Exit-Code bleibt im selben Lauf 1; danach erneut laufen lassen.
  **Warnung (N-193, Befund N-186):** Kommt die `suche` in mehreren Dateien oder mehrfach vor, hängt
  `--umhaengen` mitunter falsch um und trägt eine unbeteiligte Datei ein (2 Fälle bei N-186). Jedes
  Ergebnis je Anker (Datei und Zeile) mit `git diff` der Listen von Hand prüfen, bei mehrdeutigem
  Suchtext lieber `--schieben` oder von Hand eintragen.
- Zeilennummern nach jedem Schritt per `grep -n` auf einen Ankertext neu bestimmen — der neue
  Import kommt als eigene Zeile oder in einen vorhandenen Importsatz, die Verschiebung ist 0 oder 1.
- **`<bis>` ist die letzte Zeile einer ganzen Anweisung**: Endet der Bereich auf `if (x)`, dessen
  Rumpf in der nächsten Zeile steht, trennt das Werkzeug beide still (aus `x` wird eine Ausgabe,
