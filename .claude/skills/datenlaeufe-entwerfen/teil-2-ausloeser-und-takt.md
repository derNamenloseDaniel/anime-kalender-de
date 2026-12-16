# Datenläufe entwerfen und ändern — Auslöser, Kontingent, Takt, Handbelege, Beleglauf vom Zweig

Teil 2 von 2 des Skills `datenlaeufe-entwerfen`; Einstieg: [SKILL.md](SKILL.md).

## Auslöser streichen: Bedingungen am Ereignis mitziehen (25.10.2026)

Wer `schedule` (oder einen anderen Auslöser) streicht oder ersetzt, sucht alle `github.event_name`-Bedingungen im Workflow ab. Im Nativ-Repo hing die Regel „gleicher Stand, kein Bau“ am `schedule`-Ereignis; nach dem Wechsel auf den Wecker-Dispatch hätte jede Stunde ein voller Bau samt Deploy gestartet. Vorher auch die Actions-Policies des Repos lesen (`gh api repos/<r>/actions/policies`): Eine Regel `restrict_action_events` für den Pfad lässt nur ihre Ereignisse zu, jeder andere Start endet als `startup_failure` ohne Jobs (21.11.2026, Prüfer nach PR 4495). Die Policy-Änderung gehört als E-Zeile vor den Merge.

## Auslöser hinzufügen: Kontingent rechnen (10.12.2026)

Wer einem Workflow einen Auslöser gibt (`workflow_run`, `push`, Wecker), rechnet vorher Läufe je Stunde × REST-Abrufe je Lauf gegen das Kontingent des benutzten Tokens: PAT = Daniels Konto, 5000/h für alles, was mit ihm läuft; `GITHUB_TOKEN` = 1000/h je Repo. Ein Ereignis-Lauf arbeitet nur ab, was das Ereignis betrifft, ein Vollscan bleibt dem Zeitplan. Anlass: Ab 08.12. startete jedes Ende von Kette und Prüfer den Nacht-Merger, der jedes Mal alle offenen PRs mit dem PAT las; am 10.12. 32 Läufe in einer Stunde, rund 3900 Abrufe/h, Kontingent um 12:05 leer (Lehre 287).

## Takt eines Sammlers erhöhen: gemeinsame Dateien und Statusanzeige zuerst (27.10.2026)

Wer einen Sammler in einen häufigeren Lauf hebt (PR 2186, CR-Neu stündlich), listet **vor** dem PR jede Datei, die danach zwei Läufe schreiben (`tools/quellen-pr.sh`: wer gewinnt bei Überschneidung?), und was ein Scheitern des neuen Schritts in der Statusanzeige auslöst (`lauf-abmelden.sh`, eigener `$MELDER fehler`). Beides fand sonst erst der Prüfer (A2/A3). Eine Erhöhung gegen einen Dienst mit Nutzungsverbot ist Daniels Entscheidung (F90), nicht die des Dirigenten.

## Handbelege aus „Meldungen einarbeiten“ sieht nur `check:bestand` (12.11.2026)
Was der Bestandsbau beim Einarbeiten aus D1 als Handbeleg schreibt, durchläuft nie die PR-Kette; nur `check:bestand` im Bestandsbau fängt es (12.11.: Bestandsbau rot durch eine Meldung vom 16.10., Urusei-Prime-Seite). Ein Wächter gehört deshalb in den Schritt selbst (Auftrag `meldungen-einarbeiten-keine-fremde-adresse`).

## Beleglauf vom Zweig (`--ref`): was vom Zweig kommt, entscheidet der Checkout (10.11.2026)
`gh workflow run <datei> --ref <zweig>` nimmt das Workflow-YAML vom Zweig. Skripte kommen nur dann auch vom Zweig, wenn `actions/checkout` ohne `ref` auscheckt (z. B. `d1-verbrauch.yml`); die Sammler checken mit `ref: main` aus, dort belegt so ein Lauf Skriptänderungen erst nach dem Merge (vorher Prozesstest). Vor dem Beleglauf den Checkout im YAML nachsehen. Er reicht echte Daten-PRs ein, und der Sammler mergt die grünen selbst: das im Auftrag einplanen (PR 3282).
