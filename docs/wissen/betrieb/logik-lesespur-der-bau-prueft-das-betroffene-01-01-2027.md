## Lesespur: der Bestandsbau prüft nur, was die geänderten Dateien betrifft (01.01.2027)

Der Schritt „Änderungen committen“ fuhr fast immer alle Prüfungen von `check:logic` (7 bis 10 min), auch wenn sich nur Dateien unserer Läufe bewegt hatten.

- **Belegter Inhalt** (`logik-beleg.mjs belegt`): Wie der Deploy lässt der Bau die Prüfung aus, wenn ein Bau-Commit der letzten 30 denselben Abdruck belegt. Allein zu wenig: 3 von 50 Bau-Commits.
- **Lesespur** (`tools/logik-spur.mjs`): Der Job „Lesespur“ in `nachlauf.yml` fährt `check:logic --spur` unter `strace` und legt je Prüfung die angefassten Datendateien samt Dateiständen in den Actions-Cache (`logik-spur-…`). `commit-data.sh` lässt aus, was dort auf demselben Code grün war und keine geänderte Datei liest.
- **Immer dabei:** rote Prüfungen, git-Leser, Zugriffe auf `data/cache/` oder `public/data/`, jede unbekannte Prüfung. **Voll:** Änderung außerhalb der beweglichen Pfade (`BEWEGLICH`), Spur fehlt, kaputt oder älter als 24 h. Der Grund steht im Log („check:logic voll: …“).
- **Beleg:** Nach dem Teil-Lauf schreibt der Bau dieselbe Zeile „Logik-geprueft“; jede Prüfung lief jetzt oder in der Spur auf gleicher Eingabe. Zeitabhängiges fängt der „Nachlauf auf main“, der immer alles fährt.
- **Neue bewegliche Orte:** Schreibt ein Bau-Schritt eine versionierte Datei außerhalb von `BEWEGLICH`, läuft wieder alles; das Log nennt sie.

Messung (1445 Prüfungen, 50 Bau-Commits bis 01.01.2027): je Bau 442 statt 1445 Prüfungen, 835 statt 1880 Prüfsekunden; 36 Bauten Teil-Lauf, 11 voll, 3 ganz ohne. 984 Prüfungen fassen keine Datendatei an, 31 waren nicht zuzuordnen. Unter `strace` braucht der Lauf das 1,36-Fache.
