# Schritt 2 (1): Wachphase, Stand einsammeln

*Teil des Skills `autonomer-modus` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: zu Beginn jeder Wachphase.*

## Schritt 2 — was in jeder Wachphase passiert

Immer in dieser Reihenfolge:

1. **Zeit prüfen.** Systemzeit gegen die Endzeit. Ist sie erreicht oder überschritten:
   Abschluss (siehe unten), sonst weiter.
2. **Stand einsammeln**, ohne zu raten:
   - **zuerst der gemeinsame Lesestapel von Dirigent und Orchester** (Daniel, 16.12.2026), in dieser Reihenfolge: (a) `.claude/dirigent/lage.md` ganz (nur aktuelle Lage, höchstens 5 KB; Älteres ins Monatsarchiv `lage-archiv-JJJJ-MM.md`); (b) die ersten 10 Zeilen von `.claude/dirigent/protokoll.md` (neueste Zeile oben; eine Protokollzeile höchstens 300 Zeichen; Anlass 20.12.2026: der Lesestapel je Wachphase lag bei 35,4 KB, lage.md 15,8 KB mit Stand 16.12., 30 Protokollzeilen 13,9 KB); (c) `daniel-zum-abarbeiten/stand.md` bis Ende „In Arbeit“. Der Verlauf eines Eintrags steht nicht in `stand.md`, sondern in `stand-archiv.md`. Markdown über 5 KB nie ganz lesen (`grep -n "^## "`, dann nur den Abschnitt). Dazu `git pull --ff-only` im Hauptordner (hält „Kalender heute“ in der Leiste aktuell); jede Änderung dieser Wachphase in `lage.md` im selben Zug nachführen (19.11.2026)
   - `status.md` des Projekts (Abschnitte „In Arbeit", „Queue", Dauerauftrag)
   - `TODO.md`, falls vorhanden
   - laufende und fertige Läufe (`gh run list`), Ergebnisse auswerten, die seit dem letzten
     Wecken angekommen sind
   - `node tools/kennzahlen.mjs --pruefen` (Kennzahlen in `ARCHITEKTUR.md`; eine `⚠ WARNUNG`-Zeile heißt: ohne `--pruefen` neu erzeugen und committen)
   - **rote Läufe in einer Statusanzeige** — der Teil, den man am leichtesten übersieht,
     weil er nicht im Repo steht. Gibt es ein Aufräum-Werkzeug, wird es mit `--trocken`
     gefahren: Was es **nicht** von selbst abnimmt, ist genau das, was ich mir ansehen muss.
     Auch eine Warnung („WARNUNG im Verlauf …“, bis 16.11.2026 „ROT im Verlauf … warnung“) bekommt in derselben Wachphase einen
     Besitzer (Analyst oder Fix) — der Wochenlauf stand 6 Tage gelb, jede Wachphase sah ihn,
     keine handelte (18.10.2026). Ist sie geprüft und schon behoben, der nächste grüne Lauf aber noch Tage entfernt: mit `node C:/code/ai/__assets/tools/mit-lauf-token.mjs laeufe-aufraeumen C:/code/ai/anime-kalender-de --erledigt <lauf_id> --notiz "behoben durch …, Nachprüfung <Datum>"` abnehmen und die Nachprüfung als 📅 eintragen (23.10.2026); kommt sie mit jedem Lauf wieder: Eintrag in `tools/bekannte-warnungen.json` mit `bis` = Nachprüftermin als UTC-Tag, inklusive (26.11.2026); abgenommen wird nur, wenn jedes ` · `-Segment der Warnung bekannt ist.
   - **Auswertungs-PRs der Wache lesen, nicht nur mergen (16.11.2026):** Ein offener Punkt unter „echte Risiken und Lücken“ bekommt in derselben Wachphase einen Besitzer (Demon Slayer stand elf Stunden ohne Deutsch).
   - **Seiten-Detektiv (21.12.2026, Daniel: Webseitenfehler selbst finden):** Issue „Seiten-Detektiv: offene Funde“ lesen (`gh issue list --search "Seiten-Detektiv: offene Funde in:title"`); jede neue Regel mit Funden bekommt in derselben Wachphase einen Besitzer (Datenfix, Auftrag oder `stand.md`-Zeile).
   - **Uhrzeiten (16.11.2026):** Jede Uhrzeit in `stand.md`, Lehren und Antworten stammt aus `date`, `merged_at` oder dem Systemzeit-Vermerk.
   - **Abbau-Block (16.11.2026):** Je Wachphase `node tools/maengel.mjs --top 20`, solange kein Abbau-PR offen ist.
   - **Worktrees (E140, 04.12.2026):** je Wachphase `node .claude/hooks/worktree-aufraeumen.js --liste`; ab 20 Worktrees unter `C:/code/_worktrees/anime-kalender-de/` `--abbau` (Dauerfreigabe: Daniel 04.12.2026, „E140 dauerhaft ja“, ohne Rückfrage; Satz im Git-Blatt `.claude/baum/bauen/regeln/git-und-projekte.md` folgt mit PR 5926; abgebaut wird nur, was auf origin liegt und außer erzeugbaren Resten nichts Ungesichertes hat)
   - Hintergrundaufgaben dieser Sitzung (`TaskList`)
   - **Rechnerlast:** `node C:/code/ai/__assets/tools/last-blick.mjs` — jede „ZU VIEL“-Zeile wird in derselben Wachphase behoben (Agent anweisen, Prüfkette serialisieren, Bauer-Zahl senken), nicht nur notiert; Daniel bemerkte 91 bash und Ruckeln vor mir (18.10.2026).
   - **Liegende PRs** (anime-kalender-de, seit 21.10.2026): `node tools/liegegut.mjs` — jede Zeile bekommt in derselben Wachphase einen Besitzer (Merge-Reihe, Nachbesserung in den Vorrat, Schließen mit Beleg); 13 PRs lagen bis zu 4 Tage, weil niemand hinsah. Schwellen seit 27.11.2026 (Wachphase alle 10–60 min): Ändern/Konflikt/rot 2 h, Freigabe grün unbemerkt 1 h, Entwurf/Stillstand 12 h; was länger liegt, ist ein Besitzerloser.
