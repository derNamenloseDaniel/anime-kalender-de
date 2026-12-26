## Starttag gemeldet, Sprache offen: Termin ab dem Tag der Meldung (26.12.2026, GROTESQQQUE)

Anlass: Anime2You meldete GROTESQQQUE (178972, Netflix, 24.12.2026) am 19.11., 10.12. und 20.12. Der Termin stand erst im Bau d43490a7f vom 25.12. da, einen Tag nach dem Start.

**Wo die Meldung verloren ging (drei Stellen):**

1. `releasesAus` (Phase 08) sucht nur unter Titeln des Bestands. 178972 lag nur in `ohne-synchro.json`. Die Meldung zählte im Protokoll als „ohne Titel“, ohne Namen; `nicht-zugeordnet.json` führt nur Meldungen mit deutschem Ton.
2. `leseSammelartikel` las „Sprache: unbekannt“ wie „nur Untertitel“ (`kein deutscher Ton`).
3. Claudes Lesung mit `sprache: unklar` gilt als „unbelastbar“ (`anime2you-uebernahme.ts`). Unverändert: Die Einzelmeldung aus dem Feed trägt den Termin.

**Jetzt:**

- `holeGemeldeteAusKatalog` (`pipeline/bau/gemeldet-aus-katalog.ts`) holt den Titel in Phase 02 in den Bestand, wenn eine Meldung einen Tag nennt und die Sprache offen lässt. Phase 08 baut daraus den Termin mit `sprache: 'offen'` (Marke „Synchro offen“). Das Jahr muss passen, ein Handurteil „keine Synchro“ schließt aus, 60 Tage nach dem Start ohne Beleg fällt der Titel zurück.
- `SammelEintrag.spracheOffen` und `nurUntertitel` trennen „unbekannt“ von „Japanisch (UT)“.
- **Ausdrücklich nur Untertitel schlägt eine stumme Meldung** (`lib/nur-untertitel-gemeldet.ts`): Hirayasumi (Netflix, 09.01.2027) stand am 09.11. mit „im Originalton mit Untertiteln“ da, die Terminmeldung vom 07.12. sagt zur Sprache nichts. Titel, Staffel und Anbieter müssen gleich sein. Nennt die Quelle die Sprache später ausdrücklich offen, gilt das Neuere.
- **Crunchyroll, ADN, Aniverse nur bei ausdrücklich offener Sprache** (`lib/termin-sprache-offen.ts`).
- Nach dem Start mit Vorrang: JustWatch fragt solche Titel 14 Tage lang zuerst (`lib/faellige-termine.ts`, bestand schon), neu stehen sie auch auf den Prüflisten der Erweiterung vorn (`offenGestartet`, `tools/pruef-bestand.mjs`).

**Warum die Grenze bei den Simulcast-Anbietern** (Claude-Lesung, 08.10. bis 26.12.2026, Titel nur im Katalog, mit Starttag):

| Anbieter | nur Untertitel | ohne Angabe |
|---|---|---|
| Crunchyroll | 16 | 3 (alle Simulcasts) |
| ADN | 6 | 0 |
| Aniverse | 4 | 0 |
| Netflix | 0 | 3 (2 laut anderer Meldung nur Untertitel) |
| Disney+ | 1 | 0 |

**Trefferzahl der Regel**, 90 Tage rückgerechnet (Stichtag täglich, 26.09. bis 26.12.2026): 8 Titel. Netflix 7 (178972, 169969, 2759, 3784, 3785, 3786, 100388), Disney+ 1 (202282), Crunchyroll, ADN, Aniverse, Prime Video 0. Alle acht stehen heute im Bestand, neu käme heute keiner.

**Tägliche Prüfung:** `pipeline/check-termin-bekannt-bestand.ts` (`lib/termin-bekannt.ts`) läuft in `check:bestand` nach jedem Bau: Starttag in den nächsten 30 Tagen gemeldet, aber nicht im Kalender. Quellen sind Einzelmeldungen, Sammelartikel und Claudes Lesung. Nur Warnung, sie geht in den Posteingang; „nur Untertitel“ und Überschriften ohne Titel stehen als Zahl daneben. Stand 26.12.: 9 im Kalender, 55 nur mit Untertiteln, 0 fehlen. Auf dem Stand vom 12.12. ohne den Termin meldet sie GROTESQQQUE.

**Offen:** `aussagen.json` führt „Sprache: unbekannt“ weiter als `deutsch: "nein"` (`lib/aussagen-anime2you.ts`), 20 Zeilen.

Prüfung: `pipeline/check-termin-ab-meldung.ts`, `pipeline/check-termin-bekannt.ts`; Mutanten: `tools/mutationen/termin-ab-meldung.json`.
