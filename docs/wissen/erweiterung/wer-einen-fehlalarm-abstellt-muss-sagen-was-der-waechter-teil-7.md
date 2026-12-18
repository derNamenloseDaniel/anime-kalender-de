<!-- Fortsetzung von „Wer einen Fehlalarm abstellt, muss sagen, was der Wächter noch fangen soll“ (Teil 7 von 10), Teil 1: wer-einen-fehlalarm-abstellt-muss-sagen-was-der-waechter.md -->
### Netflix leitet im Browser um, nicht per HTTP

Am 30.08.2026 versucht, die Weiterleitung von `81670593` („Pokémon: Blauer
Himmel in der Ferne!") auf `81706101` („Ultimative Reisen") selbst zu finden —
ein `fetch` auf `/title/<id>` mit `redirect: 'follow'`. Gemessen:

    Status: 200
    Ziel:   https://www.netflix.com/de-en/unsupportedbrowser
    Redirects: 2

**Netflix leitet nicht auf den Zieltitel um.** Die Zuordnung entsteht erst im
Browser, im JavaScript der Anwendung — derselbe Befund wie beim Player-Manifest
und bei der Folgenliste: Was Netflix im Client entscheidet, ist von außen nicht
zu lesen.

Damit bleibt der **Klick aus der Prüfliste** der einzige Weg, eine Weiterleitung
zu erkennen. Er wird seit 4.0.3 dauerhaft gemerkt (`netflixWeiterleitungen`),
also genügt er einmal je Titel; ein Reload danach ändert nichts mehr.

### Ein Wert, der weiterreicht, muss überall dieselbe Quelle haben

Am 31.08.2026 zeigte die Prüfliste für Death Note weiter „E31" als offen,
obwohl die Meldung um 22:35 angekommen war. Zwei Zeilen auseinander stand in
`durchlaufMelden`:

```
staffel: stand.staffel ?? DURCHLAUF.staffel ?? null,   ← in die Meldung
await merkeErledigt(gemeinteReihe(), null, folge.nummer)   ← in den Vermerk
```

Die Meldung bekam die Staffel, der lokale Vermerk nicht. `merkeErledigt`
leitet sie dann aus „genau eine offene Staffel" ab und **steigt bei jedem
Titel mit mehreren aus** — bei Death Note (drei) ohne ein Wort.

Dieselbe Verwechslung eine Funktion weiter, mit teurerer Folge: `randMelden`
stempelte **alle** Folgen einer Randprobe mit der Staffel der einen
gemessenen. `befund` ist die Messung *einer* Folge; ihre Staffel gilt nicht
für die übrigen. Bei Dorohedoro landeten 1, 12 und 13 in Staffel 1 und der
Rest in Staffel 2 — die Reihenfolge, in der der Player sie meldete, nicht die
des Anbieters.

**Der Schaden war im Bestand angekommen**, und zwar so, dass er richtig
aussah: `dub: true` stimmte überall, nur die Bereiche waren falsch. Gemessen
über alle Netflix-Meldungen (Kriterium: lückenlose Folgenspanne über die ganze
Reihe, mindestens acht Punkte, Staffelnummer nicht monoton) waren es fünf
Reihen — Death Note stand mit „2–36" im Datensatz, obwohl 1 bis 37 gemeldet
waren, Carole & Tuesday mit „2–11" bei 24 Folgen.

**Repariert wird so etwas, indem man die falsche Angabe wegnimmt, nicht indem
man sie berichtigt:** Die 132 Meldungen haben ihre Staffelnummer verloren und
stehen wieder als offen. Ohne sie ordnet `ordneMeldungZu` über die
Folgennummer zu, und das ist bei durchlaufender Zählung genau richtig. Eine
Staffelnummer, die aus einer Verwechslung stammt, von Hand zu korrigieren
hieße, dieselbe Vermutung noch einmal anzustellen.

**Die allgemeine Form:** Wo ein Wert an zwei Empfänger geht, gehört er in
**eine** Variable über beiden. Zwei Ausdrücke, die dasselbe meinen sollen,
laufen auseinander — hier reichte dafür, dass der eine drei Zeilen später
geschrieben wurde als der andere.

### Der Sandkasten fängt, was die Textprüfung nicht sehen kann

Am 01.09.2026 lief zum vierten Mal in einer Woche derselbe Absturz: Ein `let`
im Modulscope wurde vor seiner Deklaration gelesen, diesmal
`wiedervorlageBeantwortet`. Die statische Zusicherung dafür
(`amazon-folgenzahl.test.cjs`) meldete grün.

**Der Grund ist eine Lücke, die sich nicht schließen lässt.** Sie sucht
`name.` — die Nutzung als Objekt. Hier stand aber eine reine **Zuweisung**:

```
wiedervorlageBeantwortet = x?.amazonWiedervorlage ?? {}
```

Der Versuch, auch Zuweisungen zu zählen, erzeugte sofort vier Fehlalarme
(`id`, `listenId`, `eintrag`, `letzterStand`) — alle stehen in Funktionskörpern
und laufen erst später, sind also harmlos. Textlich ist das nicht zu trennen:
Dieselbe Zeile ist ein Absturz oder harmlos, je nachdem, **wann** ihr Block
läuft. Die Schärfung wurde deshalb zurückgenommen; eine Prüfung, die
zuverlässig zu Unrecht rot wird, ist schlimmer als keine.

**Gefangen hat es `tools/amazon-startseite-pruefen.cjs`** — der Sandkasten, der
`amazon.js` wirklich lädt. Sechs Zusicherungen der Übersicht wurden rot, mit der
Meldung im Klartext.

**Die Lehre über dem Einzelfall:** Für Fehler, die von der Ausführungsreihenfolge
abhängen, ist das Ausführen die Prüfung — nicht das Lesen. Die statische
Zusicherung bleibt trotzdem: Sie fängt die Fälle, die der Sandkasten nur auf
einer Seite sieht, die er gerade nicht nachstellt.
