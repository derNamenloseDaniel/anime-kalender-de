## Anime2You: „Staffel 6 (Folge 284 bis 348)“ an einem durchzählenden Titel (25.12.2026)

Naruto Shippuden (500 Folgen) und Gachiakuta (24) führt AniList als je einen Titel. Die Übernahme der Claude-Lesungen verwarf „Staffel 6“ und „Part 2“ als `ohneTeil`, weil kein Titel die Nummer trägt; bis Staffel 5 kam jeder Termin von Hand.

- Regel `teilbereich` (`pipeline/lib/anime2you-teil.ts`): Nennt das Zitat genau eine Staffel- oder Teilnummer **und** ihre Folgen, gilt der Bereich, wenn er hinter Folge 1 beginnt und in die Folgenzahl des Titels passt. Der Termin heißt „– Staffel 6“ und trägt `firstEpisodeNumber`.
- Falle: „The Chained Soldier“ Staffel 2 zählt wieder ab 1, „7 bis 12“ passt auch zur ersten Staffel. Darum zählt der Bereich nicht, wenn der Bestand die Staffel als eigenen Titel führt.
- Nur Streaming. Andere Staffeln desselben Titels beim selben Anbieter sperren den Termin nicht; dieselbe Nummer, dieselben Folgen oder derselbe Tag schon (Handeintrag gewinnt).
- Rückrechnung über 1265 Lesungen: genau diese zwei Termine neu.
- Gleiches Muster im Feed-Weg: `pipeline/lib/folgenbereich-meldung.ts` („Episode 151 bis 235“).
