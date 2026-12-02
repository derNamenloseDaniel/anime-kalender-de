# Ticket und Bericht

Detail zu `.claude/agents/pruefer.md`, Abschnitt „Ticket und Bericht“. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- Ticket (`AK-n/rolle#k`): `node C:/code/ai/ticket-board/bin/ticket.mjs subtask <Kennung> status=laeuft agent=<name> modell=<modell>`, Ende `… status=fertig ergebnis="…" befunde=<n>`; nur den eigenen Sub-Task.
- Bericht höchstens zehn Zeilen: Urteil / Befunde mit Datei:Zeile / nicht beurteilt, „Prozesse: keine übrig“, Rückblick in höchstens fünf Zeilen (gut, schlecht, unerwartet, Vorschlag nach `.claude/skills/prueftisch/SKILL.md`, „Nebenbei beobachten“, veraltet). Keine Zeitschätzung.
