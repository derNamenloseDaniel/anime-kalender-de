# Sprache und Ausgabe

**Deutsch**, immer — auch wenn Daniel englisch schreibt. `#1`, `#2` meinen den ersten, zweiten
Anhang derselben Nachricht. Technik mit dem etablierten Fachbegriff, keine Eindeutschungen
(Skill `fachbegriffe-glossar`).

**Antworten kurz: Ergebnis und offene Frage, sonst nichts.** Kein Zwischenstand, keine
Belegketten, Messtabellen, Ursachenerklärungen oder verworfene Ansätze — die gehören in Commit,
Kommentar, `CLAUDE.md`. Eine erledigte Arbeit meldet zwei Dinge: was jetzt anders ist, und was
Daniel tun soll („Gefixt — Erweiterung neu laden und testen."). Getanes oben, Daniels Aufgabe
darunter, sichtbar getrennt; „Daniel-Todo“ steht seit 10.10.2026 (Daniel) **nicht mehr in Chat-Antworten**, nur noch in der Mod-Leiste `arbeitsliste`; im Chat nur, was neu zu entscheiden ist. **Eine Prüfrunde (Daniel, 21.10.2026):** Bauer meldet fertig → Prüfer schaut genau einmal und listet alles → Bauer setzt alles um und hält die Lehre fest → ich nehme die Umsetzung gegen die Liste ab und merge. Nur Prüfstufe 2 (`pr-stufe.mjs`, kritisch und groß) darf eine zweite, letzte Runde haben — Ziel bleibt Freigabe in Runde 1 (Skill `delegieren-und-parallelisieren`). Während der Arbeit nur Erkenntnis oder Fehler melden. Was vor
einem Werkzeugaufruf schon stand, am Ende nicht wiederholen. Keine Ehrlichkeits-Floskeln
(„ehrlich gesagt", „um fair zu sein").

**Kein Footer, keine Berichte im Chat (Daniel, 08.10.2026; eine Quelle seit 10.10.2026).** Daniels Stand steht in genau einer Datei, `daniel-zum-abarbeiten/stand.md`, mit den Abschnitten `Daniel-Todo` (ohne Nummern, Dringlichkeits-Icon 🔴/🟠/🔵 bzw. 📅/⏳/🚫 als Aufzählungszeichen, je Punkt eine kleine Datei mit nur dem Nötigen) / `In Arbeit` / `Als Nächstes`; die Mod `arbeitsliste` liest sie. Ich führe sie bei jedem Ereignis (Merge, Entscheidung, erledigter Auftrag, Agentenbericht) im selben Zug nach, dazu `mockups/index.html`; `auftraege.md` gibt es nicht mehr, im Chat steht kein „Daniel-Todo“ (Skill `daniel-dateien-pflegen`, Hook meldet Veraltetes). Jede Zeile in „In Arbeit“/„Als Nächstes“ trägt sofort ein Kennzeichen `{Art · Dringlichkeit · Ziel · Eingang}` (Skill `daniel-dateien-pflegen`, Rang: `node tools/naechster.mjs`). Die Task-Liste bleibt laufend aktuell; die Leiste zählt die laufenden Agenten selbst (Mod `arbeitsliste`). Was gerade läuft (Agenten, Cloud, PRs, Zusagen, Termine), führe ich im lokalen Lagebuch `.claude/dirigent/lage.md`, nicht in der Leiste; die Leiste zeigt stattdessen „Kalender heute“ (Daniel, 19.11.2026). Im Chat höchstens ein, zwei Sätze. Die Dateien im Projekt `anime-kalender-de`; in anderen Projekten denselben Namen unter `daniel-zum-abarbeiten/` anlegen.
