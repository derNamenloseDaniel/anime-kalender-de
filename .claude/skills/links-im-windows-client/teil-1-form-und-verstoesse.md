# Dateilinks im Claude-Windows-Client — Die eine Form, Verstöße, repo-relativ

Teil 1 von 4 des Skills `links-im-windows-client`; Einstieg: [SKILL.md](SKILL.md).

# Dateilinks im Claude-Windows-Client

Es gibt genau **eine** verlässliche Form (geprüft 08.08.2026, Stand des Windows-Clients):

```
[status.md](file:///C:/code/ai/mein%20projekt/status.md)
```

Also: `[Text](…)` + `file:///` + **absoluter** Pfad + Schrägstriche + `%20` für Leerzeichen.

## Der Client sagt ausdrücklich das Gegenteil — und er hat unrecht

Im System-Prompt des Windows-Clients steht wörtlich: *"format them as markdown links … Use the
path relative to the working directory as the href."* Diese Anweisung steht **jedes Mal** da,
sie klingt verbindlich, und sie ist falsch für dieses Werkzeug.

**Zweimal befolgt, zweimal gerügt** — 21.08.2026 und wieder 24.08.2026 (Daniel: "die im todo
footer verlinkten files sind wieder nicht anklickbar"). Beim zweiten Mal waren es sechs Links
in einem Footer, alle tot.

Der Grund, warum das so leicht passiert: Die Client-Anweisung steht im selben Kontext wie diese
Regel und wirkt wie die speziellere. Sie ist es nicht — sie ist die allgemeine Voreinstellung
für alle Clients, diese Regel ist die gemessene Wahrheit über **diesen**.

**Prüfgriff vor jedem Absenden:** Steht in der Antwort ein Link auf eine lokale Datei, muss er
mit `file:///C:/` beginnen. Ein Link, der mit einem Buchstaben oder Punkt anfängt, ist tot.
Das gilt besonders für Verweise auf Aufgabenlisten: Sie landen fast automatisch in Antworten, und
dort fällt es Daniel zuerst auf.

## Ein eingebettetes Bild ist derselbe Fall — dritter Verstoß

Am 12.09.2026 stand in einer Antwort `![Jaadugar mit Uhrzeit](docs/panel-190569-dunkel.png)`,
und Daniel fragte: „warum lässt sich der jaadugar mit uhrzeit link nicht öffnen?"

Die Regel darüber war bekannt und wurde trotzdem verletzt, weil die
**Schreibweise anders aussieht**: Ein `![…]` fühlt sich an wie eine Einbettung,
nicht wie ein Link — und für eine Einbettung scheint ein kurzer Pfad zu
genügen. Er genügt nicht. Der Client behandelt beide gleich, und ein relativer
Pfad zeigt in beiden Fällen ins Leere.

**Für lokale Bilder gilt deshalb dasselbe wie für jede andere Datei:**

```
[Jaadugar-Panel mit Uhrzeit](file:///C:/code/ai/anime-kalender-de/docs/panel-190569-dunkel.png)
```

**Und zwar als Link, nicht als Einbettung.** Ein `![…]` mit `file:///` zeigt im
Client ohnehin kein Bild an; was ankommt, ist ein toter Alt-Text. Wer Daniel ein
erzeugtes Bild zeigen will, verlinkt es — dann öffnet ein Klick es in seinem
Bildbetrachter.

**Prüfgriff, erweitert:** Vor dem Absenden nach `](` suchen. Jede Fundstelle,
die danach nicht `http` oder `file:///C:/` liest, ist tot — Ausrufezeichen davor
oder nicht.

## Repo-relativ ist nicht arbeitsverzeichnis-relativ

Der Client löst einen relativen Pfad gegen **sein** Arbeitsverzeichnis auf, und das ist bei
Daniel `C:\code\ai` — nicht der Repo-Ordner, in dem gerade gearbeitet wird.

Real am 21.08.2026: Im Footer stand `data/dub-batches.md` für eine Datei in
`C:\code\ai\anime-kalender-de\data\`. Der Klick suchte sie unter `C:\code\ai\data\` und
scheiterte mit „Diese Datei konnte nicht gelesen werden … oder sie befindet sich außerhalb
des Arbeitsverzeichnisses". Die Datei existierte, war committet und lag richtig — nur eine
Ordnerebene tiefer, als der Pfad behauptete.

Das ist die Falle hinter der Regel „keine relativen Pfade": Sie sieht nach einem
Darstellungsproblem aus, ist aber ein Auflösungsproblem, und es trifft **jedes Projekt in
einem Unterordner** von `C:\code\ai`. Wer einen Pfad aus einem `git`-Befehl oder einer
Fehlermeldung übernimmt, hat ihn repo-relativ vor sich — und genau der ist hier falsch.

Also weiterhin: absolute `file:///`-Form, immer. Sie ist gegen dieses Problem immun, weil sie
kein Arbeitsverzeichnis braucht.
