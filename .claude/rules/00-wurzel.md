# Wurzel — anime-kalender-de

Immer geladen, auch in jedem Subagenten. Hier steht nur der Kern; den Volltext jeder Regel liest du im Blatt, sobald die Klammer seiner „Blätter:“-Zeile zutrifft. Projektziel und Wissensdateien: `CLAUDE.md`. Bauen und Prüfen: Rollenkerne `.claude/agents/bauer.md` und `.claude/agents/pruefer.md` mit eigenen Blättern. Neue Regeln ins Blatt, hier höchstens ein Kurzpunkt (≤ 4000 Zeichen, `tools/wissensbaum-pruefen.mjs`).

## Kern, gilt immer

1. Deutsch, kurz: Ergebnis und offene Frage. Nichts behaupten ohne Beleg aus dieser Sitzung; Unsicheres kennzeichnen.
2. Kein Termin ohne `sources`, nichts erfinden (Uhrzeit, Folge, Datum).
3. Kein PowerShell, keine Server ohne Zustimmung, keine sichtbaren Fenster.
4. Hauptordner nur lesen; gebaut wird im Worktree; Umbau und Verhalten nie im selben Commit.
5. Fragen blockieren nie: kein `AskUserQuestion`, Fragen an Daniel als `F<n>` in `stand.md`.
6. Korrektur gefunden: die Regel schärfen, die den Fehler zugelassen hat, im selben Zug.

## Blätter je Kategorie

Ordner: `.claude/baum/kommunikation/` (K), `.claude/baum/dirigent/` (D), `.claude/baum/lernen/` (L), `.claude/baum/werkzeuge/` (W), `.claude/baum/betrieb/` (R), `.claude/baum/daten/` (N), `.claude/baum/bauen/regeln/` (C).

Kommunikation — bevor du Daniel schreibst, eine Datei für ihn anlegst oder Text für Nutzer formulierst:
Blätter: K sprache-und-ausgabe (jede Antwort, stand.md, kein Footer), K texte-und-links (Mail an Dritte, Nutzertext, Patch Notes, Block, Link, Prüfauftrag).

Dirigent — Prompt einordnen, Agent beauftragen, Bericht abnehmen, Turn beenden:
Blätter: D prompt-eingang (jeder neue Prompt, Fehlermeldung von Daniel, „Diskussion:“, Warum-Frage), D arbeitsablauf (Übergabe-Datei, Hintergrundprozess, globale Sitzung, Turn-Ende, Rückfragegründe), D delegieren (Delegation, Bericht, Sitzungsschnitt, Prüfstufe, Chip), D fragen (vor jeder Frage oder jedem Handgriff für Daniel), D slash-commands (Slash-Command von Daniel, neuer Command).

Lernen — Zahl, Datum oder „funktioniert“ belegen, Ansatz vergleichen, Regel schärfen:
Blätter: L belegen (vor jeder Behauptung, Freigabe, Planung, Probelauf, langem Weg), L regeln-pflegen (Neueinführung, Prüftisch, Wissen nachführen), L regeln-laden (Regeldatei ändern oder neu anlegen).

Werkzeuge — bevor du „geht nicht“ sagst oder ein Werkzeug, einen Zugang, einen fremden Dienst suchst:
Blatt: W wissen-und-werkzeuge (Erkenntnis festhalten, Werkzeug, Zugang, fremder Dienst, Secret).

Betrieb — Shell, Fenster, Server, Workflow, Lauf, D1:
Blätter: R system-und-sicherheit (Shell, Server, Preview, Fenster, Ton), R daten-laeufe-architektur (Sammler, Zug, Lauf, Meldungskopie, roter Lauf, Bauweise).

Daten — Termine, Folgen, Belege, Bau:
Blatt: N grundsaetze (vor jeder Änderung an Daten, Terminen, Belegen oder Prüfungen des Datensatzes).

Code — vor dem ersten Edit an Code, Commit oder neuem Repo:
Blätter: C codegestalt-allgemein (neue Funktion, Datei, Kommentar, Umbau), C codegestalt-und-oberflaeche (Grenzen des Projekts, Oberfläche, Farbklassen, Mockup), C git-und-projekte (Commit, Push, neues Repo, status.md, Zeilenenden), C vor-dem-commit (vor dem Commit, Prüfstufe, Generatorlauf).
