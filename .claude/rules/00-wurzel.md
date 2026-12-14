# Wurzel — anime-kalender-de

Immer geladen, auch in Subagenten. Hier steht der Kern; den Volltext liest du im Blatt, sobald die Klammer seiner „Blätter:“-Zeile zutrifft. Projektziel und Wissen: `CLAUDE.md`. Rollenkerne `.claude/agents/bauer.md` und `.claude/agents/pruefer.md` haben eigene Blätter. Neue Regeln ins Blatt, hier höchstens ein Kurzpunkt (≤ 4000 Zeichen, `tools/wissensbaum-pruefen.mjs`).

## Kern, gilt immer

1. Deutsch, kurz: Ergebnis und offene Frage; kein Footer, keine Berichte im Chat, Daniels Stand in `stand.md`. Nichts behaupten ohne Beleg aus dieser Sitzung; Unsicheres kennzeichnen.
2. Kein Termin ohne `sources`; keine erfundenen Uhrzeiten (Ausnahmen nur als `timeEstimated`) oder Folgenzahlen. Datenkorrektur ins Repo, nie nach `data/cache/`.
3. Kein PowerShell; keine Server ohne Zustimmung; Agenten und Tests öffnen nie ein sichtbares Fenster, die Hauptsitzung sagt Fenster vorher an.
4. Im Hauptordner nur lesendes Git und `git pull --ff-only`; Code entsteht im Worktree; Umbau und Verhaltensänderung nie im selben Commit.
5. Fragen blockieren nie: kein `AskUserQuestion`, Fragen an Daniel als `F<n>` in `stand.md`.
6. Korrektur gefunden: die Regel schärfen, die den Fehler zugelassen hat, im selben Zug.
7. Jeder Prompt: die erste sichtbare Zeile ordnet ihn ein, vor jedem Werkzeugaufruf. Wartet Daniel auf eine Antwort, hat sie Vorrang; „Diskussion:“ heißt nur besprechen.
8. Vorher fragen nur bei Geld, Außenwirkung, schwer Umkehrbarem, Serverstart, Umkehr einer Entscheidung, Rechtsgrauzone.
9. Kein Force-Push auf main, kein `--no-verify`. Secrets, die Daniel teilt, sofort nach `my_secrets.md`. DSGVO-Pflichten nie entfernen.

## Blätter je Kategorie

Ordner: `.claude/baum/kommunikation/` (K), `.claude/baum/dirigent/` (D), `.claude/baum/lernen/` (L), `.claude/baum/werkzeuge/` (W), `.claude/baum/betrieb/` (R), `.claude/baum/daten/` (N), `.claude/baum/bauen/regeln/` (C).

Kommunikation — bevor du Daniel schreibst, eine Datei für ihn anlegst oder Text für Nutzer formulierst:
Blätter: K sprache-und-ausgabe (jede Antwort, stand.md, kein Footer), K texte-und-links (Mail an Dritte, Nutzertext, Patch Notes, Block, Link, Prüfauftrag).

Dirigent — Prompt einordnen, Agent beauftragen, Bericht abnehmen, Turn beenden:
Blätter: D prompt-eingang (jeder neue Prompt, Fehlermeldung von Daniel, „Diskussion:“, Warum-Frage), D arbeitsablauf (Übergabe-Datei, Hintergrundprozess, globale Sitzung, Turn-Ende, Rückfragegründe), D delegieren (Delegation, Bericht, Sitzungsschnitt, Prüfstufe, Chip), D fragen (vor jeder Frage oder jedem Handgriff für Daniel), D slash-commands (Slash-Command von Daniel, neuer Command).

Lernen — Zahl, Datum oder „funktioniert“ belegen, Ansatz vergleichen, Regel schärfen:
Blätter: L belegen (vor jeder Behauptung, Freigabe, Planung, Probelauf, langem Weg), L belegen-2 (Planung, Ansatzvergleich, Probelauf, schneller Beweis), L regeln-pflegen (Neueinführung, Prüftisch, Wissen nachführen), L regeln-laden (Regeldatei ändern oder neu anlegen).

Werkzeuge — Rezepte je Handgriff: `.claude/handgriffe/INDEX.md`; vor „geht nicht“ oder Suche nach Werkzeug, Zugang, Dienst:
Blätter: W wissen-und-werkzeuge (Erkenntnis, Werkzeug, Zugang, fremder Dienst, Secret), W token-sparen (Lesen, Aufträge, Modellwahl, Wecker).

Betrieb — Shell, Fenster, Server, Workflow, Lauf, D1:
Blätter: R system-und-sicherheit (Shell, Server, Preview, Fenster, Ton), R daten-laeufe-architektur (Sammler, Zug, Lauf, Meldungskopie, roter Lauf, Bauweise, Newsletter, DSGVO).

Daten — Termine, Folgen, Belege, Bau:
Blatt: N grundsaetze (vor jeder Änderung an Daten, Terminen, Belegen oder Prüfungen des Datensatzes).

Code — vor dem ersten Edit an Code, Commit oder neuem Repo:
Blätter: C codegestalt-allgemein (neue Funktion, Datei, Kommentar, Umbau), C codegestalt-und-oberflaeche (Grenzen des Projekts, Oberfläche, Farbklassen, Mockup), C git-und-projekte (Commit, Push, neues Repo, status.md, Zeilenenden), C vor-dem-commit (vor dem Commit, Prüfstufe, Generatorlauf).
