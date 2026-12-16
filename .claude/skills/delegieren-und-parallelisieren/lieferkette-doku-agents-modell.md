# Lieferkette 1: Doku, Agents-Anzeige, Modell je Tier

*Teil des Skills `delegieren-und-parallelisieren` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: von fertigem PR bis live: Doku einsortieren, Modell und effort wählen.*

## Lieferkette: fertiger PR → live (Daniel, 09.10.2026; Anlass: Patch Notes, 68 Min von PR bis live)

**Doku-Abschnitte thematisch einsortieren (12.10.2026, drei Rebases an einem Abend):** Bauer-Aufträge sagen ausdrücklich, dass neue `##`-Abschnitte in `docs/wissen/*.md` neben das passende Thema gehören, nicht ans Dateiende. Parallele PRs kollidieren sonst immer am Ende von `betrieb.md` und `datensatz.md`.

**Agents-Anzeige (15.11.2026): Die Leiste der Mod `arbeitsliste` zählt die laufenden Subagenten selbst aus deren Transkriptordner; die `description` des Agenten erscheint im Pane „Arbeitsliste“ unter „Agenten“.**

**Modell je Tier (Daniel, 13.10.2026):** **`effort` immer ausdrücklich mitgeben** (14.10.2026: ohne Angabe erben Sonnet-Bauer das `high` der Sitzung, die Leiste zeigte „Sonnet 5.5 · high“ statt mittel) — `tier` und Agent-Aufruf passen zusammen — `medium` = Sonnet mittel (Standard), `light` = `model: "haiku"` (Web-Recherche, Kleines), `fable` = `model: "fable"` (Kreatives, Texte für Menschen), `careful` = `model: "opus"`, `effort: "high"`. Das Panel zeigt für Geplantes nur die Beschriftung des Tiers; gestartet wird, was im Aufruf steht (Memory `feedback-subagenten-sonnet-mittel`).

**Arbeitsweise jedes laufenden Agenten wird in jeder Wachphase angesehen, nicht nur seine Zeit gegen die Schätzung (Daniel, 18.10.2026 17:58: „auch wenn dieser agent zB 20h geschätzt hätte“).** Anlass: Ein Bauer machte nach der Freigabe noch über eine Stunde Zusatzproben, und 200 Mutationen liefen seriell. Bemerkt hat das Daniel, nicht ich. Schwächezeichen, unabhängig von der Schätzung:
- Er arbeitet weiter, obwohl der Kopf freigegeben ist.
- Ein Langläufer wiederholt sich seriell (Mutationsreihen, Bau-Vergleiche) oder hält check:vor-commit fest.
- Seit über 45 min gibt es keinen Commit und keinen neuen Lauf.
- Er braucht mehr als eine Prüfrunde für denselben Befund.
- Kindprozesse hängen ohne Register-Eintrag.
Bei einem dieser Zeichen eingreifen: Abschluss anordnen oder den Weg ändern. Die Ursache kommt als Lehre in `bauer.md`.

**Zeitschätzung (Daniel, 10.10.2026 16:30): sie kommt vom Agenten selbst, nie vom Dirigenten und nie als Standardwert.** Jeder Auftrag verlangt: (1) erst die Aufgabe analysieren und nötige Recherche machen (Dateien lesen, Größe messen, Läufe/CI abschätzen), (2) dann die bestmögliche Schätzung der Gesamtdauer ab Start in Minuten festhalten, (3) dann arbeiten, (4) im Bericht am Ende ein Abschnitt „Schätzung vs. Ist“: geschätzt X min, tatsächlich Y min, warum schneller/langsamer als erwartet (konkrete Ursachen: Last, Wartezeit auf CI/Läufe, Umfang größer/kleiner, Nachbesserungsrunden), empfohlene Learnings für künftige Schätzungen. **Ausnahme (Daniel, 10.10.2026 16:33): PR-Prüfer-Agenten (Rolle Prüfer, description beginnt mit „Prüfer“) geben keine Schätzung ab und sind von Schätzungs-Reviews ausgeschlossen** (kein Abschnitt „Schätzung vs. Ist“, keine Zeile in `schaetzungen.md`). Der Dirigent trägt diese Zeilen in `daniel-zum-abarbeiten/berichte/schaetzungen.md` ein (Tabelle: Datum, Aufgabe, Rolle, Schätzung, Ist, Abweichung, Grund, Learning) und wertet sie in `lehren.md` aus. Seit 15.11.2026 gibt es keine Savvy-Meldung (`estimateMin`) mehr; die Schätzung steht im Bericht.
