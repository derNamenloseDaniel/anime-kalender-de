## Alte Netflix-Meldungen mit dem heutigen Zuordner nachgelesen (01.01.2027)

- **Befund:** 41 Netflix-Adressen von Cartoons hatten mindestens eine Staffel mit „Sprache offen“, zu 28 davon lagen schon übernommene Meldungen mit deutschem Ton. Rick and Morty: acht Staffeln im Oktober gemeldet, auf der Seite nur die erste deutsch.
- **Ursache:** Die Läufe vom Oktober 2026 schrieben jede Staffel in der Zählung des Anbieters (1–10) statt in unserer durchlaufenden. Die Meldungen trugen Staffel und Staffelliste, sind aber abgehakt und werden nicht mehr gelesen.
- **Behoben:** Der heutige `pipeline/fetch-pruefungen.ts` ordnet dieselben Meldungen richtig zu (Folgentitel, dann Staffelsumme). Für neun Titel stehen seine 26 Ausgaben in `data/dub-confirmed.yaml`. Gegenprobe ohne den Zuordner: Liegt jede Folge, deren Titel `data/cartoon-folgen.json` genau einmal kennt, im neuen Bereich? Rick and Morty 81 von 81.
- **Nicht übernommen, weil nicht sicher:** Luna Petunia und Die Croods (ein Teil der Staffel aus Doppelfolgen hochgerechnet, zu wenige eindeutige Titel), dazu alles, was der Zuordner selbst liegen lässt („Folgenzählung klären“: meist fasst Netflix zwei unserer Folgen zu einer zusammen).
- **Lehre:** Wird der Zuordner besser, gilt das nur für neue Meldungen. Nach einer Verbesserung die abgehakten Meldungen zu Wegen ohne Urteil einmal nachlesen, bevor jemand Seiten neu durchgeht.
