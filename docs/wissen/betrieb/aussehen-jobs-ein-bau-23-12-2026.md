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

**Bis 27.12.2026:** „Bühne-Basis“ lief in fünf von fünf gemessenen Ketten 603–604 s und damit in das Budget von 10 min (`BASIS_BUDGET_MS`); die zwei gelesenen Logs melden „nicht messbar … kein Vergleich gegen main“ und enden grün.

**Bühne-Basis in Scheiben (27.12.2026):** Seit #8396 wird der Vergleich gegen main fertig (448 Zellen, Lauf 52155918753: Basis 6 min, Kopf 5 min, Job 706 s). Damit war er der längste Job der Kette. Jetzt drei Scheiben (`basisScheibe`), dafür Bühne-Messen drei statt fünf (dort 164–217 s je Job, davon rund 80 s Einrichtung): gleiche Zahl an Jobs. Eigener Schlüssel, weil der Umfang (`scheibe`, nur berührte Mockups) für die Basis nicht gilt.

**Ansichten in drei Teilen (27.12.2026):** Danach war „Ansichten“ der längste Job (596 s, Kopf 588a61c0b). `check:ansichten-desktop` fährt jetzt nur die zwei Bahnen (`--bahnen`, rund 225 s). Die Prüfungen ohne Nebenlast (`check:ansichten-allein`, 164 s) laufen im Job „Ansichtswechsel“ nach `check:cls-wechsel`, die Kanten-Messungen (`check:ansichten-kanten`, 166 s) im Job „Panel“. Je einzeln hintereinander, gleiche Zahl an Jobs. `npm run check:ansichten` fährt weiter alles.
