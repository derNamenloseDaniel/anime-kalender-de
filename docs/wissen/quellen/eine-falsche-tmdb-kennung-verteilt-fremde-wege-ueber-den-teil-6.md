<!-- Fortsetzung von „Eine falsche TMDB-Kennung verteilt fremde Wege über den ganzen Titel“ (Teil 6 von 12), Teil 1: eine-falsche-tmdb-kennung-verteilt-fremde-wege-ueber-den.md -->
### Ein Adressbeleg richtet die Adresse — solange kein zweiter auf der alten steht

Am 28.09.2026 hatte „Mission: Yozakura Family" (182578) in `data/dub-confirmed.yaml` **zwei**
Belege für Disney+, beide `dub: true`, beide vom selben Tag: einen maschinell aus den zwölf
Meldungen der Staffel 2 mit der Adresse aus dem Datensatz (`entity-ac689bea…`), und einen von
Hand mit der richtigen (`entity-0113d236…` — die alte leitet auf die Startseite).

Beabsichtigt war, dass `09-2-linkpruefung.ts` die Adresse umschreibt (`stream.url = check.url`).
`belegFuer()` sucht aber **zuerst nach derselben Adresse** — und die hatte der maschinelle
Beleg. Der Handbeleg kam nie zum Zug, die tote Adresse blieb stumm stehen.

**Die Regel:** Ein Adressbeleg ist eine Korrektur, aber eine Adresse, die einen eigenen Beleg
hat, wird nicht korrigiert. Wer eine Adresse berichtigt, muss den Beleg der alten **ersetzen**,
nicht danebenlegen. `check:handbelege` hätte den Widerspruch nicht gemeldet — beide Aussagen
waren in sich stimmig, nur die Wirkung fehlte. Aufgefallen ist es beim Nachsehen am gebauten
Bestand, nicht durch eine Zusicherung.

### Zwei Sprachkennungen in einer Adresse ergeben eine 404

AniLists `externalLinks` nennen einen Streaming-Dienst in irgendeiner Sprache — „As a
Reincarnated Aristocrat … 3rd Season" kam als `crunchyroll.com/pt-pt/series/GG5H5XQMD/…`.
`germanizeUrl()` setzte die deutsche Kennung davor, ohne die fremde zu entfernen:
`crunchyroll.com/de/pt-pt/series/…` — und die Seite antwortet mit **404**. Am 28.09.2026
stand genau dieser Verweis in der Statusanzeige, und Daniel klickte die Crunchyroll-Pille
darauf: „click auf crunchy-pill in status app führt auf 404".

Der erste Schritt ist deshalb: **alle** führenden Sprachsegmente entfernen
(`(?:[a-z]{2}(?:-[a-z0-9]{2,3})?\/)+`, gedacht für `de`, `de-de`, `es-419`), dann die
deutsche Kennung setzen. Bei Disney+ gab es denselben Fehler schon am 20.08.2026 (vier
Verweise, u. a. `disneyplus.com/de-de/en-gb/series/bleach/…`) — dort entfernte die erste
Fassung aber nur `de-de` und setzte es gleich wieder davor, sodass `de-de/en-gb/…` auch
danach kaputt war. Beide Zweige machen es jetzt gleich, und `check:logic` hält fünf Fälle
fest (fremde Kennung, doppelte Kennung, deutsche Kennung, keine Kennung, Disney+).

**Aufgefallen ist es nicht durch eine Prüfung, sondern durch einen Klick von Daniel.** Die
Verweisprüfung sieht eine Weiterleitung auf die Startseite als HTTP 200 — dieselbe Lücke wie
bei Netflix am 22.08.2026.

### Eine Nichtauskunft löscht keinen Befund

Am 07.09.2026 zweimal hintereinander passiert, und beim zweiten Mal war es
sichtbar: Zwei Aniverse-Adressen waren einzeln als 404 gemessen und im Bestand
eingetragen. Zwanzig Minuten später lief ein Prüflauf, geriet in Amazons Abwehr
und schrieb für beide `unklar`. Die zwei toten Verweise standen danach wieder
auf der Seite.

Der Fehler steckte in einer Zeile, die harmlos aussieht:

```ts
bestand[url] = await pruefe(url)   // überschreibt bedingungslos
```

`unklar` ist aber gerade **kein** Befund — es heißt „uns wurde diesmal nichts
gezeigt". Eine Nichtauskunft ersetzt keine Messung. Der alte Eintrag bleibt
deshalb stehen; nur sein Datum wird nicht erneuert, damit die Adresse fällig
bleibt. Ein echter Befund — 200 mit Produktseite, 404, Regionssperre —
überschreibt weiterhin alles.

**Die allgemeine Form, und sie gilt für jeden Zwischenspeicher mit Befunden:**
Ein Wert, der „weiß nicht" bedeutet, darf nie denselben Platz einnehmen wie
einer, der etwas weiß. Wer beide in dasselbe Feld schreibt, muss beim Schreiben
unterscheiden — sonst frisst die schlechtere Auskunft die bessere, und zwar
lautlos.
