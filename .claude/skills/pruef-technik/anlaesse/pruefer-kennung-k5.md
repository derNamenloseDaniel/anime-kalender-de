### pruefer: Kennung K5

- [P41.1] **K5 Wächter:** Geparstes Dokument verlangen; bei Code-Scannern Pflicht-Umgehungen Namensraum-Import, Alias, `fs/promises`, Re-Export, dynamischer Import, `globalThis[...]`; Bindungs-Wächter: `const`, Lage, Neuzuweisung, Verdecken, lokal neu deklarierter Argumentname; Zugriffsweg (`obj['f']()`); Umgehung versuchen (Anführungszeichen, Leerzeichen im Wert, Flow-Syntax, `|| true`, `&`, `env`/`shell`/`working-directory`/`timeout-minutes`/`defaults.run.shell`, `npm run` ohne `--`, verschobener oder zusätzlicher Schritt, ganzer `run`-Block, Skript-Aufruf als eigener Prozess samt Job-`if`/`continue-on-error`, Schlüssel-Whitelist samt Werten, `${{ secrets.* }}`/`github.event.*` in Ausnahmen, indirekte Token-Wege per Composite-Aktion); lieber eine Laufzeitsperre; Freigabe-Sperren als Laufzeitprobe mit Attrappe (genaues Aufruf-Log).
- [P41.2] Sperr-Hooks gegen die echte Befehlshistorie abspielen (je Befehl mit echtem Ausgangsordner), Pfad-Ausnahmen auch mit Gegenfall, Budget gegen echte Browser-Abrufe; Spur-/Hook-Wächter mit Sonden (Worker-Thread, `cpSync`, Unterprozess, Stream, native Leser); `continue` im Wächter mit Rückfall-Mutation; Parser an echtem Rot-Fall; Vollständigkeitssperre und Ergebniszeile in R1; Messskript belegt das Thema im Ergebnis.
- [P41.3] Eine Eigenschaftsprüfung ruft die geprüfte Funktion nie als ihr eigenes Orakel auf (19.10.2026, Prüfer 1579).
- [P41.4] Code-Scanner gegen den echten Bestand fahren, je Syntaxform (Generic-Pfeil `<T>(x) =>`, Type-Assertion, JSX) ein Mutant in einer echten Datei; `ScriptKind` nach Dateiendung (TSX verschluckt `.ts` ab dem ersten Generic, Prüfer 1646 R1, 20.10.2026).
- [P41.5] Mutationsziele für Scanner erst durch den Ausnahmefilter des Wächters schicken — ein Mutant in einer ausgenommenen Datei überlebt zu Recht (Prüfer 1646 R2).
- [P41.6] Bash-Sperr-Hooks: Pflicht-Umgehungen Zeilenfortsetzung (`\` + LF/CRLF), `$IFS`, Tab, `;;`, `-c core.hooksPath=…`; eine Lücke im Befehlszerleger gilt für jeden Hook, der ihn nutzt — alle Nutzer mitprüfen, nicht nur den des PR (2594, 01.11.2026: Hauptordner-Sperre hatte dieselbe Lücke).

### pruefer: Kennung K4c

- [P42] **K4c Zählkategorie über Anzeigeorte (Lehre 88, 15.11.2026):** Ändert ein PR, was als „offen“ oder „erledigt“ zählt (neue Kategorie wie „zurückgestellt“), gehört die Zählung an die eine Quelle (Worker-Prüfstand); der Prüfer greppt jede Anzeige derselben Zahl (Erweiterungsknopf, Liste, Prüfstand, Laufstatus-Pille, Digest) und hält sie gegeneinander — lebt die Kategorie nur im Browser-Speicher, ist das Auflage (3858: Erweiterung „0 offen“, Laufstatus „Netflix 160“).

### pruefer: Kennung K4b

- [P43] **K4b Patch Notes:** „Patch Notes: keine“ gilt nur für Umbau, Test, Werkzeug, CI, Erweiterungs-Interna; bringt der PR Besuchern neue Titel, Termine, Uhrzeiten oder eine behobene Anzeige, ist der fehlende Eintrag Auflage — auch bei Stufe 0 (31.10.: 31 Merges „keine“, darunter neue ADN-Cartoons, Daniel 01.11.2026). Vorgeschlagene Texte vorab zählen: Text ≤ 8, Untertitel ≤ 10 Wörter (Hook; Auflage 2586 A3 war zu lang).

### pruefer: Kennung K5b

- [P44] **K5b Namensabgleich mit Plattform-Zuordnung:** Pflicht-Datenfall „gleicher Name, anderes Jahr“ (Remake, Neuauflage) — der Altfall darf weder Weg noch Synchro bekommen; ein Gegenfall mit verschiedenen Namen prüft das nicht (Prüfer 2300, 28.10.2026: Rayearth 1994 hätte den Weg der 2026er-Serie samt dub:true bekommen).

### pruefer: Kennung K5c

- [P45] **K5c Sollwert aus der Quelle:** Ein Datenfall im Wächter hat seinen Sollwert aus der Quellenzeile (`aussagen.json`, Beleg), nicht aus der Regel des PR — sonst schützt der Wächter die Annahme (Koori 213805, PR 2133 → 2301, 28.10.2026). Bei Bauphasen-Wächtern gilt dasselbe für Fixture-Felder: Werte aus dem Zustand der Phase, nicht aus dem fertigen `titles.json` (2294 → 2302: `episodes` ist in 09-4 noch leer, der Fix wirkte live nicht). Den Zustand zeigt `AK_PHASE_ZUSTAND=<phase> AK_PHASE_TITEL=<id> npx tsx pipeline/build.ts` (docs/wissen/betrieb.md, nach `node tools/cache-holen.mjs`; der Stand hängt am Cache).

### pruefer: Kennung K5k

- [P46] **K5k Modell → Beleg (07.11.2026, 3085 belegte Prime aus Artikeln über andere Plattformen):** Macht ein PR aus einer Modell-Ausgabe (Claude-Vorschlag, Extraktion) einen Beleg oder eine Datenaussage, legt der Prüfer mindestens 10 echte Ausgaben neben ihre Quelle (Artikeltext, Zitat) und prüft die Aussage dort selbst; ein Vorschlag ist keine Grundwahrheit, auch wenn der Test grün ist.
