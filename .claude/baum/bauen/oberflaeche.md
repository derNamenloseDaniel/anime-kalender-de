# Oberfläche

Detail zu `.claude/agents/bauer.md`, Phase 2. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- **Pflicht:** K9, K16, K16b, K19, K31 stehen in `.claude/skills/pruef-technik/bauer-oberflaeche.md`; vor dem ersten Edit an `web/src`, Panel, Kacheln, Bühne oder sichtbarer `extension/`-Oberfläche lesen.
- **Mockup ist Vorgabe (24.11.2026, F157):** Gebaut wird nach dem Bild des freigegebenen Mockup-Commits (`git show <commit>:web/buehne/mockups/<datei>` samt Bildern), nicht nach `notiz`; das Mockup ändert nur Daniel (Bau-PR darf `ersatz` nur auf `{}` leeren, Wächter `tools/mockup-freigabe-pflicht.mjs`).
- **Filter und Ausschlüsse (22.11.2026):** Weg-Eigenschaften (Plattform, Art, Jahr, Status, Disc) nur über `web/src/lib/wege-filter.ts`, neues Listenfeld mit Ebene in `filter-ebenen.ts`; Fixture mit mehreren Wegen im Test; Speicher je Ansicht (`vorlieben.ts`).
