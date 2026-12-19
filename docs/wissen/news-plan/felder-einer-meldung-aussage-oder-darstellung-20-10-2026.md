## Felder einer Meldung: Aussage oder Darstellung (20.10.2026)

Befund über 126 Stände von `news.json` (04.–20.10.): `hinweis` 45, `anbieter` 19, `kanal` 7, `geschaetzt` 7, `teil` 37, `discSeitText` 40, `jahre` 43 Wechsel; der größte Teil entstand in drei Codeänderungen, die alte Meldungen mitnahmen (74a74ff1e: 30 `hinweis`, 25 `teil`; 686494891: 22 `discSeitText`; 7b982dbdf: 17 `anbieter`).

| Feld | Entscheidung | Grund |
|---|---|---|
| `anbieter`, `kanal` | Aussage, eingefroren | Wo es läuft, ist der Satz der Meldung („im TV bei …“, „über Aniverse“). |
| `geschaetzt` | Aussage, eingefroren | Wie sicher der Termin am Tag war; ohne das hinge später ein Quellenlink an einer Schätzung oder fehlte an einem belegten Termin. |
| `hinweis` | Aussage, eingefroren (nicht bei `nachgetragen`) | Die Einordnung des Tages („Zuerst nur OmU, Synchro nicht angekündigt“); Späteres ist eine neue Meldung. `nachgetragen` ist Handtext aus `data/curated` und darf berichtigt werden. |
| `omu` | Aussage, eingefroren (25.10.2026) | „Zuerst nur OmU, Synchro angekündigt/nicht angekündigt“ gilt für den Tag der Quelle; Bestand: in 81 Ständen 11.–25.10. 0 Wechsel, 51 Meldungen mit `omu` einmalig in `felder` nachgetragen. |
| `jahre`, `discSeitText` | Aussage, eingefroren | Ein Paar aus `neuJahre()`; der Satz „Nach 14 Jahren endlich …, die Disc gab es seit 4 Monaten“ gehört zusammen. |
| `weiterer` | Aussage, eingefroren | wie bisher (`news-einfrieren.ts`). |
| `teil` | Darstellung, lebendig | Name des Teils aus den heutigen Titelnamen; die Aussage trägt `teilId` (Teil der Kennung). Bei Umbenennungen wechselte er hin und her („Staffel 2“ → „II“ → „Staffel 2“). |

- **Mechanik:** `pipeline/lib/news-felder-fest.ts`, Gedächtnis `data/news-historie.json` Feld `felder` (Schlüssel wie `zuerst`, Wert = die sieben Felder des ersten ausgelieferten Stands, `{}` = hatte keine). Läuft als letzter Schritt vor dem Gruppieren, damit Verschmelzen und Terminverlauf nichts zurückschreiben. Eine Meldung, die schon in `news.json` steht und noch keinen Eintrag hat, hält den dort ausgelieferten Stand fest (ohne Säen aus der git-Historie, das würde nachgerüstete Felder wieder entfernen). Abgelöste und zurückgezogene Meldungen tragen den Eintrag unter `art:release:datum`.
- **Nachrüsten:** Ein neues Feld erscheint nicht mehr nachträglich an alten Meldungen. Soll es das, ist das eine bewusste Datenänderung (Eintrag in `felder` und `news.json` in einem Commit ändern).
- **Wächter:** `check-news-felder-fest.ts` und `check-news-felder-bestand-ablauf.ts` (check:logic), `check-news-felder-bestand.ts` (check:bestand: `news.json` gegen den Vorstand `HEAD`, `--vorstand HEAD^1` für den letzten Commit). Auf den 126 Ständen vom 04.–20.10. wäre er in 38 Bauten rot gewesen.
