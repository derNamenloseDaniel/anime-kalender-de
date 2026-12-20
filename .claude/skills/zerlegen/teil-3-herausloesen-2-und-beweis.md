# Zerlegen ohne Verhaltensänderung — 3. Herauslösen (Fortsetzung), 4. Beweisen

Teil 3 von 3 des Skills `zerlegen`; Einstieg: [SKILL.md](SKILL.md).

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
- **Module aus `extension/*.js` (N-834, 20.12.2026):** `modul-umzug.mjs` kennt die Leser nicht (Manifest, tsconfig, eslint, Tests mit `nur`-Liste oder `readFileSync`, Mutationslisten; PR 7527/7535 zogen je über 12 Dateien erst nach roten Tests nach). VOR dem Umzug `node tools/erweiterung-leser.mjs extension/<quelle>.js` fahren: es nennt alle Stellen mit Datei:Zeile, je Art (`--json` für Skripte).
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
