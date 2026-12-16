<!-- Fortsetzung von „Sammeln und Zusammenführen sind zwei Läufe — nur der zweite darf rot werden“ (Teil 2 von 2), Teil 1: sammeln-und-zusammenfuehren-sind-zwei-laeufe-nur-der-zweite.md -->
  Der Unterschied zum alten Weg ist nicht die Vorsicht, sondern **wer
  entscheidet**. `commit-data.sh` löst jeden Konflikt selbst auf: hart auf den
  Fernstand, eigene Quellen darüber. Das ist schnell und meistens richtig — am
  29.08.2026 hat genau dieser Reset 19 berichtigte Handbelege wieder auf ihren
  alten Stand gesetzt.

  **Angestoßen wird per `workflow_run`, nicht per `workflow_dispatch`.** Ein
  Workflow, den das GITHUB_TOKEN auslöst, startet keine weiteren Workflows;
  der Merge-Lauf hängt deshalb hinter den Sammlern und sieht selbst nach, ob
  ein `daten/*`-Zweig offen ist. Ist keiner offen, endet er in Sekunden, ohne
  Claude zu starten.

  **Was Claude zusammengeführt hat, baut erst der nächste planmäßige Lauf.**
  Den Bau an den Merge-Lauf zu hängen wäre naheliegend und falsch: Er endet
  auch dann grün, wenn er nichts zu tun hatte — also bei fast jedem Zyklus.
  Der Bau liefe dann 26-mal am Tag doppelt, jedes Mal mit einer Zeile in der
  Statusanzeige. Ein Konflikt ist der Ausnahmefall, und eine Stunde Verzug ist
  dort verkraftbar.

  **Mehrere Konflikt-PRs: Nachlauf statt Verlust (23.11.2026, Lauf 45183026486).**
  Claude löste 4679 und 4676 nacheinander auf; `daten-pr-mergen.sh` mergte 4679, main
  bewegte sich, 4676 stand wieder im Konflikt, der Lauf endete rot. Klasse: jeder Lauf mit
  mehr als einem Konflikt-PR verliert alle außer dem ersten (gleiche Cache-Dateien).
  Jetzt meldet das Skript einen PR, der erst nach einem Merge desselben Laufs im Konflikt
  steht, als `nachlauf=<Nummern>` in `$GITHUB_OUTPUT` (Notice, kein Fehler, Ausgang 0), und der
  Job `anstossen` (läuft auch nach rotem Merge-Job, `!cancelled()`) startet
  `claude-daten-merge.yml` per `workflow_dispatch` mit dem GITHUB_TOKEN (Ausnahme vom
  Schleifenschutz). `actions: write` hat nur dieser Job, nicht Claude (Bash). Ohne Merge im
  Lauf bleibt ein Konflikt rot und stößt nichts an. Obergrenze: Eingabe `durchgang` (1, 2, 3);
  ab Durchgang 3 wird `anstossen` rot statt neu anzustoßen, ein unlösbarer PR verbraucht so
  nicht endlos Claude-Kontingent. Verworfen: Claude mergt je PR sofort (sein Token umgeht das
  Ruleset nicht); mechanisches `git merge origin/main` ohne Claude (Datenkonflikte entscheidet
  Claude). Test: `tools/daten-pr-mergen.test.mjs` (Skript-Fälle und Verdrahtung des
  Workflows). **Prüftermin:** nach dem ersten Lauf mit zwei Konflikt-PRs prüfen, ob der zweite
  Durchgang startet (nicht im echten Lauf belegt).
- **`Bestand — zusammenführen und bauen` führt zusammen**: Meldungen einarbeiten,
  Rohfolgen zuordnen, bauen, Arbeitslisten, Vorschaubilder, `check:bestand`,
  `data:check`. Er hängt per `workflow_run` an allen dreien und **darf rot
  werden** — wird er es, ist wirklich etwas am Bestand kaputt.
- **Der Deploy hängt jetzt an ihm**, nicht mehr an den Sammlern: Die bauen keinen
  Datensatz mehr, den man ausliefern könnte.

**Und seit dem 17.09.2026 wird auch der Bau nicht mehr durch Daten rot.** Neue
Handbelege aus dem Briefkasten gehen erst durch `check:logic`, bevor der Bau sie
sieht; nach dem Bau prüft `commit-data.sh` `check:bestand` **und** `check:logic`.
Verletzt etwas eine Zusicherung, nimmt der Lauf die neuen Meldungen zurück, sie
bleiben im Briefkasten (abgehakt wird erst nach dem Commit, `--abhaken-spaeter` /
`--nur-abhaken`), und die Statusanzeige zeigt den Lauf **gelb** (`warnung`) mit
Grund — keine Fehlermail. Rot bleibt für Code, also meist für meinen Push. Anlass:
Nachtmeldungen am Reihenkopf machten drei Deploys rot, weil sie ungeprüft als
Quelle committet wurden. **Eine gelbe Karte wird behandelt wie eine rote.**

**Prüfwerkzeuge (12.10.2026):** `npm run check:logic` bricht beim ersten roten Ergebnis ab;
`npm run check:logic -- --alle` lässt alle laufen und listet am Ende jede rote Prüfung (Exit 1).
Die PR-Kette fährt `check:logic` seit 18.11.2026 in zwei Jobs (`check:logic-1`/`-2` = `--teil 1/2`/`2/2`, jede zweite Prüfung je Teil; Wächter `tools/check-logic-teil.test.mjs`); Deploy und Bestandsbau fahren weiter das ganze `check:logic`.
`check:panel` und `check:ansichten` melden mit dem Befehl `npm run build`, wenn `dist/` fehlt oder
älter als `web/src` ist (baut nie selbst). `commit-data.sh` nimmt für `DATEN_WARNUNG` auch Zeilen
mit `FEHLER:` auf (Test in `commit-data-test.sh`).

**Der Alarm über stumme Quellen wandert mit.** Ein Sammler, der eine Quelle nicht
erreicht, ist kein Fehler — dass sie seit Tagen schweigt, schon. `data:check`
steht deshalb im Bau-Lauf, an der Stelle, die es beurteilen kann.
