## Aussehen-Jobs: ein Bau für alle Teile, kurze Teile in einem Job (23.12.2026)

Anlass (Issue 7874): Höchstens 20 Jobs laufen gleichzeitig, am 22.12.2026 abends warteten rund 70. Eine Kette mit Oberfläche kostete 139–156 Runner-Minuten, davon 107–118 in den 19 Aussehen-Jobs (Läufe 51313645379, 51246282650, 51239352137); jeder davon baute `dist/` selbst (58–104 s).

**Bauweise:** `aussehen-bau` („PR-Aussehen – Bau“) baut einmal und legt `dist/` als Archiv `aussehen-dist` ab, jeder Teil der Matrix `aussehen` holt es. Sechs kurze Prüfungen laufen im Job „Kurze Teile“ über `tools/aussehen-gruppe.mjs`: Spuren nebeneinander, Zeitmessungen mit `--allein` danach.

**Fallen:**

- Nicht den Bau aus dem Job `bau` nehmen: er setzt `VITE_NEWSLETTER_API` (Worker-Adresse in der Seite), die Aussehen-Prüfungen messen ohne sie.
- Entpacken mit `tar -m`: `tools/dist-frisch.mjs` hält ein `dist/`, das älter als der Checkout ist, für veraltet, und die Prüfungen würden rot.
- Alle Bühnen-Prüfungen schreiben `buehne-dist/`: nie in zwei Spuren.
- `package.json`: `npm run build` steht im Baujob, darum liest `tools/pr-aussehen-betroffen.mjs` die Skripte beider Jobs.
- Neustart während des Baus: GitHub überspringt die wartenden Teile. `tools/kette-urteil.mjs` wertet das nur bei abgebrochenem Bau als abgebrochen; ein roter, fehlender oder übersprungener Bau ist rot.

**Wächter:** `tools/pr-kette-aussehen.mjs` (Form beider Jobs), `tools/pr-kette-aussehen.test.mjs` (keiner der 19 Teile von vorher fehlt).

**Offen:** „Bühne-Basis“ lief in fünf von fünf gemessenen Ketten 603–604 s und damit in das Budget von 10 min (`BASIS_BUDGET_MS`); die zwei gelesenen Logs melden „nicht messbar … kein Vergleich gegen main“ und enden grün.
