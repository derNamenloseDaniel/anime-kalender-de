## Wer eine Abdeckung misst, zählt alle Quellen — nicht die eine, die am Verweis steht

Am 14.09.2026 stand die Frage, wie viele deutsche Verweise eine belegte Folgenzahl je Anbieter haben. Meine erste Antwort war „93 von 1.982, 5 %" — gezählt hatte ich nur `dubRanges` am Verweis. Daniel: „guck nochmal genau in bestand ob wir evtl schon mehr wissen als die 5% die du ansprichst." Es waren **66 %**, und der Rest (682) sind abgeschlossene Serien, für die die Folgenzahl des Titels gilt:

| Quelle | Verweise |
|---|---|
| Film (eine Folge) | 517 |
| Crunchyroll-Dub-Bestand, `deutscheFolgen` je Staffel | 515 |
| ADN-Historie (`data/adn-vde-historie.json`) | 98 |
| Handbelege und Meldungen (`dubRanges`) | 91 |
| Streaming-Availability-Archiv, `dienste.<anbieter>.deutsch` | 79 |

**Das Feld am Datensatz ist das Ergebnis des Baus, nicht der Bestand dahinter.** Der Bau überträgt nur einen Teil der Einzelbelege in `dubRanges`; wer eine Abdeckung aus `titles.json` abliest, misst den Bau, nicht das Wissen. Prüffrage vor jeder Abdeckungszahl: *Welche Dateien unter `data/` beantworten dieselbe Frage — und habe ich jede davon gezählt?* Nachmessen mit `node tools/folgenzahl-abdeckung-messen.mjs`; die Regeln, die daraus für die Pillen folgen, stehen an `folgenAngabeFuer()`. Wächst die Spalte „laufend", bekommen mehr Pillen keine Zahl — dann lohnt es, die fehlende Quelle zu suchen.
