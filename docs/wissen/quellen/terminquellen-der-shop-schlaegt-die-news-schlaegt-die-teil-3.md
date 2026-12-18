<!-- Fortsetzung von „Terminquellen: der Shop schlägt die News schlägt die Datenbank“ (Teil 3 von 4), Teil 1: terminquellen-der-shop-schlaegt-die-news-schlaegt-die.md -->
### aniSearchs deutsches Datum ist oft der Simulcast, nicht die Synchro

Der deutsche Sprachblock nennt die **erste** deutsche Veröffentlichung, und die ist bei neueren
Titeln der OmU-Simulcast. „Dragon Quest: The Adventure of Dai": „Synchronisiert, 03.10.2020 –
22.10.2022, Publisher: Crunchyroll, Kazé Deutschland" — die Marke sagt, dass es eine Synchro
gibt, Datum und erster Verlag gehören zum Simulcast, die Synchro zu Kazés Disc. Im Panel stand
„Auf Deutsch seit 03.10.2020 · Crunchyroll" (Daniel, 16.09.2026).

Gemessen: 375 Titel mit deutschem Datum höchstens sieben Tage neben dem japanischen Start und
einem Dienst als erstem Verlag, **119** ohne belegten Dub-Stream bei diesem Dienst. Dort fallen
Datum und Dienst weg, ein Disc-Verlag bleibt (`verlagAlsDienst()` in
`lib/anisearch-termine.ts`). Verweise, die der Bau erst später aus aniSearch ergänzt, sieht die
Regel nicht — dort fehlt dann höchstens ein Datum.

### Stream oder Disc entscheidet der Anbieter, nicht die Quelle

maxdome und freenet meinVOD standen am 16.09.2026 im Disc-Reiter: Die TMDB- und
JustWatch-Runden legten jedes Kauf- oder Leihangebot als `kind: 'buy'` an. Ein Kauf-Stream ist
aber ein Stream mit `zugang: 'kauf'`. `buy` bekommen nur physische Shops (`PHYSISCHE_SHOPS` in
`build.ts`). Wege mit einer themoviedb.org-Adresse bekommen den Direktlink aus JustWatch, wo
er bekannt ist — TMDB ist ein Verzeichnis, kein Anbieter.

**Und eine TMDB-Filmkennung, die mehreren Titeln gehört, belegt keinen.**
`mehrdeutigeFilmzuordnungen()` verwirft sie samt JustWatch-Angeboten. Achtung beim Nachmessen:
tv und movie haben **getrennte Nummernräume** — dieselbe Zahl ist dort zwei verschiedene Werke.
Die erste Zählung vermischte beide und kam auf 139, echt waren 5.

### Für den deutschen Namen gibt es drei Quellen — und die dritte heißt Nachsehen

Am 16.09.2026 standen 132 Titel ohne `titleDe` da, **57 davon mit belegter deutscher Fassung**
(Sprechrollen, deutsche Erstausgabe oder ein Verweis mit `dub: true`). Die haben einen Namen,
wir kannten ihn nur nicht. Gemessen, bevor gebaut wurde:

| Quelle | Ergebnis |
|---|---|
| aniSearch-Archiv, 54 der 132 liegen dort | 3 deutsche Sprachblöcke, **0 mit Namen** |
| TMDB `language=de-DE`, Stichprobe 15 | **0 Übersetzungen** — es fällt still auf den Originaltitel zurück |
| Wikidata über `P4086` (MAL-Kennung) | 29 Treffer, 6 brauchbare Kandidaten |

**Wikidata liefert Kandidaten, keine Titel.** Unter den deutschen Labels stehen vier Sorten,
und nur eine taugt:

```
Sorcerer Hunters: Heiße Früchtchen zum Vernaschen   der Verleihtitel        ✓
Bakuman.                     zu „Bakuman. 3"        der Reihenkopf          ✗
City Hunter/Staffel 4                               Wikipedia-Unterseite    ✗
Marudukku sukuranburu: Nenshou                      eine Romanisierung      ✗
```

**Die Richtung entscheidet beim Reihenkopf-Riegel**, und der erste Anlauf hatte sie falsch
herum: Er verwarf „Sorcerer Hunters: Heiße Früchtchen zum Vernaschen", weil der englische
Name darin steckt — das ist aber genau die **Erweiterung** um den Untertitel. Verworfen wird
nur das **kürzere** Label.

**Eingetragen wird von Hand, mit zwei Quellen**, in `data/titel-de.yaml`; der Bau liest sie vor
aniSearch und TMDB. Von sechs Kandidaten hielten drei der Prüfung stand (Cat’s Eye – Ein
Supertrio, Made in Abyss: Gefährten der Dämmerung, Aggretsuko), einer fiel mangels zweiter
Quelle durch. Das ist dieselbe Stufenfolge wie bei der Synchro — und derselbe Grund: Ein
deutscher Name, unter dem niemand sucht, ist schlechter als keiner (belegt am 01.09.2026 mit
„Yuu Gi Ou").
