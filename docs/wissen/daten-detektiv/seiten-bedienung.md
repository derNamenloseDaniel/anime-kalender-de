## Seiten-Bedienung (23.12.2026, Issue 7883)

`npx vite build && node tools/seiten-bedienung.mjs [--nur <Ansicht>] [--json <datei>]` — bedient die gebaute Seite (320/390/820/1280, hell/dunkel) ohne Server über `page.route` und gibt nur Verstöße aus; rund 4 min, Budget 285 s; reicht es nicht, läuft zuerst die Scheibe des Tages (jeder siebte Auftrag, in einer Woche alle), und die Ausgabe nennt das Ausgelassene. Teile: `tools/seiten-bedienung/`, Kulisse: `tools/seiten-bedienung.test.mjs`. Jeden Tag am Ende, rund 6 s: `filterfenster.mjs`, der Filter überlebt jedes Schließen des Filterfensters (allein: `--nur Filterfenster`). Täglich zuerst neben `scroll-stelle.mjs`: `reiter-zurueck.mjs` tippt durch die Reiter und geht mit Zurück denselben Weg.

Fallen beim Bauen, jede hat Fehlalarme erzeugt:

- Einfahrende Panels erst nach zwei Bildern als Animation sichtbar: ohne Warten meldet der Überstand das ganze Panel.
- Die Seite schreibt die Ansicht teils in den Pfad (`/datenbank/`), Zurück also nach Pfad und Raute vergleichen.
- 1×1-Knöpfe „Details zu …“ sind Absicht (die Karte ist das Ziel).
- Ein Element zählt je Breite einmal, sonst reicht die Zeit nicht (Kopfleiste in jeder Ansicht).
- Chromium ohne Proxy und Namensauflösung: Rahmen fremder Seiten (Trailer) verlassen den Rechner sonst an `page.route` vorbei.

**Stelle je Reiter (27.12.2026, N141):** `scroll-stelle.mjs` geht Datenbank → Kalender → Datenbank → News → Datenbank → Kalender und läuft auf Handy und Rechner jeden Tag zuerst (`taeglich`), nicht nur in der Wochenscheibe. Fallen: Eine laufende weiche Bewegung schiebt Chrome nach `scrollTo` noch 24 bis 354 px nach, erst das zweite Setzen im nächsten Bild sitzt. Der Browser stellt beim Neuladen der Datenbank mal 0, mal 145 her (auch vorher schon), darauf keine Prüfung bauen.
