# Datenläufe entwerfen und ändern — Zielbild, Lieferung, Sichtbarkeit, vor dem Push, Messen

Teil 1 von 2 des Skills `datenlaeufe-entwerfen`; Einstieg: [SKILL.md](SKILL.md).

# Datenläufe entwerfen und ändern

Entstanden am 05.10.2026 aus einer Vollprüfung der Läufe von anime-kalender-de (Messwerte und Fälle: `docs/wissen/betrieb.md`, Abschnitt „Datenläufe neu geschnitten").

## Das Zielbild

1. **Sammeln und Liefern trennen.** Ein Sammler holt, ein anderer Lauf baut. Der Sammler schreibt nie auf `main`, er reicht ein (Pull Request).
2. **Jede Tatsache hat einen Schreiber.** Zwei Läufe an einer Datei sind ein Konflikt, der noch nicht passiert ist. Gemeinsame Zustandsdateien werden je Schlüssel zusammengeführt
   (`source-health.json`: der jüngere Eintrag), nicht als Text.
3. **Nur zurücklegen, was man selbst geändert hat.** Wer beim Aufsetzen auf den Fernstand alle Quellen rettet, überschreibt, was ein anderer inzwischen aktualisierte. Die Gruppe, die
   „alle Datenläufe hintereinander" hielt, war die Folge davon — und kostete Stunden.
4. **Gruppiert wird nach Server und nach Abhängigkeit.** Eine Drosselung („6 Sekunden je Seite") ist eine Sperre, keine Uhrzeit; sie gilt über Workflows hinweg (Job-Gruppe). Schritte, deren
   Eingabe ein anderer schreibt, bleiben in einem Job in dieser Reihenfolge; alles andere läuft nebeneinander.
5. **Der Zeitplan kommt von einer pünktlichen Uhr.** GitHubs Cron kam gemessen 4–7 Stunden zu spät. Eine zweite, unabhängige Linie (Wache) holt Überfälliges nach.

## Die Lieferung ist der gefährlichste Schritt

Alles vor ihr lässt sich wiederholen — sie nicht. Ein Sammler braucht drei Dinge **bevor** er sich für fertig hält:
**Sicherung** (geänderte Dateien als Artefakt, bevor eingereicht wird), **Wiederholung** (mehrere Versuche, jeder auf dem frischen Stand) und einen Weg, **Gesichertes nachzuliefern**.
Dazu steht das Einreichen mit `if: always()` am Ende **jedes** Jobs: Ein hängender Schritt kostet nur sich selbst.
**Schritte mit `if: steps.X.outputs…` immer für den Fall „Schritt X rot, Ausgabe gesetzt“ prüfen:** ohne `!cancelled()`/`always()` wird der Schritt nach einem roten Schritt übersprungen (PR 4725: Nachlauf-PR ging bei Exit 1 des Merge-Skripts verloren); die Verdrahtung prüft ein YAML-Test.
**Prüfschritt vor dem Commit eines Bestandslaufs (PR 1932, 24.10.2026):** Er blockiert auch bei Rot, das nicht vom Bestand kommt (z. B. Fehler in `extension/` auf main). Die PR-Beschreibung nennt dieses Risiko und den Alarm, der es auffängt (`bestand-rot-alarm`).

## Sichtbarkeit

- `continue-on-error` allein macht Fehlschläge zu grünen Haken. Schritte laufen über einen Rahmen (`tools/schritt.sh`): Zeitgrenze, Anmerkung, Zusammenfassung, gelbe Meldung.
- **Was ein Lauf schreibt, muss in einer Liste stehen, die geliefert wird.** Prüfung zur Laufzeit (`quellen_verloren`), nicht nur beim Einrichten: Zwei Ausgaben gingen wochenlang verloren, weil sie fehlten.
- Ein Alter, das im Dateisystem steht, ist in der CI keins (Checkout setzt alle Zeiten). Alter gehört ins Repo.
- **`GITHUB_ENV` wirkt erst im nächsten Schritt (16.11.2026, PR 4005):** Hängt ein Schritt zweimal an dieselbe Variable an (`DATEN_WARNUNG=${DATEN_WARNUNG:+…}`), sieht der zweite Zugriff den ersten nicht, und der letzte überschreibt. Den Wert in der Shell mitführen, dann schreiben.

## Vor jedem Push nach `.github/workflows/`

1. Ein laufender Sammler hindert den Push nicht mehr: sein Zweig-Push läuft mit dem App-Token samt Recht `workflows` (Beleg 12.11.2026, betrieb.md „Workflow-Sperre“). Ausnahme bleibt `claude-daten-merge.yml` (Konfliktauflösung, Push mit dem Claude-Token): dort vorher `node tools/sammler-laeuft.mjs` (Exit 0 = kein Sammler läuft).
2. `npm run check:workflows` **und** `npm run typecheck` (Wurzel). Ein Test, der den Worker importiert, bricht den Wurzel-Typecheck (Deploy zweimal rot).
3. Nach dem Push einen Testlauf der kleinsten Variante (`workflow_dispatch`) und das Protokoll lesen, nicht nur die Farbe. Eine neue Action mit App-Token läuft **vor dem Merge** einmal (Testlauf oder `workflow_dispatch` vom Zweig) bis hinter den Token-Schritt; `permission-*` nur aus `APP_RECHTE` (`tools/app-token-sperre.mjs`), sonst 422 (cloud-abgabe.yml, 27.11.2026: 13 Abgaben blieben liegen).

## Messen vor dem Umbauen

`gh api repos/<r>/actions/workflows/<w>/runs` liefert Erstellungs-, Start- und Endzeit; `.../runs/<id>/jobs` die Schrittzeiten. Daraus: Verzögerung gegen den Plan, Wartezeit in der Gruppe, abgebrochene
Läufe samt dem, was gerade lief, und die längsten Schritte. Erst dann entscheiden — und die Messung ins Betriebswissen schreiben, mit Datum.
