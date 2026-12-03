# Bericht reihe-de-zuerst-0312 (Nachbesserung, PR 5767)

- Alle roten Jobs gingen auf diesen PR zurück, zwei Ursachen: (1) Test fehlte in `tools/check-logic-liste.txt` → Logik 1/2 und Workflows 2 (Schreiber-Prüfung); (2) Patch Note hatte 10 statt 8 Wörter → `check:patchnotes` brach den Bau ab (Bau und Installation, PR-Datenbau, alle PR-Aussehen-Jobs mit `npm run build`).
- Behoben: Test eingetragen (Liste sortiert), Patch Note „Reihen zeigen Teile mit Synchro zuerst“ (6 Wörter), Datenwächter-Kommentar im Test.
- Rot-Probe (Basis rot: „detail.gruppeFilme: erst mit, dann ohne Synchro“, Exit 1; neu grün) steht im Kommentar „Nachbesserung“ an PR 5767, gepostet vor dem Push.
- Gepusht auf `fix/reihe-de-zuerst-0312` (origin/zug eingemergt). CI läuft neu; Ergebnis nicht abgewartet.
- Nicht lokal prüfbar (kein node_modules): `check-patchnotes.ts`, `tsc`; die Kette prüft sie.

Rückblick: gut: Fehlerlogs zeigten beide Ursachen sofort. Schlecht: Ich habe Prüfliste und 8-Wörter-Grenze beim ersten Bau übersehen, obwohl `check-logic-alle.mjs` und `check-patchnotes.ts` sie verlangen. Unerwartet: `gh pr comment` und `gh pr checks` laufen über GraphQL und sind hier gesperrt; REST (`gh api …/issues/N/comments`, `…/check-runs`) geht. Vorschlag: In bauer.md bei „Neue Datei“ „neuer Test → check-logic-liste.txt“ und „Patch Note ≤ 8 Wörter“ nennen. Veraltet: nichts.
