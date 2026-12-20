### pruefer: Kennung K1c

- [P34] **K1c Klickziele** (Bauer 1598, 19.10.2026): Jeder Link, den ein Besucher klicken kann und den der PR erzeugt oder umleitet, wird auf Seitenart geprüft (keine API-/JSON-Adresse), und jeder neu erzeugte Belegtext Satz für Satz an dem Feld, das ihn füllt.

### pruefer: Kennung K2b

- [P35] **K2b Annahme ersetzbar?** (Daniel 19.10.2026, Videoload „Deutsch angenommen“): Bei jedem abgeleiteten oder angenommenen Wert (`dubAbgeleitet`, `estimated`, Pauschalregel) zählen, wie viele Fälle schon eine Messung derselben Sache im Cache oder an einem Zwilling haben — ein Check, der nur prüft, ob die Annahme zulässig ist, reicht nicht; 140 Telekom-Annahmen standen 6 Tage neben ihrer Messung.

### pruefer: Kennung K2

- [P36] **K2 Leser:** Jeder neue Wächter: Aufrufer greppen (`package.json`, `tools/check-logic-liste.txt`, `.github`; `tools/*.test.mjs` sammelt `tools/tests-alle.mjs` ohne Liste ein, dort zählt die CI-Zeile `[tests-alle] <datei>` als Beleg — 24.10.2026, 1919 fälschlich „ohne Aufrufer“) — ohne Tor ist er ein Befund (20.10.2026, PR 1659). Leser und Schreiber selbst greppen (Feldformat, neue Schlüsselform in geteilter Datei, Antworttext → Aufrufer in `extension/`, Wortlaut-Fix → alle Vorkommen in `web/src`, `worker/src`, `shared`, `pipeline`; Bauphasen-Feld → Kette bis `pipeline/lib/pruefung.ts` und jede `check-*-bestand.ts`, die es liest) und je einen einordnen; Fixture im Format des echten Erzeugers; vor einem neuen Schalter nach vorhandenem suchen. Ändert ein PR eine Antwort-Regel, alle Stellen derselben Aussage greppen (Kasten, Neuigkeiten-Zeile, Entdecken-Stufe; gemeinsames Feld wie `deErstausgabe.von`) — der CI-Prüfer sah bei 2382 nur den Kasten (29.10.2026).

### pruefer: Kennung K3

- [P37.1] **K3 Tore:** `mergeable` zuerst, ein Wächter, der im PR-Ereignis eine Basis braucht, nimmt den ersten Elternteil des Merge-Commits, nie `pull_request.base.sha` (bleibt veraltet, Prüfer 1580 R2), und sein Ablauftest baut einen Merge-Commit; `gh pr checks` einmal vor dem Urteil lesen (CONFLICTING/rot = „ändern“; kein `--watch`); jedes Rot im Urteil als „main-weit“ (dieselbe Prüfung auf origin/main rot, Lauf nennen) oder „PR-eigen“ kennzeichnen (19.10.2026: drei main-weite Ursachen färbten alle Ketten, Prüfer schrieben nur „Checks rot“), offene Befunde des letzten CI-Prüfprotokolls einzeln abhaken.
- [P37.2] Neue Prüfung: in welchem Tor läuft sie (vor-commit, PR-CI, Deploy, Bestandsbau), steht eine Ergebniszeile im CI-Log (Wegfall aus PR-CI ist Auflage; Startprüfung `file:///${process.argv[1]}` misst unter Linux nie)?
- [P37.3] Filter in Bau-Phase: Ablauftest in `check:logic`.
- [P37.4] Liest eine Bau-Phase Felder, die eine andere Phase setzt, die Reihenfolge in `build.ts` nachschlagen: setzt die andere sie erst danach, ist der Fix wirkungslos (2056 las Wege aus Phase 11-7 in Phase 10, live ohne Wirkung, 25.10.2026).
- [P37.5] Liest ein PR Konfiguration oder Skripte der Basis: Kulisse mit Basis in alter Form ohne das neue Skript; wirkt eine Prüfung nur bei einem Ereignisnamen (`GITHUB_EVENT_NAME`), nimmt ein Test genau diesen Start (und `if (false)` darauf).
- [P37.6] Cache statt Installations-/Bauschritt: der Schlüssel enthält alle Eingaben der nebenbei geprüften Dinge.
- [P37.7] PR an Mod, Hook oder Workflow: Test oder belegte Begründung, sonst „ändern“. `merge=union`-Listen und CONFLICTING: Probe-Merge auf aktuelles origin/main, Signaturen auf main gegen Aufrufe im PR; Merge-Commit: `git merge-tree` gegen `^{tree}`; Daten-Commit im PR: Konflikt prüfen, weglassen.
- [P37.8] Zählt ein Wächter über das ganze Repo (Grenzwert, Umfang), Probe-Merge auf aktuelles origin/main und dort fahren; mergeable und grüne Checks zeigen die Regression nicht (19.10.2026, Prüfer 1576).
- [P37.9] Beschleunigte oder lange Vorläufe immer mit `timeout`.
- [P37.10] Verspricht ein PR „im Bau nur Warnung“, jede Fehlerzeile derselben Sache in `check:bestand` suchen: die läuft im Bestandsbau (`tools/commit-data.sh`) und rollt bei Rot den ganzen Bau zurück (Prüfer 1644 R1, 20.10.2026).

### pruefer: Kennung K3c

- [P38] **K3c Umbau und Gesamt-Wächter (09.11.2026):** Der Prüfer gleicht den Umbau-Commit gegen main ab, bevor er „Umbau abtrennen“ verlangt (3108: lag über #3036 schon auf main). Schaltet ein PR eine Prüfung über das ganze Repo neu rot, verlangt er die Kette gegen den aktuellen main-Kopf (#2950/#3260).
