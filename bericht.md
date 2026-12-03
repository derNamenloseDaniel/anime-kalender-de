# Bericht kern-angebot-seit-nachbesserung-0312

- **Ergebnis:** A1 umgesetzt auf `fix/p-kern-angebot-seit` (Kopf 537d6692, Commits ebaa80d3, b39b617a, Merge origin/zug). Nachtrag: https://github.com/derNamenloseDaniel/anime-kalender-de/pull/5771#issuecomment-7377423970
- **Was neu ist:** Bau-Invariante `kernAngebotSeitFehler` in `auslieferungsInvarianten()`; fehlt `gleicheKernAngebotSeitAn(slim)` in `13-schreiben.ts`, bricht der Bau ab. Neuer Test `pipeline/check-kern-angebot-seit-lauf.ts` (Aufrufer-Test in Kulisse), in `tools/check-logic-liste.txt`.
- **Negativbeleg:** Committeter Bestand ohne den Aufruf: 13 Fehler, Exit 1 (Titel 30, 338 …). Kulisse vorher 1 Meldung, nach Angleichung 0.
- **Mutation** (`diff-mutanten --basis origin/zug`, mit `--test`): 51 Mutanten, 3 überlebt (Log-Ausgabe, symmetrischer Argumenttausch), 0 unbrauchbar; zwei weitere fing der Fall „ohne Kerndatei“.
- **Offen:** Der Aufruf in `13-schreiben.ts` selbst bleibt ohne direkten Test (`diff-mutanten` bricht dort mit „Sonde grün“ ab); gesichert nur über die Bau-Invariante im echten Bau. Prüfer-Urteil auf dem neuen Kopf steht aus.
- Lokal: tsc 0 Fehler, berührte Tests grün. Prozesse: keine übrig.

## Rückblick
- **Gut:** Muster `check-dub-abgeleitet-lauf.ts` ließ sich 1:1 übernehmen; `AK_ROOT`-Kulisse nutzt die echten Standard-Dateien.
- **Schlecht:** `diff-mutanten` ohne `--basis origin/zug` vergleicht gegen main und nimmt Fremdzeilen mit; ohne `--test` findet es für `pipeline/bau/*` keinen Test.
- **Unerwartet:** `gh pr comment` scheitert mit HTTP 403 (GraphQL); Weg ist `gh api repos/…/issues/<n>/comments -F body=@datei`. Frische Cloud-Sitzung hat kein `node_modules` (`npm ci --ignore-scripts` nötig).
- **Vorschlag:** `bauer.md`/Blatt B pr-ablauf: Nachtrag per REST-Route statt `gh pr comment` nennen; `diff-mutanten` sollte `pipeline/bau/*` einem `check-*lauf`-Test zuordnen können.
- **Veraltet:** `bauer.md` „Nachtrag: gh pr comment“ gilt in Cloud-Sitzungen nicht.
