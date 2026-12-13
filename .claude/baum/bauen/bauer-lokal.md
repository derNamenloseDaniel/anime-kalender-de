# Bauer Phase 3 Lokal prüfen: Checkliste

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- Lokal immer: Tests der berührten Dateien (`npx tsx <test>`) und `npx tsc --noEmit -p .`. Vollläufe sind gesperrt; Fehlersuche nur `node tools/schwer.mjs npm run <ziel>`; rote CI-Stellen über die Job-API.
- Lokal bleibt: `check:handbelege` bei geänderten Belegen; vor dem Verschieben von Code Quelltext-Wächter in `pipeline/check-logic.ts` suchen; „heute“ nur aus `shared/time.ts`; Bash-String mit `data/cache/…` → `npm run check:wachen`. Entwurf erst `gh pr ready`, dann pushen.
- Liest ein Bauschritt eine Datei neu: alle Kulissen-Tests des Schritts, Eintrag in `tools/sammler-lesezugriffe.jsonl`. Neuer Abruf oder Import: jeden Test fahren, der die Funktion oder ihr CLI aufruft; Zyklus zum CLI prüfen.
- **K2f (aus `.claude/agents/pruefer.md`):** je geändertem Skript oder Modul `grep -l "<dateiname>" tools/*.test.* pipeline/check-*.ts` und jeden Treffer fahren, auch Tests mit Kopie-Welt.
- **Vor dem ersten Push je nach Berührung** (Exit-Code lesen): die Tabelle in den Blättern beruehrt-1 bis beruehrt-3 Zeile für Zeile gegen den eigenen Diff abhaken (eine Fassung, nur dort); immer `diff-mutanten --liste`, nach dem Basis-Merge `umfang-pruefen`, `skript-aufrufer-wache`, `merge-verlust-probe`.
- Vor dem Abgeben jede Prüfung aus `check:logic` fahren, die eine berührte Datei importiert, auch mittelbar (bei `detail/`: jede, die `DetailPanel` rendert).
- `tools/check-logic-liste.txt` nach main-Merge auf Dubletten prüfen (Blatt T beruehrt-3), Reihenfolge egal.
- Dateien eines `nachts`-Tests aus `tools/pruefung-ort.json` berührt: eigener schneller Test mit Ort „pr“.
