## Leser-Aussagen: scharf je Aussageart, Weiche für Disc-Tabellen (Issue 7764 Abschnitt 14, 22.12.2026)

Alle 311 Artikel vom 05. bis 22.12. mit dem heutigen Leser neu gelesen (REST), 272 Aussagen gegen Claude gestellt und am Artikeltext entschieden. `Nur Leser` heißt: Claude sagt zum Titel in diesem Artikel nichts. Umgekehrt stehen 35 Starts und Discs nur bei Claude.

| Aussageart | Fälle | gleich | nur Leser | Widerspruch | Fehler des Lesers | Urteil |
|---|---|---|---|---|---|---|
| `disc`, Tag genannt | 39 | 37 | 2 | 0 | 0 | **scharf** |
| `disc-verschoben` | 22 | 2 | 17 | 3 | 0 | Schatten: unter 30 Fälle |
| `start` deutsch, Tag genannt | 29 | 10 | 19 | 0 | 24 | Schatten |
| `start` OmU, Tag genannt | 44 | 13 | 30 | 1 | 2 | Schatten |
| `start` deutsch, „ab sofort“ | 49 | 27 | 22 | 0 | 0 | Schatten: am 04.12. acht Steelbooks als Crunchyroll-Stream gelesen (1080740), kein Tag |
| `tv` (Kalenderwoche) | 29 | 24 | 5 | 0 | 2 | Schatten: unter 30, Überschriften als Titel (1088255) |
| `omu-start`, `synchro-angekuendigt` | 28 | 10 | 18 | 0 | nicht geprüft | Schatten: kein Termin, je unter 30 |
| `start` übrige (ohne Tag, ohne Sprache, OmU „ab sofort“) | 31 | 21 | 9 | 1 | nicht geprüft | Schatten: je unter 30 |

- **Fehlerursache bei `start`:** `anbieterDerUeberschrift` stempelt den Anbieter der Überschrift auf jeden Titel („Streaming-Guide: Elf Neuzugänge bei Netflix und Co.“, 1084799 und 1088208): 26 Aussagen tragen fälschlich Netflix.
- **Die Widersprüche:** dreimal Sakamoto Days Vol. 2 bis 4 gegen Claudes Vol. 1 (zwei Ausgaben, jetzt in `gleicheAusgabe` getrennt), zweimal Durarara!! x2 gegen Claudes Zeile zu Durarara!! (der Leser hat recht: „Japanisch (UT)“).
- **Disc-Gegenprobe:** gegen die rohen `<tr>` der Seiten 39 von 39 richtig, mit dem Vorlauf 10.10. bis 04.12. 136 von 136. Vier weitere Zeilen blieben ohne Tag (`disc-jahr-unsicher`: „18.06.“ im Dezember, „21.05.“ im November): ausgelassen, nicht falsch.
- **Schalter:** `SCHARFE_ARTEN` in `pipeline/lib/anime2you-leser.ts`; `ANIME2YOU_LESER_SCHARF=0` schaltet alles ab. „1“ schaltet nichts Weiteres mehr frei.

**Weiche (`pipeline/lib/anime2you-weiche.ts`):** `--auswahl` beantwortet einen Artikel selbst, wenn er nur Disc-Tabellen mit vollständigen Tagen enthält und der Text daneben keinen anderen Titel, keinen anderen Monat und kein Wort zu Fassung, Folgen, Stream, Sender, Kino, Aktion oder Verschiebung nennt. Jede Zeile besteht dieselbe Gegenprobe wie eine Claude-Antwort. Der Workflow startet Claude nur bei `anzahl`, übernimmt auch bei `regel`.

**Ersparnis:** 2 von 253 Lesungen seit 05.12. (0,8 je Woche von rund 100), im Vorlauf 4 von 571 (0,5 je Woche). Mehr bringt erst ein fehlerfreier `start`: 24 Sammelartikel seit 05.12. Nebenbei entfällt Claudes Grenze von 15 Vorschlägen je Artikel (1058300: 20 Zeilen, Claude lieferte 15).

**Leser stand still:** `data/sammelartikel-stand.json` und `aussagen.json` sind seit dem 16.12. unverändert, obwohl `refresh-data.yml` täglich grün lief: der Sammel-PR „Tagesquellen gesammelt“ kam nicht nach `zug`. Die Protokollzeilen vom 16. bis 22.12. wiederholen deshalb denselben Stand.
