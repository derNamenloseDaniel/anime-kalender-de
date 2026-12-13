---
name: zerlegen
description: Eine übergroße Funktion, Komponente oder Datei in diesem Repo sicher zerlegen (Bau-Phasen, DetailPanel, Worker, Erweiterung). Nutzen, wenn check:umfang rot ist, wenn Neues in eine Funktion über 80 / Datei über 800 Zeilen soll, oder wenn ein Umbau ohne Verhaltensänderung ansteht.
---

# Zerlegen ohne Verhaltensänderung

Ziel: kleinere Einheiten mit sichtbaren Ein- und Ausgaben — und ein Ergebnis, das beweisbar
dasselbe tut wie vorher. Umbau und Verhaltensänderung stehen nie im selben Commit.

## 1. Stelle wählen

- `node tools/umfang-pruefen.mjs --liste` zeigt die größten Funktionen und Dateien.
- Nahtstellen: Abschnittsmarken (`// --- … ---`), `**fette**` Blockkommentare, eigenständige
  `{ … }`-Blöcke, `if`-Zweige, die mit `return` enden, große JSX-Kinder.
- Von hinten nach vorn arbeiten — dann verschieben sich die Zeilen davor nicht. Nach jedem
  Schritt die Zeilen neu bestimmen (das Werkzeug fügt oben einen Import ein).

## 2. Schnittstelle ansehen

```bash
node tools/abschnitt-schnittstelle.mjs <datei> <von> <bis>   # ein / ändert / aus
```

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
  das `if` bewacht danach das `return`). Vorher `sed -n "<bis>,+1p"` ansehen.
- `ändert` (neu zugewiesene äußere `let`) meldet es nur — dann die Variable in die Funktion
  holen, die sie als einzige erhöht, und zurückgeben (so bei `adnVerweiseErgaenzt`).
- Ein Abschnitt mit `return` muss mit `return` enden; der Aufruf wird `return await fn(…)`.
- **Nachher-Prüfliste** (14.11.2026, Anlass 3703–3705: je eine Nachbesserung): Das Werkzeug weitet
  Literal-Typen ohne Typangabe selbst (`'a b'` → `string`, `5` → `number`; angegebene und eingeengte
  Typen bleiben), setzt je Quelle einen Import und holt Konstanten an den Dateianfang des Ziels.
  Trotzdem im Diff gegenlesen: Literal-Typen geweitet, ein Import je Quelle, Konstanten am
  Dateianfang, Kommentare bei ihren Deklarationen. Was dort abweicht, ist ein Werkzeugfehler: melden.
- „braucht Namen der obersten Ebene": diese Deklarationen zuerst mit `namen` auslagern. Aus
  `build.ts` wird nie importiert (es ruft beim Laden `main()` auf).
- Lange Typen (Warnung) durch Namen ersetzen: `ReturnType<typeof f>`, ein exportierter Typ.
- Bau-Phasen heißen `pipeline/bau/NN-name.ts`, Teilschritte `NN-M-name.ts` (Aufrufreihenfolge);
  `bauQuelltext()` liest sie in dieser Reihenfolge für die Text-Zusicherungen in `check:logic`.
  Ebenso `panelQuelltext()` (Panel) und `workerQuelltext()` (Worker).
- Kommentare wandern mit; Chronik dabei auf ein bis drei Zeilen kürzen.
- **Mutationslisten ziehen im selben PR mit** (13.11.2026: 5 von 8 Nacht-Zerlegungen rot): vor dem Schieben `grep -rln "<Datei oder Zeilentext>" tools/mutationen/`, danach `datei` und `suche` (Einrückung!) in jeder Liste auf die neue Stelle setzen.
  Vor dem Push läuft `node tools/mutationsanker-alle.test.mjs`; dort muss „0 tote Anker“ stehen.
- **Neue Nahtstelle = neue Prüfung** (14.11.2026, PR 3672): Jede Stelle, an der der Rest jetzt ein ausgelagertes Modul aufruft, bekommt im selben PR eine Prüfung mit Mutationsliste. Danach wird die Länge jeder Funktion gemessen, auch die des Rests: Keine darf über 80 Zeilen liegen.

## 4. Beweisen

```bash
npx tsc --noEmit -p tsconfig.json && npm run check:logic
git commit …                                      # die Vergleiche arbeiten auf Commits
node tools/bau-vergleich.mjs origin/main HEAD     # pipeline/: Ausgabe byte-gleich; feste Hashes, Exit 4 = Konflikt, WARNUNG = Zweig hinter main
node tools/panel-vergleich.mjs origin/main HEAD   # web/src: Panel-HTML von 80 Titeln gleich
node tools/vergleich-alt-neu.mjs <datei> <funktion> <fallmodul>   # eine Funktion alt (git show) gegen neu, Rückgabe/Eingaben/AK_ROOT-Dateien byte-gleich; statt bau-vergleich, wenn der ganze Bau data/cache/ bräuchte
# Braucht das Vergleichswerkzeug selbst eine Änderung: eigener PR vorab, nie im Umbau-PR (Lehre 278, PR 4949)
npm run check:worker                              # worker/
node tools/umfang-pruefen.mjs                     # „Überlänge gesunken“ genügt; NICHT festschreiben
```

`tools/umfang-grenzen.json` senkt nur der Bestandsbau auf main (`--festschreiben` in
`tools/commit-data.sh`), nie ein PR — sonst kollidieren offene PRs in der Datei
(projektregeln-im-detail.md, `check:umfang`).

Beide Vergleiche bauen in eigenen Worktrees (≈ 5 bzw. 2 min), das Arbeitsverzeichnis bleibt frei.
Jeder läuft nur einmal gleichzeitig. `bau-vergleich` wartet der Reihe nach (Schlange, FIFO, bis zu 45 min; die Meldung nennt Platz und Halter) —
nicht abbrechen, keine eigene Wiederholschleife. **Exit 3** heißt dort „45 min nichts frei“ (Halter ansehen, dann erneut aufrufen);
`panel-vergleich` bricht bei belegter Sperre sofort mit Exit 3 ab: warten und neu starten.
Der Bau läuft im Vergleichsmodus (`BAU_VERGLEICH=1`): Invarianten-Widersprüche sind dort Warnungen im Protokoll — keine Invarianten von Hand abschalten, keinen Cache dazulegen. Die Ausgabe nennt die verschiedenen Felder.
Meldet einer „VERSCHIEDEN": nicht die Ausgabe erklären, sondern den Umbau korrigieren. Danach
die volle Kette `npm run check:vor-commit`.
