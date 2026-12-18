<!-- Fortsetzung von „„Wo läuft es" — ein Verweis ist keine Sprachangabe“ (Teil 7 von 12), Teil 1: wo-laeuft-es-ein-verweis-ist-keine-sprachangabe.md -->
### Amazon duldet keinen Agenten — die Prüfliste bleibt deshalb Handarbeit

Am 29.08.2026 gemessen, weil die Frage naheliegt: Ließen sich die 161
Prime-Suchadressen nicht einfach automatisch auflösen, statt sie Daniel
vorzulegen?

Die robots.txt beantwortet sie in zwei Zeilen. Der `*`-Block sperrt `/s?k=`
**nicht** — aber darunter stehen **19 namentliche Bot-Blöcke, jeder mit
`Disallow: /`**:

    ClaudeBot, GPTBot, CCBot, PerplexityBot, Google-Extended,
    GoogleAgent-Mariner, GoogleAgent-Shopping, meta-externalagent,
    Bytespider, Scrapy, PetalBot, Devin, omgili, AI2Bot,
    Gemini-Deep-Research, PanguBot, MistralAI-User, Diffbot,
    Sidetrade indexer bot, EtaoSpider

Dazu `/gp/video/api` ausdrücklich — genau der Aufruf, über den die
Folgenliste käme. Damit ist die Sache entschieden, und zwar auf demselben Weg
wie am 24.08.2026: **Die namentlichen Blöcke sagen, ob der Betreiber
automatisiertes Auslesen überhaupt duldet**, und hier sagen sie neunzehnmal
nein. Wo ein Betreiber besondere Vorkehrungen trifft, fehlt der Berufung auf
BGH I ZR 159/10 ihre tragende Voraussetzung.

**Was Daniel in seiner angemeldeten Sitzung tut, ist davon nicht berührt** — er
ist ein Kunde, der eine Seite ansieht, und die Erweiterung liest, was ihm
ohnehin angezeigt wird. Die Trennlinie verläuft zwischen einem Agenten, der
Amazon abruft, und einem Menschen, der dort blättert.

Die praktische Folge steht in `docs/autonomie-plan.md`, Phase 5: Die Prüfliste
wird nicht kürzer, sie wird **billiger je Eintrag**. Jeder Eintrag bringt die
Frage mit und nimmt die Antwort in einem Klick entgegen.

### Zwei Meldungen zu einer Reihe widersprechen sich selten — meist reden sie über verschiedene Staffeln

Am 25.08.2026 stand für „Mahouka Koukou no Rettousei" beides im Bestand: eine Meldung
„Staffel 3, 13 Folgen, **kein Deutsch**" und, Minuten später auf derselben Seite, ein Knopf
mit „🇩🇪 Deutsch · 13 Folgen". Das sah nach einem Fehler in der Erweiterung aus. Es war keiner.

Daniel hat nachgesehen, und die Auflösung ist eine Regel für jede künftige Zuordnung:

- Unsere Listen-Kennung `B0CH5BXKFX` („Raihousha-hen") führt auf Amazons **Staffel 2** — zehn
  von dreizehn Folgen im Prime-Abo, deutscher Ton in einer davon angespielt und bestätigt.
- Die Meldung „Staffel 3, kein Deutsch" gehört zu `B0CWRDZVBY` — der **nächsten** Staffel, die
  über den Crunchyroll-Kanal läuft und nur englischen Ton hat.

**Eine Amazon-Kennung zeigt auf eine Staffel, unsere Titel-Kennung auf einen Anime — und
Amazons Staffelnummer ist keine von beiden.** Wer zwei Angaben zu „derselben Serie"
vergleicht, muss deshalb zuerst prüfen, ob sie dieselbe Staffel meinen. Widersprechen sie sich
danach immer noch, ist es ein echter Widerspruch; vorher ist es eine Verwechslung.

Der praktische Griff dazu: Die **Kennung** vergleichen, nicht den Titel und nicht die Nummer.
Sie ist das Einzige, was Amazon und unser Bestand gemeinsam führen.

### „Wiedergabesprachen“ auf der Titelseite ist die Vereinigung aller Folgen

Daniel am 19.09.2026 im Durchgang: „bei wiedergabesprache steht deutsch selbst wenn nur eine
folge deutsch hat.“ Der Kasten unter „Details“ nennt jede Sprache, die **irgendeine** Folge der
Seite hat. Daraus folgt:

- **Film** (ein Stück): Die Angabe ist ein Beleg, in beide Richtungen.
- **Serie, Deutsch fehlt**: Beleg für „kein Deutsch“ — keine Folge hat es (Edens Zero S2).
- **Serie, Deutsch steht da**: **kein** Beleg für die ganze Staffel. Übernommen wird nur die
  Adresse (`verweise-von-hand.yaml`); das Urteil kommt aus der Meldung der Erweiterung, die
  jede Folge einzeln liest und `dubRanges` schreibt. Air Gear war kurz als ganze Serie
  „deutsch“ gebucht und wurde zurückgenommen.

Beim Kanal-Titel gilt zusätzlich der Abschnitt darunter.

### Amazons Jahres-Badge ist das Veröffentlichungsjahr bei Amazon (12.11.2026, Biene Maja)

Das Badge (2007) nennt das Jahr der Amazon-Veröffentlichung, nicht das Erscheinungsjahr des Titels; Staffeln über die ersten Folgentitel zuordnen.
