<!-- Fortsetzung von „Eine falsche TMDB-Kennung verteilt fremde Wege über den ganzen Titel“ (Teil 2 von 12), Teil 1: eine-falsche-tmdb-kennung-verteilt-fremde-wege-ueber-den.md -->
### Eine Überschrift ist keine Sprachangabe — der aniSearch-Titelabruf taugt nur für den Katalog

Am 01.09.2026 lag der Schluss nahe: 139 Titel **mit** belegter deutscher Synchro
tragen keinen deutschen Namen, 56 davon haben eine aniSearch-Kennung, und
`fetch-anisearch-titel.ts` holt genau solche Seiten. Also den Hauptbestand in
die Warteschlange, fertig.

Der Lauf ist durchgelaufen, der Bau hat 30 Titel übernommen — und das Ergebnis
war **schlechter als die Lücke**:

| unser Titel | was ankam |
|---|---|
| Yu☆Gi☆Oh! | „Yuu Gi Ou" |
| Mobile Suit Gundam Wing: Endless Waltz | „Gundam Wing Endless Waltz OVA" |
| Pocket Monsters Diamond & Pearl | „Pocket Monsters: Diamond &amp; Pearl …" |

Romaji, englische Namen, HTML-Entities. **Die `<h1 id="htitle">` einer
aniSearch-Seite ist der Haupttitel, nicht der deutsche** — sie trägt keine
Sprachkennzeichnung, und aniSearch wählt dort die gebräuchlichste Schreibweise.
Beide Commits sind zurückgenommen.

**Für den Katalog hinter dem Toggle bleibt der Abruf richtig.** Dort steht sonst
gar nichts, und ein Romaji-Titel ist besser als keiner — 938 der 15.118
Katalogtitel haben so überhaupt erst einen Namen bekommen. Im Hauptbestand
überschreibt derselbe Wert die Suche mit einem Namen, unter dem niemand sucht.

**Die allgemeine Form, und sie ist teurer als sie aussieht:** Zwei Bestände mit
derselben Lücke brauchen nicht dieselbe Quelle. Was für den einen ein Gewinn
ist, ist für den anderen ein Rückschritt — und das entscheidet nicht die Lücke,
sondern was an ihrer Stelle stünde. Hier: nichts gegen einen falschen Namen.

**Was den Fehler sichtbar gemacht hat, war die Stichprobe nach dem Einbau.** Die
Zahl allein sah gut aus (139 → 109); erst die Liste der 29 übernommenen Titel
zeigte, was darin steht. Eine Zahl, die sich in die gewünschte Richtung bewegt,
ist kein Beleg für die Qualität dessen, was sie zählt.

### Ein HTTP 200 von Amazon heißt nicht, dass es die Seite gibt

Daniel meldete am 07.09.2026 vier tote Verweise am selben Werk — „aniverse pill
hier führt auf toten link", dann Staffel 4, dann Staffel 3 — und stellte die
Frage, auf die es ankam: **„kannst du das auch selbst mitbekommen und evtl
generisch fixen? weil ich nicht alle manuell prüfen kann."**

Die Antwort stand im eigenen Bestand. Für `amazon.de/dp/B0C9VS255F` führte
`data/link-check.json` **HTTP 200, geprüft am 24.08.2026**. Derselbe Abruf am
07.09.2026 antwortete mit 404 und dem Titel „Seite wurde nicht gefunden" — die
ASIN gab es schon damals nicht. Amazon hatte beim Massenlauf eine Zwischenseite
ausgeliefert: Status 200, 2.299 Zeichen, kein Produktinhalt. Der Lauf buchte das
als „Adresse lebt", und damit war sie dreißig Tage lang nicht mehr fällig.

**Das Muster ist älter als der Fall.** Dieselbe Datei trägt seit dem 20.08.2026
einen Kommentar darüber, dass Amazon bei Massenläufen Zwischenseiten schickt —
er stand am Feld `prime` und galt einem Zusatzbefund. Dass derselbe Abruf auch
den **Status** wertlos macht, hat niemand zu Ende gedacht. Eine Lehre, die nur
an der Stelle steht, an der sie entdeckt wurde, trägt nicht bis zur nächsten.

**Zwei Riegel, und sie wirkten nur zusammen** (`pipeline/check-links.ts`, bis 25.12.2026; seither ruft die Linkprüfung Amazon nie ab):

- `PRODUKTSEITE` — eine echte Detailseite trägt den Kasten und Titel des Produkts,
  `av-detail-section` oder „| Prime Video" im Titel. Fehlen alle bei einem 200,
  war es keine Produktseite.
- `status: 'unklar'` statt eines Befunds, **und** `unklar` gilt in der
  Fälligkeit als ungeprüft. Ohne den zweiten Teil wäre der erste nur eine andere
  Schreibweise für denselben Falschbefund — dreißig Tage Ruhe für eine tote
  Adresse.

Dazu erkennt `NICHT_GEFUNDEN` Amazons Fehlerseite am Wortlaut, denn sie kommt
nicht immer mit 404.

`check-logic.ts` hält beide Riegel fest („ein Amazon-200 ohne Produktseite gilt
nicht als lebende Adresse"). Ein Kommentar hält niemanden auf, der die Stelle
umbaut.

**Die allgemeine Form:** Bei einer Quelle mit Bot-Abwehr ist der Statuscode
keine Auskunft über die Adresse, sondern über den Abruf. Belastbar wird er erst
mit einem **positiven Merkmal im Inhalt** — und was dieses Merkmal nicht zeigt,
gehört als offene Frage gespeichert, nie als Ja.

