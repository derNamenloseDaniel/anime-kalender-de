## Magilumière Staffel 2 und das „Im Angebot seit" je Staffel (05.10.2026)

**Frage (Daniel):** Warum landete Magilumière Staffel 2 nie im Kalender? **Befund:** Der Titel stand im Bestand (Prime Video, Synchro belegt, aniSearch-Erstausgabe 04.07.2026), hatte aber **keinen einzigen Termin**:
Prime nennt keine Folgentage, und der Weg über Movie of the Night (`13-3-listen.ts`) führt ein Datum je *Serie* — die zweite Staffel erbte das der ersten (2024) und fiel unter die Grenze 01.01.2026.
Eine Quelle für Folgentage gibt es nicht (aniSearch-Folgen nennen nur Nummern; Prime nur über die Erweiterung). **Lücke im Code:** Das Datum gilt je Titel (aniSearch `deErstausgabe`), wurde aber nur als Stammdatum geführt.
**Schluss:** `pipeline/bau/13-7-erstausgabe-angebot.ts` legt für Titel **ohne Termin** mit Erstausgabe ab 2026 bei einem eindeutigen Streaming-Verlag (Amazon → Prime Video, Netflix, Disney) und belegter Synchro dort einen
„Im Angebot seit"-Eintrag an (`dateMeaning: available-from`, Quelle: aniSearch-Titelseite) — kein Erscheinungstag je Folge. An den Live-Daten messen sich 6 Titel (u. a. Magilumière S2 04.07.2026, Mission: Yozakura Family 10.05.2026, Medalist S2 24.01.2026).
