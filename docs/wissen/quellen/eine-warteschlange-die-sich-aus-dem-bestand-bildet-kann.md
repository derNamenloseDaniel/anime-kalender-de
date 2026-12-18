## Eine Warteschlange, die sich aus dem Bestand bildet, kann eine Lücke nie schließen

`scrape-crunchyroll-dub.ts` bildet seine Liste aus den Crunchyroll-Verweisen,
die schon im Bestand stehen. Das ist naheliegend und hat einen blinden Fleck,
den man erst sieht, wenn man ihn sucht: **Wo kein Verweis steht, wird keiner
geprüft — und wo keiner geprüft wird, entsteht auch keiner.**

Der Beleg ist der teuerste Einzelfall des Projekts. Detektiv Conan läuft bei
Crunchyroll mit **405 deutschen Folgen** (von Hand belegt am 25.08.2026,
Kennung `GW4HM7NV3`, Bereiche 1–254 und 334–483). Im ausgelieferten Datensatz
stand dazu am 06.09.2026 ein Amazon-Kaufweg und sonst nichts:

1. Der falsche Verweis `crunchyroll.com/de/case-closed` (der englische Block)
   wurde als belegtes Nein entfernt — richtig.
2. Der richtige wurde nie angelegt — und konnte es nicht, weil die
   Warteschlange nur kennt, was schon dasteht.
3. aniSearch führte ihn die ganze Zeit: `crunchyroll.com/detektiv-conan`.

**aniSearch nennt zu jedem Werk seine Bezugsquellen**, und der Bau las davon
genau eine Zeile (die Ersetzung von Prime-Suchadressen). Gemessen fehlten
**625 Anbieter**, die aniSearch kennt und der Datensatz nicht führte — 388
Prime, 154 Crunchyroll, 33 ADN, 32 YouTube, 15 Netflix, 3 Disney+.

Seit dem 06.09.2026 ergänzt `build.ts` sie, mit vier Riegeln:

| Riegel | Anlass |
|---|---|
| die **Adresse** zählt, nicht der Anbieter | ein Crunchyroll-Block ist nicht das Werk — ein Nein zu `case-closed` ist keins zu `detektiv-conan` |
| was einmal entfernt wurde, bleibt entfernt (`data/verweise-entfernt.json`) | sonst legt jeder Bau wieder an, was der Prüflauf gerade verwarf — ein Flattern zwischen zwei Läufen |
| ein Handbeleg schlägt alles, auch ein verneinender | am 25.08.2026 hat ein Lauf so fünf geprüfte Neins überschrieben |
| bei Amazon nur, was als Video belegt ist | hinter `/dp/` kann eine DVD liegen |

**Der Block steht hinter dem Entfernen der Neins**, und das ist keine
Kleinigkeit: Weiter oben sind die Anbieter noch besetzt, dort kamen im
Probelauf 83 statt 123 Verweise heraus.

**Wer unten ergänzt, muss unten auch beurteilen.** Die Auswertungen laufen
weiter oben und sehen nur, was zu ihrem Zeitpunkt dastand — ein hier
entstandener Verweis bekäme sein Urteil erst beim nächsten Bau. Für Conan hieß
das: ein Crunchyroll-Weg mit „🇩🇪 ?", während der Prüflauf am selben Vormittag
581 deutsche Folgen belegt hatte. Die Nachrunde fragt dieselben Quellen je
Verweis (die geprüften Crunchyroll-Serien nach Adresse, das ADN-Archiv), beide
sind dort geladen.

Zwei Dinge gehören dazu, und beide sind gemessen:

- **Auch die Nachrunde entfernt ein belegtes Nein.** 78 der 123 ergänzten
  Verweise zeigen auf Blöcke ohne deutsche Tonspur; ohne diesen Schritt stünde
  erstmals ein `dub: false` im ausgelieferten Datensatz. Das Ergebnis ist kein
  Verlust, sondern Wissen: 78 belegte Neins, die vorher niemand hatte.
- **Das Gedächtnis reicht bis in den laufenden Lauf hinein.**
  `data/verweise-entfernt.json` trägt den Stand des **letzten** Laufs; was
  wenige Zeilen weiter oben gerade verworfen wurde, steht dort noch nicht. Ohne
  `verweiseEntfernt` legte derselbe Lauf wieder an, was er selbst eben entfernt
  hat — das Flattern entstünde innerhalb einer einzigen Ausführung.
- **Und ein Nein gilt dem Titel, eine tote Adresse allen** (17.09.2026). Das Gedächtnis
  schlüsselt „belegtes Nein" nach Titel und Adresse; sonst nahm das Nein zu Princess
  Principal Kapitel 3 den deutschen Kapiteln 1 und 2 ihre gemeinsame Serienadresse. Und
  `adressKern()` behält bei YouTube die Kennung (`v`, `list`) — ohne sie hieß jedes Video
  `youtube.com/watch`, und ein einziges Nein sperrte alle. **Wer einen Adresskern baut,
  prüft, ob die Kennung im Pfad oder im Parameter steht.**
- **Und es schreibt auch mit, was es selbst gesperrt hat** (17.09.2026). Bis dahin
  stand in der Datei nur, was der jeweilige Lauf entfernt hatte. Ein gesperrter Verweis
  wurde dadurch nicht mehr entfernt, also nicht mehr notiert, und der übernächste Lauf
  legte ihn wieder an: 78 Crunchyroll-Adressen flatterten von Bau zu Bau (836 ↔ 769
  Einträge in `data/bestand-historie.jsonl`). Gefunden hat es die Wache, nicht ein Test.

Die ergänzten Verweise tragen sonst **keine** Sprachangabe. Sie sagen „hier
gibt es das", nicht „auf Deutsch", und füllen damit genau die Warteschlangen,
die vorher an ihrer eigenen Lücke verhungert sind.
