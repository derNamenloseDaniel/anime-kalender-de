<!-- Fortsetzung von „Einleitung (Fortsetzung)“ (Teil 6 von 14), Teil 1: einleitung-fortsetzung.md -->
### Ein `let` weiter unten ist kein `undefined`, sondern ein Absturz

Am 25.08.2026 meldete Daniel: „dialog öffnet sich nicht auf amazon.de". Das Fehlerbild aus
`chrome://extensions`:

```
Uncaught ReferenceError: Cannot access 'listenId' before initialization
amazon.js:1286 (anonymous function)
```

`listenSignatur()` liest `listenId` rund 300 Zeilen **vor** dessen `let`. Beides steht im
selben Scope, und ein `let` hebt den Namen zwar hoch, aber nicht den Wert: Jeder Zugriff
davor wirft, statt `undefined` zu liefern.

**Aufgefallen ist es erst nach Monaten, und der Grund dafür ist die eigentliche Lehre.** Der
Fehler tritt nur auf Seiten auf, deren Adresse **keine Kennung** trägt. Gemessen am Stand
vor dem Fix, mit demselben Klick auf drei Adressen:

| Adresse | Klick auf den Übersichts-Knopf |
|---|---|
| `/` | **Fehler** — Cannot access 'listenId' |
| `/gp/video/storefront` | **Fehler** — dito |
| `/dp/B0DJYJBNWF` | ok |

Auf einer Titelseite setzt der Ablauf den Wert, bevor jemand die Liste öffnet. **Und alle
43 Zusicherungen starteten mit genau dieser dritten Adresse** — die Prüfung deckte den
Normalfall vollständig ab und den Fehlerfall gar nicht.

Zwei Folgen für jede künftige Prüfung:

1. **Wo eine Erweiterung überall läuft, gehört in die Zusicherungen.** Das Manifest sagt
   `https://www.amazon.de/*` — das ist die Startseite, der Shop und jede Videoseite. Wer nur
   die interessanteste davon prüft, prüft die Seite, auf der ohnehin niemand klickt.
2. **Ein sichtbarer Knopf beweist nicht, dass das Skript durchgelaufen ist.** Er entsteht vor
   der Absturzstelle. Was danach kommt — Zahl aktualisieren, Liste öffnen — läuft nicht mehr,
   und die Zahl auf dem Knopf bleibt stehen, wie sie beim Aufbau gerade war. Das sieht aus
   wie ein veralteter Wert und ist ein toter Ablauf.

Nachprüfbar mit `node tools/amazon-startseite-pruefen.cjs` — es lädt `amazon.js` in einem
Sandkasten, einmal je Adresse, und klickt.

### Ein Titelwechsel sieht aus wie ein richtiger Befund — die Kennung entlarvt ihn

Am 25.08.2026 meldete die Erweiterung für **„My Isekai Life"** neun Tonspuren
einschließlich Deutsch, und der Knopf war grün. Daniel: „button war grün, aber titel
hat keine deutsche sprachausgabe."

Die Meldung trug zwei Kennungen, und darin steckt der ganze Fall:

```
url:      .../gp/video/detail/0RNU3R7XQ7HDN1EOCZRAFD5R5R
notiz:    „Amazon-Seite B0FMNQMXXG"
sprachen: Deutsch, English, Español ×2, Français, Italiano, Português, ไทย, 日本語
```

Beide nachgemessen, ohne Anmeldung:

| Kennung | Titel | Zugang | `audioTracks` je Folge |
|---|---|---|---|
| `0RNU3R7XQ7HDN1EOCZRAFD5R5R` | My Isekai Life | `animedigitalde` (ADN-Kanal) | `["日本語"]`, 12×12 |
| `B0FMNQMXXG` | Ein Stern, heller als die Sonne | `Prime`, `FVOD` | die neun Sprachen, 13× |

Der zweite Titel war Daniels **vorige** Meldung — abgeschickt vier Sekunden früher.
Die Adresse war schon gewandert, der Quelltext noch nicht.

**Keiner der drei vorhandenen Prüfsteine konnte greifen**, und das ist der Kern:
Die Staffelnummer war in beiden Fällen dieselbe, die Folgenzahl **beide Male 12**,
und ohne gezielt geholten Block (`frischeStaffel === null`) fiel der Kennungsvergleich
ganz aus — bewusst, damit Sammelseiten funktionieren. Drei Wächter, drei blinde Flecken
am selben Punkt.

**Was trägt, ist eine andere Frage als die bisherige.** Bisher wurde gefragt: *Nennt der
Quelltext dieselbe Kennung wie die Adresse?* Darauf antwortet eine echte Seite regelmäßig
mit Nein, ohne dass etwas kaputt ist — Digimon Tamers liegt unter der Adresse
`B0CQ4VL364` und trägt im Quelltext die `titleID` `B0CKPCSHMC`. Die tragfähige Frage
lautet stattdessen: **Kennt der Quelltext die Kennung aus der Adresse überhaupt?**

An sechs Seitenabrufen gemessen:

| | Treffer |
|---|---|
| eigene Kennung im eigenen Quelltext | 11× bis 119× |
| fremde Kennung im Quelltext | **0×** |
| Digimon: Adress-Kennung neben fremder `titleID` | 11× (die `titleID` 79×) |
| GOSICK Staffel 1: Kennung der **zweiten** Staffel | 3× |

Die letzten beiden Zeilen sind die eigentliche Gegenprobe: Ein *Staffel*wechsel und eine
Seite mit zwei Ausgaben laufen nicht hinein, ein *Titel*wechsel schon. Null Treffer heißt
deshalb eindeutig: Der Quelltext gehört zu einem anderen Titel.

**Und die allgemeine Lehre steht über dem Einzelfall:** Ein Wächter, der zwei Dinge auf
Gleichheit prüft, scheitert an jedem Fall, in dem Ungleichheit erlaubt ist — und die
Ausnahme, die man dafür einbaut, ist genau das Loch. Die Frage nach **Zugehörigkeit**
(kommt es vor?) trägt, wo die Frage nach **Gleichheit** (ist es dasselbe?) eine Ausnahme
braucht.
