## Eine Prüfung, die rot wird, weil die Arbeit erledigt ist, misst das Falsche

Am 25.08.2026 um 05:07 hat der nächtliche Lauf die letzten Amazon-Meldungen übernommen.
`extension/offene-amazon.js` fiel damit auf **null** Einträge — genau das Ziel, auf das
wochenlang hingearbeitet wurde. Die Zusicherungen der Prime-Übersicht lasen diese Datei und
arbeiteten mit ihrem ersten Eintrag; vier von ihnen wurden rot, **der Deploy blieb drei Läufe
lang hängen, und die Seite wurde nicht mehr ausgeliefert**.

Die Erweiterung selbst kam mit der leeren Liste einwandfrei zurecht — der Knopf schrieb
„Prime: alles geprüft". Nur die Prüfung hielt das für einen Fehler.

**Testdaten gehören in den Test, nicht in den Datenbestand.** Eine Zusicherung prüft die
Logik; wer sie an echte Daten hängt, prüft den Datenstand mit — und der ändert sich täglich
durch die Läufe. Was heute grün ist, ist morgen rot, ohne dass jemand eine Zeile Code
angefasst hat.

**Dieselbe Falle hatte einen Tag vorher schon zugeschlagen, eine Ebene tiefer.** Am 24.08.2026
fiel eine fest verdrahtete Kennung aus der Liste, weil Daniel sie gemeldet hatte. Die Antwort
damals war `Object.keys(ECHTE_LISTE)[0]` — dieselbe Abhängigkeit, nur beweglicher. Sie hat
genau einen Tag gehalten.

Die Prüffrage vor jeder Zusicherung, die eine Datei aus `data/` oder `extension/offene-*.js`
liest: **Was passiert mit dieser Prüfung, wenn die Datei leer ist?** Ist die Antwort „sie wird
rot", gehört sie umgebaut — denn leer ist bei einer Arbeitsliste der Normalfall am Ende.

Was an echten Daten trotzdem zusicherbar ist, und deshalb dort steht: dass die Datei sich
laden lässt, und dass der leere Fall sauber durchläuft.

**Am 02.09.2026 ist genau das zweimal an einem Tag passiert, beide Male von mir gebaut, beide
Male mit stehendem Deploy.** Die Fälle sehen verschieden aus und haben dieselbe Wurzel:

| Zusicherung | Bedingung | warum sie rot wurde |
|---|---|---|
| Rohfolgen-Zuordnung | `zahlZugeordnet > 0` bei offenen Adressen | Die Zuordnung war **fertig** — übrig blieben zwei Reste, die sich bauartbedingt nicht auflösen lassen. Null von zwei ist richtig |
| Listenstand der Erweiterung | `zeit === meta.generatedAt` | Der Deploy prüft **vor** dem Bau. Beide Dateien entstehen im selben Lauf, aber nacheinander — dazwischen sind sie verschieden alt |

**Die gemeinsame Wurzel: Eine Momentaufnahme wurde als Invariante geschrieben.** „Es ist gerade
etwas zugeordnet worden" und „beide Dateien sind gleich alt" stimmen im Augenblick des
Erzeugens und sonst nie zuverlässig. Eine Zusicherung behauptet aber, dass etwas **immer** gilt.

**Die Prüffrage vor jeder neuen Zusicherung**, und sie ist schärfer als die alte nach der
leeren Datei:

> Unter welchen Umständen ist die Bedingung verletzt, **ohne** dass etwas kaputt ist?

Fällt dazu ein Fall ein — die Arbeit ist fertig, der Lauf war noch nicht dran, die Welt ist
weitergelaufen —, prüft die Zusicherung den falschen Gegenstand. Sie gehört dann auf eine
**Kulisse** umgestellt, die von keinem Datenstand abhängt, oder auf eine Bedingung, die den
Normalbetrieb einschließt (eine Schwelle statt „größer null", „nicht neuer als" statt „gleich").

Beide Fassungen von heute stehen so da: Die Gruppierungsregel prüft eine erfundene Adresse mit
zwölf Folgen und zwölf ASINs, der Bestand nur noch gegen eine Schwelle von fünf Adressen.
