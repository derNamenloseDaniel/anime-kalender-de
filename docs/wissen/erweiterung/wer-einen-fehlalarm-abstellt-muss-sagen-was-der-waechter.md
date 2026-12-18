## Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll

Am 09.09.2026 stand auf frisch geladenen Seiten mit **einer** Staffel die
Warnung „Staffel gewechselt". Ursache: `quelltextVeraltet()` verglich Titel und
Kennung, und bei Sammelseiten (Digimon Tamers, Death Note Relight) weicht die
`titleID` legitim von der Adress-Kennung ab. Der Fix war eine Zeile:

```js
if (kennungImQuelltextBekannt()) return false   // steht die Adress-Kennung im Quelltext?
```

Am 10.09.2026 meldete Daniel eine Bildschirmaufnahme: Nach dem Wechsel auf
Staffel 2 stand der Melde-Knopf **vier Sekunden** scharf, während die Kopfzeile
noch die alte Kennung nannte. Dieselbe Zeile war die Ursache — **beim
Staffelwechsel steht die neue Kennung immer im alten Quelltext**, nämlich im
Staffelwähler. Der Freibrief gegen den Fehlalarm deckte genau den Alarm zu, für
den es den Wächter gibt.

**Die allgemeine Form:** Ein Wächter schlägt in zwei Lagen an, einer echten und
einer falschen. Wer die falsche abstellt, formuliert dabei eine Bedingung — und
die trifft fast immer auch einen Teil der echten. Prüffrage vor jedem
`return false`, das einen Alarm unterdrückt:

> **Nenne die Lage, in der der Wächter weiterhin anschlagen soll — und rechne
> die neue Bedingung an ihr durch.** Kommt „schlägt nicht mehr an" heraus, ist
> der Wächter tot, nicht geheilt.

Hier hätte die Rechnung dreißig Sekunden gedauert: Der Wächter soll den
Seitenwechsel fangen. Beim Seitenwechsel steht die neue Kennung im
Staffelwähler. Also schlägt er nicht mehr an.

**Die Unterscheidung, die trägt, lag außerhalb des Quelltexts.** Eine
Sammelseite trägt eine `titleID`, die **nie** in der Adresse stand; nach einem
Staffelwechsel trägt der Quelltext die Kennung, die dort **gerade noch** stand.
Wer sich die früheren Adress-Kennungen merkt, trennt beide Fälle sauber —
gemessen an denselben Seiten, an denen zuvor beide Fassungen falsch lagen.

### Netflix leitet auf die Reihe um — und das ist meistens richtig

„Pokémon: Blauer Himmel in der Ferne!" liegt bei uns unter `81670593`; ein Klick
dort landet auf `81706101`, „Pokémon: Ultimative Reisen: Die Serie". Das sah nach
einem falschen Titel aus und war keiner: Der Titel ist **Folge 46a** und wird
international als Abschluss der 25. Staffel geführt; genau diese Teilstaffel
nennt Netflix im deutschsprachigen Raum so (nachgeschlagen 30.08.2026 bei
fernsehserien.de und PokéWiki, japanische Erstausstrahlung 23.12.2022, deutsche
Fassung 09.10.2023).

**Ein Namensvergleich kann das nicht entscheiden.** Die Namen sind verschieden,
und bei einer Folge innerhalb einer Reihe ist das der Normalfall. Dieselbe Lücke
war bei Disney+ schon aufgefallen (siehe oben, 26.08.2026), dort mit demselben
Griff gelöst: Wer aus der Prüfliste öffnet, hinterlegt, welcher Titel gemeint
war, und die Zielseite erbt ihn.

Zwei Riegel halten das eng:

- **Eine Minute, nicht fünf**, und nur bei einer *anderen* Kennung. Eine
  Weiterleitung passiert im selben Atemzug wie der Klick; was danach selbst
  angesteuert wird, ist keine.
- **Kein Durchlauf auf einer geerbten Seite.** Der Auftrag meint eine Folge, die
  Reihe hat 54 — ein Durchlauf wäre dreiundfünfzigmal Arbeit und
  dreiundfünfzig Meldungen unter einer Adresse, die eine einzige meint. Dort
  bleibt es bei der Handmeldung.
