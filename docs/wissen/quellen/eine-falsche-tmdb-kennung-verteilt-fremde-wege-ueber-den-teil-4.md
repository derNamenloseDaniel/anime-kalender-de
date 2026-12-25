<!-- Fortsetzung von „Eine falsche TMDB-Kennung verteilt fremde Wege über den ganzen Titel“ (Teil 4 von 12), Teil 1: eine-falsche-tmdb-kennung-verteilt-fremde-wege-ueber-den.md -->
### Amazons Abwehr macht nach rund 660 Abrufen zu — und dann für alles

Der erste Lauf mit dem Inhalts-Riegel (07.09.2026) über 1.286 Amazon-Adressen
lieferte **552 gute und 116 tote** Befunde — und danach **623 mal `unklar` am
Stück**. Zwanzig Minuten lang klopfte der Lauf gegen eine geschlossene Tür.

Die Gegenprobe im Einzelabruf, unmittelbar danach: Auch `B0DML22FHP` („Date a
Live II"), die eine Stunde zuvor 936.253 Zeichen mit vollem Produktinhalt
geliefert hatte, kam nur noch als **3.815-Zeichen-Seite ohne Titel** zurück.
Die Sperre gilt also nicht der einzelnen Adresse, sondern uns — und sie
unterscheidet nicht zwischen lebenden und toten ASINs.

**Zwei Dinge folgen daraus, und das erste ist das wichtigere:**

- **Der Riegel hat gearbeitet.** Ohne ihn stünden jetzt 623 falsche „lebt" im
  Bestand, jedes dreißig Tage haltbar. Mit ihm stehen dort 623 offene Fragen,
  die im nächsten Lauf wieder drankommen. Das ist der ganze Unterschied
  zwischen einer Messung und einer Behauptung.
- **Ein zweiter Versuch nach Sekunden hilft nicht.** Eingebaut, an zwölf Fällen
  gemessen, bei keinem einzigen erfolgreich — und wieder ausgebaut. Die Sperre
  ist zeitlich, nicht anfragebezogen.

Deshalb hielt der Lauf bei **zwanzig Zwischenseiten in Folge** an (bis 25.12.2026;
seither ruft `pipeline/check-links.ts` Amazon nie ab). Einzelne kommen auch im
gesunden Betrieb vor; eine Serie von zwanzig ist die Abwehr.

**Seit dem 20.09.2026 wird die Sperre ausgesessen statt abgebrochen** — weil
inzwischen gemessen ist, wie lange sie hält. Der vierte lokale Schub machte um
13:59 nach **669 Abrufen** zu (07.09.: 668, beide bei 700 ms Takt — so dicht
beieinander, dass ein Mengenkontingent näher liegt als eine Taktgrenze). Die
Probe um **14:16**, fünfzehn Minuten später: `gp/video/detail/B0GXK7RJFW` kam
mit 2.002.277 Zeichen und vollem Produktinhalt, `dp/B0CGS2DRMV` mit 404.

**Eine Einzelprobe belegt aber keine Freigabe — das ist der eigentliche Befund
dieses Tages.** Der Lauf, der um 14:20 mit 3 s Takt startete, machte nach
**zwanzig** Amazon-Abrufen wieder zu. Zwei Abrufe kommen durch, zwanzig nicht:
Amazon misst offensichtlich die Serie, nicht die einzelne Anfrage, und nach
einer Sperre bleibt die Leitung für Serienabrufe heiß, auch wenn ein einzelner
Abruf voll beantwortet wird. Wer die Sperre also prüfen will, muss sie mit einer
kleinen **Serie** prüfen, nicht mit einem Griff.

**Und langsamer laufen hilft nicht — gemessen an demselben Nachmittag.** Der
Lauf von 14:20 bis 15:16 fuhr mit 3 s Takt und 15 min Pause und kam nach der
ersten Sperre auf **20, 20, 20 und 91** Abrufe. Gegenüber 669 Abrufen bei 700 ms
am selben Tag heißt das: Die Stellschraube ist nicht das Tempo, sondern die
**Menge je Zeitfenster**, und eine Viertelstunde Ruhe stellt das Kontingent
nicht wieder her. Praktisch: **ein Schub von höchstens rund 600 Amazon-Adressen,
dann Stunden Ruhe.**

Die Reihe dazu, alle bei 700 ms Takt: 669 Abrufe nach langer Ruhe (20.09., 13:59),
301 nach 2¾ Stunden (18:07), 284 nach drei Stunden (21:25), **600 ohne Sperre**
nach neun Stunden (21.09., 07:10). Damit waren alle 2.159 Amazon-Adressen
gemessen; „unklar" stand danach bei null.

Der Lauf wartet deshalb `--sperrpause` (Standard 60 min), hängt die zwanzig
Adressen aus der Sperrphase hinten wieder an und macht weiter; nach zwei
Sperren wird Amazon übersprungen, statt es weiter zu reizen. Dazu `--pause` für
den Takt und ein Zufallsanteil von ±30 %, weil ein exakt gleichmäßiger Takt für
sich schon ein Bot-Merkmal ist. Beim Zumachen meldet der Lauf **Abrufe und
Takt** — die Messzeile, aus der die Zahlen oben stammen.

**Der Ausweichweg ist gemessen, nicht vermutet.** Für den Fall, dass Warten
nicht reicht: `tavily_extract` holt dieselben Seiten über fremde IPs und
unterscheidet die beiden Fälle richtig — die lebende Video-Seite kam mit Titel
und allen 24 Folgentiteln zurück, die tote als „404 page not found"
(20.09.2026). Das kostet Tavily-Kontingent und ist deshalb die Rückfallebene,
nicht der Normalweg. Die Cloud ist keine: Vom GitHub-Runner sperrt Amazon nach
wenigen Dutzend Abrufen.
