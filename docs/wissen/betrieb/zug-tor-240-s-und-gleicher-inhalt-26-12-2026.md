## Zug-Tor: 240 s, nahe Prüfungen zuerst, gleicher Inhalt zählt nicht (26.12.2026)

**Anlass.** Merger-Lauf 51896481549: PR 8200 war frei und wurde abgewiesen, „Frist 120 s reicht nicht für 52 von 233 Prüfungen“. Lauf 51902750385: PR 8200 und 8216 mussten nachziehen, weil sie dieselbe Mutantenliste wie zug geändert hatten, mit demselben Blob. Jeder Nachzug kostet eine Kette und ein neues Urteil.

**Gemessen an 30 Läufen (25.12. 20:48 bis 26.12. 05:45 UTC).** 27 Tore, davon 21 mit Prüfungen. Die Frist riss zweimal:

| PR | gewählt | Messdauer | grün in 120 s | Folge |
|---|---|---|---|---|
| 8200 | 233 | 500 s | 181 | abgewiesen |
| 8192 | 415 | 681 s | 343 | gemergt mit `⚠ WARNUNG UNVOLLSTÄNDIG`, 72 ungeprüft |

Auf dem Läufer dauert es das 1,0- bis 1,5-Fache der Messdauer geteilt durch 5 Plätze. PR 8192 braucht damit bis zu 207 s. Das späteste der 27 Tore begann rund 350 s nach Laufbeginn; mit 510 s Obergrenze darf es bis 630 s beginnen, danach kommt der PR im nächsten Lauf dran.

**Was sich geändert hat**

- Frist 240 s statt 120 s, Obergrenze je Tor 510 s statt 390 s.
- Reihenfolge: Prüfungen ab 10 s zuerst, danach die nächsten im Graphen. Läuft die Frist doch ab, fehlen die entfernten. Vorher fehlten die kurzen, gleich wie nah.
- Die Seite des PR ist, was den gemergten Stand von zug unterscheidet; die Seite von zug, was ihn vom Kopf unterscheidet. Was beide gleich geändert haben, liegt auf keiner Seite.
- Dadurch fällt ein Bruch auf, den das Tor vorher übersah: zug benennt eine Datei um, der PR ändert sie. Git legt die Änderung unter den neuen Namen, das Tor suchte unter dem alten.
- Überschneidung (F176): Eine Datei mit demselben Blob am Kopf und auf zug zählt nicht, auch nicht, wenn sie auf beiden Seiten fehlt. Den Blob am Kopf nennt `compare`, den auf zug `git ls-tree`. Fehlt eine der beiden Angaben, zählt die Datei weiter.

**Warum nichts wegfallen darf, was wegfällt.** Eine Prüfung sieht nur Dateien, an denen sie hängt. Gleichen die am gemergten Stand alle denen auf zug, ist ihr Ergebnis das von zug; gleichen sie alle denen am Kopf, ist es das der Kette. Neu ist es nur, wenn beides nicht gilt.

**Engere Auswahl, gemessen und verworfen**

| Idee | PR 8200 | PR 8192 | Grund |
|---|---|---|---|
| Kanten je Deklaration statt je Datei | 233 → 177 | 415 → 330 | 8192 bleibt mit 544 s über den 510 s, die in 120 s planbar sind; übersieht Nebenwirkungen beim Laden, Zyklen und Textleser leicht |
| Nur neue Deklarationen in einer Datei gelten als ohne Wirkung | 233 → 233 | 415 → 415 | kein Gewinn |
| Pfadliste `quellen-liste.sh` ist keine Kante | 233 → 233 | 415 → 415 | kein Gewinn |

Plätze bleiben bei Kerne plus 1, höchstens 6: Aus so einem Lauf stammen die Messdauern, nach denen das Tor plant.

Tests: `tools/zug-gleicher-inhalt.test.mjs`, `tools/zug-tests.test.mjs`, `tools/zug-tests-lauf.test.mjs` (echtes git); Mutanten `tools/mutationen/zug-nachpruefung.json`.
