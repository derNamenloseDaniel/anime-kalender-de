## D1-Umbau eingespielt: 051, 052 und 053 am 13.10.2026

Bericht: `daniel-zum-abarbeiten/berichte/2026-10/d1-umbau-einspielen-2026-10-13.md`. Migration 050 lief schon früher per `d1 execute --file`, nicht per `migrations apply`; `d1_migrations` endete deshalb bei 049, und `migrations apply` wäre an 050 (doppelte Spalte `hash`) gescheitert.

- **052** (Spalte `schreib_tag.gelesen`) am 13.10.2026 12:33 MESZ per `execute --remote --file`: 54 gelesen, 1 geschrieben. Spalte per `pragma_table_info` bestätigt.
- **051** (Teilindex `prime_folge_offen (id) WHERE uebernommen = 0`) direkt danach: 61.501 gelesen, 18.194 geschrieben. `sqlite_master` zeigt den neuen Index.
- **`d1_migrations`** für 050, 051, 052 nachgetragen (`INSERT (name, applied_at)`, 7 geschriebene Zeilen); `migrations list --remote` nannte danach nur noch 053.
- **Worker** am selben Tag von dort deployt (`cd worker && npx wrangler deploy --config wrangler.toml`); `/health` antwortet 200, `wrangler tail` (60 s) ohne Fehler.
- **053** (Index `pruefung_folge`) am 13.10.2026 13:16 MESZ per `execute --remote --file` (Daniel: „mach 053“, Durchgänge an dem Tag kurz gehalten): 41.809 gelesen, 20.545 geschrieben, also wie geschätzt eine Schreibzeile je `pruefung`-Zeile und nicht doppelt. `d1_migrations` um 053 ergänzt (`INSERT (name)`), `migrations list --remote --config wrangler.toml` meldet „No migrations to apply“. Ohne `--config` sucht `migrations list` eine `wrangler.jsonc` und findet die Datenbank nicht.
- **Messfenster (überholt am 14.10.2026):** `d1-verbrauch.mjs` rechnete bis dahin gleitende 24 Stunden und summierte nur die 5 größten Abfragen; seit dem 14.10.2026 gilt der UTC-Tag, siehe den Abschnitt „D1-Verbrauchsmessung“ unten (13.10.2026 10:33Z vor den Migrationen: 508.442 gelesen, 5.547 geschrieben).
