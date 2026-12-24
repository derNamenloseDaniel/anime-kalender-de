## Seiten-Detektiv: „Neu bei …“ trotz Rückkehr, DD-55 (23.12.2026)

Anlass: Daniel, DRAMAtical Murder (aniverse ab 21.12.2026) stand als „Neu bei Prime Video“. Laut Anime2You lief die deutsche Fassung dort schon ab 09.02.2023 ([640593](https://www.anime2you.de/news/640593/)), vor der Blu-ray (19.05.2023), wurde später entfernt und kam zurück ([1088372](https://www.anime2you.de/news/1088372/), „Hinweis: Rückkehr ins Programm“). Also keine Stream-Premiere.

- Beleg ist nur der Satz der Meldung: „Rückkehr ins Programm“ oder „… entfernt und … wieder verfügbar“. 66 gespeicherte Sammelartikel gelesen, keine dritte Form. Die Überschrift „Ab sofort (wieder)“ zählt nicht, sie gilt nicht für jeden Titel darunter.
- Weg: `leseSammelartikel` → `Vorschlag` → `Release.rueckkehr` → erster Termin (`expandEvents`). Kachel, Kalender-Abo und Newsletter teilen `angebotsWort` bzw. `kal.wieder`.
- Nie aus früheren Terminen schließen: 17 Paare „schon einmal beim selben Anbieter“ waren überwiegend weitere Staffeln oder Teile (Naruto Shippuden, Yu-Gi-Oh!, Berserk).
- Regel DD-55 liest das Zitat im Aussagen-Speicher, nicht das Feld des Bauwegs. Test `pipeline/check-wieder-bei.ts`, Mutanten `tools/mutationen/wieder-bei.json`.
- **Erstmals im Stream, vorher nur Disc:** dafür gibt es „Premiere*“ mit Handbeleg (`Release.premiere`, `shared/premiere.ts`); der Hinweis nennt seit heute auch den Tag der Disc.
- **Grenze:** Ein Titel, den nur eine Einzelmeldung ohne diese Zeile zurückholt, bleibt „Neu bei …“.
