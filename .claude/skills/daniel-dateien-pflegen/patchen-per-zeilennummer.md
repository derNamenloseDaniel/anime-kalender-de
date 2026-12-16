# Patchen per Zeilennummer (27.10.2026)

*Teil des Skills `daniel-dateien-pflegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bevor ich stand.md per Skript ändere.*

## Patchen per Zeilennummer (27.10.2026)

Zeilennummern von `stand.md` nie aus einem früheren Aufruf übernehmen — Hooks und Mod schreiben dazwischen (Disney-Zeile ersetzte die TV-Zeile darunter). Im selben Befehl per eindeutigem Muster suchen (`n=$(grep -n "<Kennwort>" …)`) und nur dann ersetzen, wenn genau ein Treffer kommt. Löschen genauso: `sed -i "/<Muster>/d"`, nie `sed -i "<N>d"` — 28.10.2026 traf `138d` trotz dieser Regel die Nebenfund-Zeile statt der erledigten. **Auch nie `sed -i "${n}d"`** — trifft das Muster nicht, ist `n` leer und `sed -i "d"` löscht die ganze Datei (15.11.2026, stand.md aus `~/.claude/file-history` wiederhergestellt). Löschen nur per Node-Skript mit `finde()`, das bei fehlendem Muster wirft, oder mit `sed -i "/<Muster>/d"`.

Ersetzungsmuster nie mit offenem Ende (`[^)]*`, `.*`): `stand.md` ist nicht in git, abgeschnittener Text ist verloren (27.10.2026: Details-Link der 2191-Zeile). Den zu ersetzenden Text wörtlich angeben, vorher mit `grep -o` zeigen.
- **Uhrzeiten in Stand-Skripten (Lehre 124, 17.11.2026):** Stand-Skripte lesen die Uhr beim Lauf selbst (`new Date()`); Ereigniszeiten kommen aus der Werkzeugausgabe des Ereignisses (`merged_at`, `date` direkt danach), nie als getippte Zahl, auch nicht als „geschätzte“ (Lehre 143, 18.11.: „07:08“ statt 07:03); `TZ=Europe/Berlin` wirkt in Git Bash nicht, dafür `toLocaleTimeString('de-DE', { timeZone: 'Europe/Berlin' })` im Skript. Gilt auch für Patch-Skripte (Lehre 156, 19.11.2026): Uhrzeiten nur als argv aus `date`, nie als Literal.

- **Löschung im Vorrat (Lehre 02.12.2026, PR 5690):** Wer einen Vorrats-Entwurf als „deckt dasselbe ab“ löscht, zitiert beide Einträge im Diff und belegt die `wartetAuf`-Probe live; sonst bleibt der Entwurf.
