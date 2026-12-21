# Auswertung der Wache

Die Wache (`daniel-zum-abarbeiten/00-wache.md`) meldet, wenn der Bestand etwas
verliert. Sie kann nicht wissen, **warum** — hier steht es. Neue Auswertungen
kommen oben dazu, ältere bleiben stehen: An der Reihe zeigt sich, ob eine Lücke
wiederkehrt.

**Aufbau (seit 20.12.2026).**
Die Einträge liegen je Monat unter `daniel-zum-abarbeiten/archiv/wache-auswertung/JJJJ-MM.md`, neuester Eintrag oben. Der **laufende Monat** ist die Datei mit dem jüngsten Namen. [Verzeichnis](archiv/wache-auswertung/verzeichnis.md): je Monat Anzahl und Zeitraum der Einträge.

- Lesen: nur die jüngste Monatsdatei, wenn es um den aktuellen Stand geht; ältere Monate nur bei Bedarf. Suche: `grep -rn "<Stichwort>" daniel-zum-abarbeiten/archiv/wache-auswertung/`.
- Schreiben: `node tools/wache-urteil.mjs --uebernehmen` setzt den Eintrag oben in die Monatsdatei des Berliner Monats (legt sie bei neuem Monat an, schreibt das Verzeichnis neu). Von Hand ebenso: oben in die laufende Monatsdatei.
- Delta-Wache (`tools/delta-pruefen.mjs`) liest alle Monatsdateien (Zeilen „Urteil: gewollt · Bestandsstand …“); Wortlaut und Reihenfolge der Einträge sind unverändert.
