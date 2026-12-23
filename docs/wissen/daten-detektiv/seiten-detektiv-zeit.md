## Seiten-Detektiv: die Seite über die Zeit, DD-48 und DD-49 (23.12.2026)

Auftrag: Issue 7882. Der erste Rundgang prüfte jeden Titel zu einem Zeitpunkt; hier ist die Uhr der Parameter. Regeln: `tools/daten-detektiv/regeln-seite-zeit.ts`, Test `tools/daten-detektiv-regeln-zeit.test.ts`, Mutanten `tools/mutationen/detektiv-zeit.json`.

- **DD-48** „Verpasst?“ gegen Panel kurz nach jedem Erscheinen von heute und morgen (Uhrzeit + 1 Minute, ohne Uhrzeit 00:01), nur über die Titel dieses Zeitpunkts. Fund am 23.12.: 4 / 4. Drei fällige Crunchyroll-Folgen (PR 7884), The Ramparts of Ice ohne Uhrzeit.
- **DD-49** Kasten, Pille und Datenbank am Mittag nach dem nächsten Termin (höchstens 14 Tage voraus). Fund: Oshi no Ko ab 27.12., Joyn-Wiederholung machte die fertige Serie wieder „laufend“ (PR 7887).
- **Offener Tab:** Monat und News behielten nach Mitternacht „heute“ auf dem Vortag (PR 7888). Kein Detektiv-Fall, denn es ist keine Rechnung über den Bestand; die Prüfung dazu liegt in PR 7888.
- **Laufzeit** des Seiten-Detektivs: vorher 5,5 s, nachher 6,0 s.

**Offen (fachlich):** Ein Wochentermin ohne Uhrzeit zählt in „Verpasst?“ und „gesehen bis“ ab 00:00 (`istErschienen`), in Kasten und Pille erst ab 23:59 (`terminZustand`). Beides steht als Regel im Code. DD-48 meldet solche Fälle, bis eine der beiden gilt.

**Lehren:**
- Zeitpunkte weit voraus (ab etwa 14 Tagen) täuschen: Der Datensatz ist eingefroren, ein neuer Bau hätte nachgetragen (Psyren im Januar, abgelaufene Entscheidungen im April).
- `Fortschritt` und andere Komponenten lesen die Uhr selbst: Eine Regel mit gestellter Zeit rechnet mit den Funktionen darunter, nicht mit dem gerenderten Bauteil. DD-47 zu anderen Zeitpunkten ist deshalb nicht belastbar.
- Im Browser gegengelesen mit gestellter Uhr (`page.clock`), Seite aus `dist/` über `page.route`, ohne Server. In der gebauten Seite heißen Titel nach den eigenen Kennungen, nicht nach AniList (Favoriten, `/t/<id>/`).
- **DD-50** „Verpasst?“ gegen das Panel heute um 00:01, 12:00, 18:00 und 23:59, über den ganzen Bestand. Seit Issue 7904 zählt ein Termin ohne Uhrzeit überall erst ab 23:59.
