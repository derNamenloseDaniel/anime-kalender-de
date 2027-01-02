## Prime-Seite mit mehreren Staffeln: der Weg an jede davon (02.01.2027, N248)

Amazon fasst geteilte Staffeln zusammen, bei uns sind sie eigene Titel. `data/prime-zugeordnet.json` und die Handbelege nennen je Seite meist nur einen davon.

**Gezählt** am Bestand 64601f58d9 (Folgensumme geht auf, Seite hat über zwei Folgen mehr als der gemeldete Titel): 65 Seiten, 81 Paare. Auf 39 Seiten fehlt die Adresse an mindestens einem abgedeckten Titel, zusammen 56 Fälle:

| Lage am Titel | Fälle |
|---|---|
| zeigt dieselbe Ausgabe (gti) unter einer anderen Adresse | 30 |
| zeigt einen anderen Prime-Weg | 20 |
| hat keinen Prime-Weg | 6 |

Der Ton der fehlenden Folgen: 12-mal deutsch gemessen, 40-mal offen (meist Kanal-Titel), 2-mal gemischt, 2-mal ohne Deutsch. Dead Mount Death Play war kein Loch: Cour 1 trägt B0CGRZ8QVL als Bezugsweg „Amazon Prime (Crunchyroll)“ aus aniSearch.

**Ursache:** Für Prime gab es keine Regel. `09-4-2-1-geschwister.ts` gibt Crunchyroll-Blöcke weiter, der Netflix-Zuordner teilt Staffeln auf, `09-3-0-prime-meldungen.ts` legt den Weg nur an dem Titel an, den die Meldung nennt. Ein Geschwister bekam ihn nur, wenn aniSearch die Seite auch dort führt (`09-6-3-kanal-kauf.ts`).

**Regel** (`pipeline/lib/prime-sammelseite.ts`, Schritt `pipeline/bau/13-1-prime-sammelseite.ts`): Die Folgenzahl der Seite ist genau die Summe aufeinanderfolgender Hauptstaffeln mit bekanntem Starttag. Offen bleibt es, sobald etwas anderes passt:

- eine Staffel hat allein so viele Folgen (The Ancient Magus’ Bride: 24 gegen 12 + 12),
- eine zweite Kette geht auf, auch mit ein oder zwei Bonusfolgen,
- ein Special, eine OVA oder ein Ableger ergänzt den Titel genau so,
- zwei Staffeln laufen vom selben Tag an, oder eine ohne Tag fällt in denselben Zeitraum,
- die Seite ist gemischt: Re: Hamatora zeigt dieselben zwölf Folgen zweimal, nur einmal deutsch. Die 24 sind dort nicht 12 + 12.

Der Weg trägt seinen Abschnitt als `teilBereich`. „Deutsch“ steht nur daran, wenn die jüngste Messung für jede Folge der Seite Deutsch nennt und die Seite kein Kanal-Titel ist. Sonst bleibt die Sprache offen, ein Kanal-Weg erbt danach wie jeder andere. Wer dasselbe Angebot schon zeigt (gleiche gti, gleicher Zugang, gleicher Kanal), bekommt keinen zweiten Weg.

**Neu seitdem:** The Devil Is a Part-Timer! II – Teil 2 (im Prime-Abo, deutsch), Space Dandy 2 (im Prime-Abo statt nur Kauf), Space Dandy (Kauf), The Asterisk War II (Aniverse, Sprache offen).

**Offen:** The Asterisk War II braucht einen Beleg für den Ton der Folgen 13–24. Specials und OVAs auf einer Staffelseite (Persona 5, Haikyu!!, Tenchi Muyo!) ordnet die Summe nicht zu: Eine einzelne Folge geht mit jeder Bonusfolge auf.
