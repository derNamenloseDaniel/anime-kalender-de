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
  Der Umzug meldet selbst, was dadurch tot ist oder eine andere Stelle trifft, und nennt den Befehl
  (`node tools/mutationsanker.mjs --ankern <datei>`, die umgeschriebene Quelldatei, nicht die Liste); danach
  `node tools/mutationsanker-zeilen.test.mjs` und `node tools/mutationsanker-alle.test.mjs`. Nur verschobene
  Anker sind seit 28.12.2026 kein Befund, ihre Listen bleiben unberührt; `--schieben` braucht es dafür nicht mehr.
- **Ziel nie gleich Quelle** (12.11.2026): `abschnitt <datei> … <datei> fn` überschreibt die
  Datei und verliert die neue Funktion. Teilschritte einer schon ausgelagerten Funktion zuerst in
  der Ursprungsdatei herauslösen (Zieldatei = neue Datei), dann die große Funktion dorthin.
- **Tote Mutationsanker nach dem Verschieben** (13.11.2026): `node tools/mutationsanker.mjs --alle --umhaengen`
  trägt bei totem Anker die einzige Quelldatei ein, die die `suche` enthält (Tests zählen nicht);
  mehrere oder keine Treffer meldet es nur (`→`-Zeile), die trägst du von Hand um. Der Exit-Code bleibt im selben Lauf 1; danach erneut laufen lassen.
  **Warnung (N-193, Befund N-186):** Kommt die `suche` in mehreren Dateien oder mehrfach vor, hängt
  `--umhaengen` mitunter falsch um und trägt eine unbeteiligte Datei ein (2 Fälle bei N-186). Jedes
  Ergebnis je Anker (Datei und Zeile) mit `git diff` der Listen von Hand prüfen, bei mehrdeutigem
  Suchtext von Hand eintragen, mit `zeilentext`.
- Zeilennummern nach jedem Schritt per `grep -n` auf einen Ankertext neu bestimmen — der neue
  Import kommt als eigene Zeile oder in einen vorhandenen Importsatz, die Verschiebung ist 0 oder 1.
- **`<bis>` ist die letzte Zeile einer ganzen Anweisung**: Endet der Bereich auf `if (x)`, dessen
  Rumpf in der nächsten Zeile steht, trennt das Werkzeug beide still (aus `x` wird eine Ausgabe,
