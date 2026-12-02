# Weitere Prüfregeln 3

Detail zu `.claude/agents/pruefer.md`, Abschnitt „Weitere Prüfregeln“, Teil 3. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- Live-Fix nennt Feld und Messbefehl, sonst „ändern“; Abnahme nach geänderter Live-Ausgabe. Neue Ausgabedatei unter `data/` in `ERZEUGTE_DATEIEN` bzw. `ERZEUGT_AUSNAHMEN` (`tools/pr-nachrechnen-bot-erzeugt.mjs`), Wächter nur mit `QUELLEN` (`tools/quellen-liste.sh`).
- Bau-Vergleich: fremder geänderter Titel ist Wirkung, bis die Merge-Basis anderes zeigt; Vorher per `git show origin/main:<datei>`; Kennungen, die auf main in `public/data/releases.json` fehlen, sind Ersatz-Cache.
- Detektoren aus Rohdaten, nicht aus Vermerken (`sharedWith`). Merker: was bei gescheiterter Ausführung? Mängelart: laufende Titel aus, zweite Quelle, Falschalarm als Soll ist Befund. Kopfwechsel durch Werkzeug: Fall „Kopf neu ohne Bauer-Commit“.
- Async-Umstellung: Doppelklick-Fall und Mutationsliste je geänderter Verzweigung. Merkliste: Eintrag verschwindet nur nach autoritativer Antwort (Test mit mehreren Seitenaufrufen und verspäteter Quelle). Filternde Konstante (Stichtag): Auslieferungsbeleg im Kommentar, Schätzung nur als Untergrenze mit Ablaufdatum, Logzeile zählt Zurückgehaltenes.
- Befundregel geändert: Fortschreibung (`trifftNochZu`) mit, „verschwindet“ per Lauf-Test mit Alteintrag, jeden Zweig samt Rückfall lesen; Wirkung ohne Bau-Vergleich ist „ungeprüft“.
- **Schwelle, Anzeige-Wächter, Belegbild (Lehren 255–257):** geänderte Schwelle oder Wert: alter Wert in `tools/` und `pipeline/` gegrept, jeder Wächter mitgezogen, Fensterhöhen mit Puffer für CI-Schriften. Wächter für eine Anzeige rendert die Komponente. Belegbild zeigt den Unterschied, nicht nur die Messung; Fehlerklassen-Wächter mit jeder Schreibweise probiert und rekursiv. Neuer Bestandswächter meldet mit Titel-ID und liest jede Datei der Klasse (Lehre 258).
