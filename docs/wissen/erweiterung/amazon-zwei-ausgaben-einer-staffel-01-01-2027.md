## Amazon: eine Staffel in zwei Ausgaben auf einer Seite (01.01.2027)

Manche Staffelseite führt jede Folge zweimal, einmal mit deutschem und einmal mit fremdem Ton: My Little Pony 52 Zeilen für 26 Folgen, Solo Leveling 26 für 13. „Is This a Zombie?“ zeigt es in den Rohzeilen: gleiche Nummer, gleiche Länge, Erscheinungstag ein bis zwei Tage auseinander, eigene Kennung.

Der Leser (`extension/amazon-leser.js`) führte je Nummer eine Folge. Die zweite Ausgabe galt als Nummernkollision: Der Abschnitt blieb offen, die Notiz hieß „nur 26 von 52 Folgen geladen — Rest ungeprüft“, und welche Ausgabe zählte, hing an der Lesereihenfolge. So kamen Folgen als „nicht deutsch“ an, die es auf Deutsch gibt. Geladen war alles.

**Jetzt** (`istZweiteAusgabe`): Gleiche Nummer und höchstens zwei Tage Abstand heißt zweite Ausgabe (gemessen an allen 48.716 Rohzeilen der Meldungskopie: 12 Paare mit gleicher Nummer, einmal ein Tag, elfmal zwei, keines darüber). Es zählt die abrufbare, unter abrufbaren die deutsche; die Gesamtzahl zählt jede Folge einmal, der Abschnitt gilt als gelesen. Die Rohliste behält alle Zeilen.

**Grenze:** Zählt eine Staffel neu (Haikyu!!, 25 + 19 Folgen je ab 1), liegen die Tage weit auseinander, das bleibt eine Kollision. Nennt Amazon keinen Erscheinungstag, auch. Ob My Little Pony, Solo Leveling und JoJo dieselben kleinen Abstände haben, ist nicht gemessen (keine Rohzeilen); liegen sie weiter auseinander, bleibt es dort beim alten Verhalten. Alte Meldungen ändern sich nicht; für sie gilt `pipeline/lib/teilladung.ts`.
