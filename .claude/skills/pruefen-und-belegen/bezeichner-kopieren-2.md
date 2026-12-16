# Bezeichner werden kopiert, nie geschrieben (2)

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Mustern aus wenigen Datenpunkten und Beispielen.*

*Fortsetzung eines Abschnitts aus der alten SKILL.md.*

### Zwei Datenpunkte sind kein Muster — besonders nicht, wenn einer falsch gelesen ist

Am 23.08.2026, direkt nach den Fällen oben: Aus zwei Beobachtungen zur Folgenzahl derselben
Quelle — KONOSUBA „33 statt 35" und Pokémon Concierge „8 statt 10" — wurde der Satz „die
Sprachaussage stimmt durchweg, **die Folgenzahlen sind systematisch zu niedrig**".

Beides war falsch, und zwar aus zwei verschiedenen Gründen:

- **Pokémon Concierge:** Lesefehler auf meiner Seite. Daniel: „8, es sind 8 folgen" — die
  Quelle hatte recht.
- **KONOSUBA:** Die Differenz 33 zu 35 war real, aber kein Fehler. Daniel: „konosuba extra
  folgen sind ova". Die Quelle zählt OVAs nicht als reguläre Folgen, wir schon. Zwei
  Definitionen, keine falsche Zahl.

Es blieb also **kein einziger** valider Datenpunkt übrig — behauptet worden war ein
„systematisches" Verhalten. Der zweite Fall zeigt dabei die feinere Falle: **Eine Abweichung
ist noch kein Fehler.** Bevor aus „andere Zahl" ein „falsche Zahl" wird, gehört die Frage
dazwischen, ob beide Seiten dasselbe zählen — Staffeln, Specials, OVAs, Doppelfolgen,
Regionalfassungen.

**Warnwörter im eigenen Text:** „systematisch", „durchweg", „immer", „grundsätzlich", „neigt
dazu", „tendenziell". Steht eines davon in einem Satz über eine Quelle, gehört die Frage
daneben: *Auf wie vielen geprüften Fällen steht das — und habe ich jeden davon richtig
gelesen?* Unter drei unabhängigen Fällen wird formuliert, was beobachtet wurde: „bei KONOSUBA
zählt die Quelle 33, real sind es 35."

Das ist keine Formulierungsfrage. Ein behauptetes Muster wandert in eine Notiz, aus der Notiz
in eine Entscheidung — und korrigiert wird es nur, wenn zufällig jemand denselben Fall noch
einmal ansieht.

### Der zweite Weg hinein: einen echten Bezeichner „verbessern" wollen

Nicht nur die leere Hülle wird gefüllt — **auch ein vorhandener Bezeichner wird ergänzt,
normalisiert oder zurechtgerückt, wenn er ungewohnt aussieht.** Das fühlt sich nicht nach
Erfinden an, sondern nach Sorgfalt. Es ist trotzdem Erfinden.

Am 23.08.2026, wenige Minuten nach dem Fall oben und mit der frisch geschriebenen Regel im
Kontext: Im Datensatz stand `http://netflix.com/pokemonconcierge`. Die Form wirkte unfertig —
alle anderen Netflix-Adressen lauten `netflix.com/title/<Zahl>`. Also wurde sie „vereinheitlicht"
und eine Titel-Nummer dazugeschrieben, die es nicht gab. Daniel: „Link 404 (führt auf homepage)".

**Regel ohne Ausnahme: Ein Bezeichner wird unverändert weitergereicht, so wie er in den Daten
steht.** Sieht er falsch aus, ist das eine Beobachtung, die man mitteilt — kein Auftrag, ihn zu
reparieren:

> „Im Datensatz steht `http://netflix.com/pokemonconcierge` — eine ungewöhnliche Form, die
> übrigen Netflix-Verweise nutzen `/title/<Zahl>`. Ob sie noch funktioniert, ist ungeprüft."

Das ist die brauchbare Auskunft. Eine geglättete Adresse ist keine.

**Warum gerade dieser Fall so leicht durchrutscht:** Beim Füllen einer leeren Hülle gibt es
wenigstens den Moment, in dem nichts da ist. Beim Verbessern ist etwas da — die Handlung fühlt
sich wie Pflege an, und die Prüffrage „steht das wörtlich in einer Ausgabe?" wird gar nicht
erst gestellt, weil man ja *etwas* gesehen hat. **Sie gilt für den ausgegebenen Wert, nicht für
den, von dem er abgeleitet wurde.**

### Und wenn ein Beispiel gebraucht wird

Wer einen Beispiel-Datensatz vorlegen will, **holt ihn aus den Daten**, statt sich einen
auszudenken, der gut passen würde. Der Unterschied ist nicht Bequemlichkeit, sondern
Wahrheitsgehalt: Ein selbst gewählter Titel ohne Abfrage hat keine Adresse — er hat nur eine,
die ich mir dazu vorstelle.

Ist ein Bezeichner nicht auffindbar, wird **das** gesagt: „für diesen Titel liegt keine Adresse
im Datensatz". Das ist eine brauchbare Auskunft. Eine erfundene ist keine.
