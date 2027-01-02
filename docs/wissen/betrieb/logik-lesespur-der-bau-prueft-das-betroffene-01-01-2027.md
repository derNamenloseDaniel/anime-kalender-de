## Lesespur: der Bestandsbau prüft nur, was die geänderten Dateien betrifft (01.01.2027)

Der Schritt „Änderungen committen“ fuhr fast immer alle Prüfungen von `check:logic` (7 bis 10 min), auch wenn sich nur Dateien unserer Läufe bewegt hatten.

- **Belegter Inhalt** (`logik-beleg.mjs belegt`): Wie der Deploy lässt der Bau die Prüfung aus, wenn ein Bau-Commit der letzten 30 denselben Abdruck belegt. Allein zu wenig: 3 von 50 Bau-Commits. Der Checkout hat Tiefe 1, deshalb holt ein eigener Schritt davor den Verlauf (1,1 s); `origin/main` rückt dabei nicht nach.
- **Lesespur** (`tools/logik-spur.mjs`): Der Job „Lesespur“ in `nachlauf.yml` fährt `check:logic --spur` unter `strace` und legt je Prüfung die angefassten Datendateien samt Dateiständen in den Actions-Cache (`logik-spur-…`). `commit-data.sh` lässt aus, was dort auf demselben Code grün war und keine geänderte Datei liest.
- **Immer dabei:** rote Prüfungen, git-Leser, Netz-Zugriffe (`connect`), Zugriffe auf `data/cache/`, `public/data/` oder Dateien ohne Dateistand (Bot-Dateien ohne Leser, ignorierte Dateien), jede unbekannte Prüfung. **Voll:** Änderung außerhalb der beweglichen Pfade (`BEWEGLICH`), Spur fehlt, kaputt oder älter als 24 h. Der Grund steht im Log („check:logic voll: …“).
- **Beleg:** Nach dem Teil-Lauf schreibt der Bau dieselbe Zeile „Logik-geprueft“; jede Prüfung lief jetzt oder in der Spur auf gleicher Eingabe. Zeitabhängiges fängt der „Nachlauf auf main“, der immer alles fährt.
- **Neue bewegliche Orte:** Schreibt ein Bau-Schritt eine versionierte Datei außerhalb von `BEWEGLICH`, läuft wieder alles; das Log nennt sie.

Nachrechnung (1446 Prüfungen, 50 Bau-Commits bis 01.01.2027, Spur 40 min vor dem Bau): je Bau 353 statt 1446 Prüfungen, 819 statt 1880 Prüfsekunden; 40 Bauten Teil-Lauf, 7 voll, 3 ganz ohne. Spur 20 min alt: 159 Prüfungen, 613 s, 46/1/3. Immer dabei: 84. Gemessene Teil-Läufe (Actions, 9 kaputte Dateien): 92 bis 149 s bei 84 bis 187 Prüfungen. Unter `strace` braucht der Lauf das 1,36-Fache.
