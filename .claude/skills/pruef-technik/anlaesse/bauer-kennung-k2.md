### bauer: Kennung K2

- [B70.1] **K2 Leser:** Vor Änderung an Feld, Format, Schlüsselform, Schreibweg (z.
- [B70.2] B.
- [B70.3] Adresse: `history.replaceState|pushState|location.hash`), Pfad/Dateiumzug oder neuer Datenquelle alle Leser und Schreiber greppen (pipeline/, shared/, web/src/, extension/, tools/, worker/, `.github/`, Tests, Docs), auch abgeleitete Wege zum selben Wert, und jeden mit Test (Format-Test auch für Entwarnungs-Werkzeuge mit echtem Rot-Fall) oder Begründung einordnen; „veraltet/ungenutzt/fehlt“ erst nach Suche über alle Fundorte; vor einem neuen Umgebungsschalter nach vorhandenem suchen (`AK_ROOT`).
- [B70.4] Neuer API-Aufruf in einem Workflow mit `permissions:`-Block: die nötige Berechtigung im selben Commit ergänzen, alles Ungenannte ist none (18.10.2026).
- [B70.5] Wer einen Handbeleg entfernt oder umhängt, fährt `node tools/erneut-melden.mjs --neu-erzeugen` und zeigt, dass der nächste Bau den Weg nicht über `data/prime-zugeordnet.json` wieder anlegt (19.10.2026, Prüfer 1612).
- [B70.6] Neue Datei unter `public/data/` mit Titelkennungen: Zweig in `pipeline/lib/ausgabe-kennung.ts` (sonst AniList-ID statt `ak`); ein Wächter auf eine abgeleitete Datei warnt im Tagesbau und bricht erst in `check:bestand` ab (20.10.2026, 1644).
- [B70.7] Wird ein Fehler zur Warnung, bekommt jeder verbleibende Fehler derselben Funktion einen eigenen Test (1644 R2: Größengrenze ungetestet).
- [B70.8] Eine Warnstufe braucht einen Leser: Bei Exit 0 zeigt `commit-data.sh` nur `tail -3` plus Zeilen mit `⚠ WARNUNG` (`bestand_warnungen`) — ein Hinweis aus `check:bestand` ist eine einzeilige `⚠ WARNUNG …`-Zeile, nie `::warning::` (unsichtbar, 1990), samt Kindprozess-Test auf Exit-Code und Zeile; Rot in `check:bestand` stoppt den ganzen Bestandsbau, also nur für kaputte Eingaben (1937, 24.10.2026).
- [B70.9] Ein neuer Helfer, den `check-logic-alle.mjs` oder `sperre-umgebung.mjs` importiert, gehört in `KOPIEN` von `tools/wache-verdrahtung.test.mjs` (1647: ein roter Lauf).
- [B70.10] Nach jedem Merge mit Konflikt je Konfliktdatei `git diff <Gegenseite> -- <datei>` vor dem Commit lesen (1613 R3 überschrieb so #1627).
- [B70.11] Eine Simulation heißt im Bericht immer mit „Welt“ und „Vergleichsbasis“ getrennt, sonst liest der Prüfer sie als Wirkung gegen main (1613: „41 Zusatz-Ja“ waren 0). `public/data/*` ist erzeugt: nie von Hand oder per sed nachziehen, Datenkorrektur nur über `data/…`, Beleg per Test der Bauphase (20.10.2026, Edgerunners: der sed löste eine Klassifizierer-Sperre aus).
- [B70.12] Auch Prüfungen, die den Text der geänderten Datei lesen (`grep -rn "<datei>" pipeline/ tools/`), sind Leser, und jeder Kennungsfilter wird mit negativer Kennung (Cartoon) geprüft (23.10.2026, 1844).
- [B70.13] Eine geänderte Aussage (Wochentag, Uhrzeit, Takt) in allen Wortformen greppen, z.
- [B70.14] B. `[Mm]ontag` statt `montags` (23.10.2026, 1866 fand „Montagmorgen“ erst der Prüfer).
- [B70.15] Ändert sich, wie ein Aufrufer etwas übergibt (Token, Kopf, Parameter), sind auch Attrappen der Gegenseite (`fetch`-Fakes in `tools/`)
- [B70.16] Leser: alten Übergabeweg (`token=`) über `tools/` greppen (24.10.2026, 1879: Rettungs-Attrappe las noch `?token=`, Kette rot).
- [B70.17] Wer eine lokale Hilfsfunktion löscht oder umbenennt, greppt den alten Namen in derselben Datei als Bezeichner (`(^|[^a-zA-Z])norm[^a-zA-Z]`), auch als Wert ohne Klammern (`.map(norm)`); `.mjs`-Sammler lädt keine Kette (28.10.2026, 2278: ReferenceError erst im Datenlauf).
- [B70.18] Eine Erlaubnisliste (Globals, Ausnahmen) nimmt nur die gemessenen Namen, nie ein ganzes Paket, und die Probe nimmt einen Namen, den das Paket erlaubt hätte (2280: `globals.browser` ließ 703 Namen wie `status` durch).

### bauer: Kennung K3

- [B71] **K3 Tore:** Eine Prüfung wirkt erst, wenn sie in der CI-Kette (Linux) läuft, mit dem Befehl der CI: `check-logic-liste.txt` (kein Lesen von `public/data`), Bestandsprüfungen nur in `check-bestand-liste.txt` (`bestand-sperre.cjs` erzwingt das); `check:logic` läuft parallel im flachen Checkout (kein `git fetch`). Wächter und CI-Schritte drucken eine Ergebniszeile, der Nachtrag zitiert sie aus dem CI-Log (bei Fail-closed-Arbeit auch den Erfolgsweg); Startprüfung `import.meta.url === pathToFileURL(process.argv[1]).href`; Pfadfilter in CI-Jobs: erst Untergrenze „kein Filter“ messen, Positivliste aus dem Importgraph; Cache-/Briefkasten-Fristen: alle Austrittsgründe listen. `check-logic-vollstaendig` deckt nur `check-*`-Dateien: ein `.mjs`-Wächter unter `tools/` braucht einen eigenen Test, dass er in der Liste steht (2620, 01.11.2026).
