## Hauptthread messen ohne Server: `tools/hauptthread-messen.mjs` (19.12.2026, N-610)

Die Kettenläufe nennen nur Kennzahlen (TBT, LCP), keine Aufschlüsselung. Das Werkzeug zeigt, welche Funktion die Long Tasks füllt. Es braucht keinen Server und keinen Port: headless Chromium liefert `dist/` über `page.route` aus (Host `anime.test`), jede fremde Adresse wird blockiert (Bilder bekommen ein 1-Pixel-GIF), es geht nichts nach außen.

- **Bau mit Quellkarte** (Standardbau hat keine): `npx vite build --sourcemap` (≈ 9 s, 163 MB; danach `dist` löschen).
- **Aufruf:** `node tools/hauptthread-messen.mjs dist [--route kalender|datenbank|titel|#/…] [--titel <adresse>] [--laeufe 5] [--drossel 4] [--zaehle f1,f2] [--json]`; Standard 5 Läufe, CPU 4×, 9 s je Lauf.
- **Ausgabe:** Median und Spanne der TBT (Long Tasks ab FCP, nur der Teil über 50 ms), geteilt in „Start“ (FCP bis erste Liste, erstes `.ak-oeffnen`) und „Nachladen“; Eigenzeit je Funktion mit Datei:Zeile aus der Quellkarte (V8-Profil, 1 Lauf); mit `--zaehle` Aufrufzähler je Funktion (Precise Coverage, eigener Lauf, Name im Bündel oder in der Quellkarte).
- **Getrennte Läufe:** Profil und Zählung verlangsamen die Seite und verfälschen die TBT; die TBT-Läufe laufen ohne beides.
- **Nicht Lighthouse:** Die Zahl ist nicht mit dem Lighthouse-Wert der Kette gleichzusetzen. N-602 maß lokal 1070 ms, die Kette 585 ms: anderer Rechner und andere Drosselung (hier nur CPU, kein Netz, kein Lantern), der TBT-Zeitraum endet nicht an der Interaktivität, sondern nach 9 s. Taugt für Vorher/Nachher am selben Rechner mit Reihe (Spanne ansehen), nicht für den Vergleich mit den Kettenwerten.
- **Grenzen:** Das Profil endet auf der Seitenzeitleiste beim Stopp (Anfang = Ende − Dauer, wenige ms Ungenauigkeit); eine Probe je Funktion = 1 ms; eine einzelne Profil-Reihe schwankt stark (`--profil-laeufe 3` nimmt den Median).
- **Getestet:** die reine Auswertung in `tools/hauptthread-auswertung.mjs` mit `tools/hauptthread-messen.test.mjs` und Mutationsliste `tools/mutationen/hauptthread-auswertung.json`; der Browserteil nur durch echte Läufe (Zahlen im PR-Text).
