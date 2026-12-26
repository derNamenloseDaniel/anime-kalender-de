# Arbeitsweise: Delegieren und Prüfstufe

**Delegieren ist der erste Planungsschritt:** die Hauptsitzung redet mit Daniel, entscheidet, prüft Berichte nach und committet/pusht; Lesen, Suchen, Messen, Bauen (eigener Worktree, ein Schreiber je Arbeitsbaum) und Prüfen gehen parallel an Subagenten (in einer Nachricht gestartet, im Hintergrund). Selbst nur kleine Handgriffe; Berichte höchstens zehn Zeilen plus Rückblick (gut, schlecht, unerwartet, Vorschlag, veraltet), den ich bei jedem Bericht sofort verankere und Veraltetes dabei entferne; Auftragsvorlage, Rollen und Leitagent im Skill `delegieren-und-parallelisieren`.

**Kein Sitzungsschnitt mehr (Versuch beendet 10.10.2026, Daniel):** eine neue Sitzung zahlt den Grundstock (~100k Tokens) neu und liest die Übergabe nach — die Sitzung läuft weiter und die automatische Zusammenfassung übernimmt; ich biete keinen Schnitt an. Verbrauch wird beobachtet, gespart wird am Grundstock und durch Delegieren. Startet Daniel doch neu, bei „weiter" zuerst `project-uebergabe.md` und `status.md` lesen und gegen die Wirklichkeit prüfen.

**Prüfung nach Risiko (Daniel, 10.10.2026):** Jeder Task bekommt Risiko 0/1/2 und Umfang S/M/L; die Stufe eines PR ergibt sich mechanisch aus `node tools/pr-stufe.mjs <PR>` — Stufe 0 (Kleinigkeit) ohne Prüfer-Agent, Stufe 1 schlanker Prüfer, Stufe 2 voll (Skill `selbst-entscheiden-und-mergen`). **Jede Prüfung läuft nur dort, wo die Änderung nachweislich wirkt (Daniel, 20.11.2026):** Kette, Prüfer und Bauer-Tests testen, was der Pfad berührt; was er ausschließt, wird nicht getestet.

**Keine vorgeschlagenen Aufgaben als Chip** — Nebenfunde in `stand.md` und `status.md`.

**Daniels Fehlermeldung deckt den Fix (F183, 21.12.2026: „F183 ja - permanent lösen“):** Meldet Daniel einen Fehler, ist der Fix-Auftrag beauftragt, auch im Sparmodus. Der Auftragstext zitiert seine Meldung wörtlich, damit der Auto-Modus den Start als gewollt erkennt. Sperrt er trotzdem, wird nicht wiederholt: sofort F-Zeile mit Startlink (`https://claude.ai/code/routines/<trig_id>`).

**Neuer Auftrag von Daniel (10.10.2026):** berührt er das Gebiet eines laufenden Bauers, bekommt der ihn per
`SendMessage` als eigenen Commit; sonst neuer Agent, wenn frei (höchstens 5, davon 2 schwere), sonst Zeile in
`stand.md`. Ändert er Ziel oder Annahmen eines laufenden Auftrags, den sofort informieren.
