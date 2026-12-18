### Amazon: die Folgenliste kommt seitenweise, und die Seite verrät ihre eigenen Zugänge

Prime Video zeigt lange Staffeln in Abschnitten („Folgen 1–24", „25–48", „49–51"). **Im
Quelltext steht immer nur der gewählte Abschnitt** — wer ihn als Staffel liest, hält 24 von 51
Folgen für das Ganze. Genau das tat die erste Fassung der Erweiterung (Daniel, 23.08.2026, mit
Bild: „aber warum steht beim button 27? auf der seite gibt es ein dropdown für folge 1-24").

Nachgeladen wird über `/gp/video/api/getDetailWidgets?titleID=<ASIN>&widgets=[…]`. Die Antwort
ist gültiges JSON und trägt neben dem Abschnitt **die Zugänge zu allen übrigen**:

```
widgets.episodeList.episodeCount                     → 51
widgets.episodeList.episodes[].detail.audioTracks    → ["Deutsch"]
widgets.episodeList.episodes[].detail.episodeNumber  → 25 … 48
widgets.episodeList.actions.episodePages[].token     → alle drei Abschnitte
```

Drei Dinge, die man beim Weiterbauen braucht:

- **Geparst, nicht abgetastet.** Die erste Fassung suchte per Muster ein `episodeNumber`
  innerhalb von 240 Zeichen hinter `audioTracks`. Gemessen sind es 217 — es ging gut, mit 23
  Zeichen Luft, und nur weil `contributors.cast` bei dieser Serie leer ist. Ein Abstand, der
  vom Inhalt eines Nachbarfelds abhängt, ist keine Regel, sondern ein Zufall mit Frist.
- **`episodeCount` schlägt die Zahl im Seitengerüst.** Die dort steht für die gerade gewählte
  Staffel; die Nachlade-Antwort meint die Folgenliste, um die es geht.
- **Aus einem Ausschnitt entsteht nie ein Nein.** „Deutsch gefunden" bleibt wahr, auch bei 24
  von 51 Folgen. „Kein Deutsch" wäre eine Aussage über die ganze Staffel, gestützt auf die
  Hälfte — dieselbe Asymmetrie, die dieses Projekt an fremden Quellen bemängelt.

**Die erste Fundstelle eines Feldnamens ist fast nie die richtige.** `titleID` steht im
Quelltext der Digimon-Seite **220-mal** — 1,6 MB, Empfehlungsleisten, Verfolgungsmarken, leere
Vorlagen. Eine Fassung, die `indexOf` nimmt und beim Misserfolg aufgibt, scheitert an der
falschen Stelle und sieht die richtige nie; genau daran blieb der Knopf zweimal bei „24 von
51" stehen. Gesucht wird über **alle** Fundstellen, bis eine einen brauchbaren Wert trägt.

**Und was direkt daneben steht, gehört nicht dazu.** Hinter `episodePages` führt Amazon
dieselben Abschnitte ein zweites Mal als `pagination` („Vorherige Seite", „Nächste Seite") —
unter **eigenen Tokens**. Ein Ausschnitt fester Länge fängt beide, und der Leser holte einen
Abschnitt doppelt: 267 KB umsonst je Seitenaufruf. Geschnitten wird deshalb über die Klammern
des Arrays, nicht über eine Zeichenzahl und nicht über das Stichwort dahinter.

**Die Erweiterung holt die übrigen Abschnitte selbst**, mit den mitgelieferten Tokens, in
Daniels angemeldeter Sitzung, 400 ms auseinander, höchstens 25 Stück. Das ist Zeichen für
Zeichen der Abruf, den ein Klick aufs Auswahlfeld auslöst — keine Suche, kein Durchlauf, keine
zweite Serie. Wo die Grenze greift oder ein Abruf fehlschlägt, bleibt die Zahl unvollständig,
und der Knopf sagt es.

**Und eine Prime-Kennung hat nicht immer zehn Zeichen.** Sieben Muster in der Erweiterung
suchten sie als `[A-Z0-9]{10}` — die Länge einer ASIN. Prime Video führt daneben **GTIs mit 26
Zeichen**, und das Muster schnitt sie ab: Aus `0J16B1NAB82TO0O5A5Q8TLG1VP` wurde
`0J16B1NAB8`. Der Abgleich zwischen Adresse und Quelltext scheiterte damit zwangsläufig, die
Tonspuren wurden gar nicht erst gelesen, und der Knopf blieb auf „Tonspuren noch nicht geladen"
stehen — bei „Babylon" wie bei „Akame ga Kill" (25.08.2026).

**Aufgefallen ist es nur durch eine Messung in Daniels Sitzung**, und das ist die eigentliche
Lehre: Von außen sah es aus, als fehlten die Daten. Tatsächlich lagen 15 Tonspurangaben mit
Deutsch auf der Seite, und die Paarung fand 12 Folgen — gelesen wurden sie nie, weil ein
Wächter davor die Seite für die falsche hielt. Ein Befund „nichts gefunden" beantwortet die
Frage nicht, **ob überhaupt gesucht wurde**.

Der Feldabstand aus derselben Messung gehört dazu: Zwischen `audioTracks` und der zugehörigen
`episodeNumber` lagen **33.651 Zeichen**. Jede feste Abstandsgrenze im Muster wäre daran
gescheitert; gepaart wird deshalb über die Reihenfolge — zur Tonspurangabe gehört die nächste
Folgennummer dahinter, solange vorher keine weitere Tonspurangabe kommt.

