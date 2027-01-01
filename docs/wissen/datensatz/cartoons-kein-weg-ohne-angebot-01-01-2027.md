## Cartoons: kein Weg für eine Staffel, die der Anbieter nicht führt (01.01.2027)

Ein Cartoon-Weg gilt erst einmal für die ganze Serie. `verteileWeg` macht daraus einen Weg je Staffel, und so stand „Vampirina Staffel 2 bei Disney+, Sprache offen“ auf der Seite, obwohl Disney+ nur Staffel 1 hat. 105 solche Staffelwege an 47 Cartoons (Netflix 50, RTL+ 26, Prime Video 14, Disney+ 15).

- **Regel:** Nennt JustWatch den Anbieter bei einer anderen Staffel des Titels, bei dieser aber nicht, bekommt sie keinen Weg (`fehltBeimAnbieter` in `pipeline/bau/cartoon-wege.ts`). Ein eigenes Urteil der Staffel (Ja oder Nein) geht vor. Nur bei Staffeln aus JustWatch, sonst passen die Nummern nicht. Kennt JustWatch den Anbieter bei keiner Staffel, bleibt alles wie es ist.
- **Amazon-Kanal:** Für die Amazon-Seite selbst zählt jedes Amazon-Angebot, auch das eines Kanals (Sylvanian Families, Staffel 1 und 3 nur bei RTL+ Max). Ein Kanal-Weg zählt nur seinen Kanal.
- **Gegenprobe:** 48 Seiten bei Netflix und Disney+, deren Folgen gemeldet sind (`?gemeldet=<Adresse>` nennt je Folge die Staffel). 151 Staffeln kennen beide, 64 keiner von beiden, 13 nur JustWatch, 1 nur die Meldung (Danger Mouse 1981, Staffel 5).
- **Erst vermutet, falsch:** Die Erweiterung habe im Oktober nur die erste Staffel gelesen. Sie hat gelesen, was da war. Bevor eine offene Staffel auf die Prüfliste kommt, erst fragen, ob der Anbieter sie hat.
- **Offen:** die 13 Staffeln, die nur JustWatch kennt (Fancy Nancy Clancy 2 und 3, Muppet Babies 2 und 3, Karmas Welt 3 und 4, Love, Death & Robots 3 und 4 …). Die Seiten wurden im Oktober und November gemeldet; ob die Staffeln seitdem dazukamen, zeigt nur eine neue Meldung.
