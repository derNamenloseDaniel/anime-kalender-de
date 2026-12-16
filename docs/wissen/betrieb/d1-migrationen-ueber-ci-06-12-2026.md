## D1-Migrationen über CI (06.12.2026)

**Anlass:** Daniel 06.12.2026 zu E149 (Migration 067, ein `CREATE INDEX`): „e149 ja - permanent lösen“. Bis dahin spielte der Dirigent Worker-Migrationen lokal ein (`wrangler d1 execute … --file` plus Buchung) und brauchte dafür jedes Mal Daniels „ja“, weil Schreiben an der echten D1 lokal nur mit seiner Zustimmung geht.

**Ablauf (additive Migrationen, ohne Daniel):** Migration entsteht im PR (Prüfer, Zug; die PR-Kette meldet in `check:wachen` via `node tools/d1-migration-tor.mjs pr`: geänderte oder gelöschte gebuchte Datei = rot, neue nicht additive Datei = nur `::warning::`) → Fahrt bringt sie auf `main` → `.github/workflows/d1-migrationen.yml` (Auslöser nur `push` auf `main` mit `paths: worker/migrations/**`) spielt sie ein → **danach** deployt der Dirigent den Worker (nicht Teil des Workflows: ein Worker, der eine noch fehlende Spalte liest, ist schlimmer als eine Spalte ohne Leser).

**Schritte und Tore** (Urteilsstelle `tools/d1-migration-tor.mjs`, Test `tools/d1-migration-tor.test.mjs`):
1. `git diff --name-status --no-renames before after -- worker/migrations` (voller Verlauf). Ohne Vorgänger-Stand (before = 000…) rot.
2. `wrangler d1 migrations list DB --remote --config wrangler.toml` (Token `CLOUDFLARE_API_TOKEN` = „anime-kalender-deploy“, `CI=true`).
3. **Abgleich:** offene Liste muss in den neu hinzugekommenen Dateien aufgehen; eine gebuchte Datei, die der Push ändert oder löscht, ist rot. Keine offene Migration → grün, nichts tun. Unlesbare Liste (unbekanntes Format, 7403-Fehler) → rot, nie „leer“.
4. **Additiv-Tor:** erlaubt sind nur `CREATE TABLE IF NOT EXISTS` (nicht `AS SELECT`), `CREATE [UNIQUE] INDEX IF NOT EXISTS` (auch mit `WHERE`), `ALTER TABLE … ADD COLUMN`, Kommentare. Alles andere (DROP, DELETE, UPDATE, INSERT, REPLACE, RENAME, CREATE ohne IF NOT EXISTS, Trigger, Views, PRAGMA, WITH) → rot mit „Migration <name> nicht additiv: <Befehl> — Daniel spielt sie ein (E-Zeile)“. Zerlegung an `;` außerhalb von Strings und Kommentaren; ungeschlossener String oder Kommentar → rot.
5. **Budget-Tor:** `tools/d1-verbrauch.mjs` (UTC-Tag bis jetzt); über 50 % des Gratis-Tageskontingents (2,5 Mio. gelesen, 50.000 geschrieben; Konstante `BUDGET_ANTEIL`) → nicht einspielen. D1 bleibt Free, keine Paid-Stufe. Ohne Zahlen (Token ohne `Account Analytics: Read`, Abruf gescheitert) → rot. Hinweis: das Rot-Maß von `d1-verbrauch.yml` für Schreiben ist 80.000, dieses Tor ist mit 50.000 enger.
6. `wrangler d1 migrations apply DB --remote --config wrangler.toml`, danach erneut `migrations list`: muss leer sein, sonst rot.
7. Grün: eine Zeile im Job-Summary mit den eingespielten Dateien. Rot: Schritt „Befund melden“ (`LAUF_TOKEN`, wie `d1-verbrauch.yml`) → Statusanzeige; die Lauf-Art „D1-Migrationen einspielen“ steht dafür in `LAUF_ARTEN` (`worker/src/lauf-sql.ts`, die Kachel erscheint erst nach dem nächsten Worker-Deploy).

**Messung Tor über die vorhandenen 65 Dateien (06.12.2026):** 59 additiv, 6 nicht additiv (alle schon gebucht, in Ordnung): `047-schreiblast-indizes` (DROP INDEX), `051-prime-folge-offen-id` (DROP INDEX), `055-titel-zeile` (CREATE VIEW), `056-titel-zeile-netflix` (DROP VIEW, CREATE VIEW), `058-titel-zeile-seiten` (DROP VIEW, CREATE VIEW), `062-push-je-ip` (INSERT, CREATE TRIGGER, UPDATE). Der Test hält genau diese Liste als Ratsche.

**Grenzen / geht weiter zu Daniel:**
- Nicht additive Migration (Tabelle umbauen, Spalte löschen, Daten ändern, Trigger/View): der Workflow wird rot (gewollt, die Migration bleibt offen), Daniel bzw. der Dirigent mit seinem „ja“ spielt sie ein und bucht sie (`INSERT INTO d1_migrations …`, siehe „Eine Migration wird angewandt **und** gebucht“).
- Zwei Pushes dicht hintereinander: `concurrency` hält nur den jüngsten wartenden Lauf; dessen `before..after` kennt die Migration des verworfenen nicht → Abgleich rot („offen, aber nicht im Push neu“). Gewollt (lieber rot als raten); diese eine Migration von Hand einspielen.
- Eine Änderung an einer schon gebuchten Datei (auch ein Kommentar) ist rot, in PR und Push. Korrektur als neue Migration.
- Kein `workflow_dispatch`, kein PR-Auslöser: der Workflow lässt sich nicht von Hand mit freiem SQL füttern; ein verpasster Lauf (z. B. Budget-Sperre) wird durch einen erneuten Lauf der Actions-Ansicht („Re-run“) wiederholt, nicht durch neuen Push.
- Ob der Token `Account Analytics: Read` trägt, ist ungemessen; sonst bleibt das Budget-Tor rot (`CLOUDFLARE_ANALYTICS_TOKEN` hat Vorrang, wie in `d1-verbrauch.yml`). Der erste echte Lauf ist erst bei der nächsten Migration zu sehen.
