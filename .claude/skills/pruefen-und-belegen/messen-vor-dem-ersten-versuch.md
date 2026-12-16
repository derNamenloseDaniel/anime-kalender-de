# Messen kommt vor dem ersten Versuch

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: vor dem ersten Fix, nicht erst vor dem zweiten.*

## Messen kommt vor dem ersten Versuch, nicht erst nach dem zweiten

Weiter oben steht: **beim zweiten Fix am selben Symptom** wird gemessen. Daniel hat die Regel
am 26.08.2026 verschärft: „bevorzuge immer diagnose /wissens basierte entwicklung, weniger
raten, mehr leicht erfahrbare infos einholen, bevor man mühselig hin und her experimentiert."

**Die Prüffrage steht damit vor der ersten Zeile Code:** *Ist die Information leicht zu
bekommen — und wie lange dauert es, sie zu holen?* Wo die Antwort „ein Aufruf", „ein Blick in
die Antwort", „ein Skript für Daniel" lautet, wird nicht gebaut, sondern gemessen.

**Was das an einem Tag gekostet hat** (26.08.2026, Netflix-Durchlauf in der Erweiterung):

| Vermutung | Ergebnis |
|---|---|
| Folgen am festen Pfad `data.videos.episodes.edges` | griff nicht — 32 Antworten liefen durch |
| dann: jeder Knoten mit Nummer und großer Kennung | zu viel — fremde Serien im Player, 42 falsche Meldungen |
| dann: an die Adresse binden | half nicht — die Startseite lädt im Hintergrund weiter |
| **eine Diagnose, die zeigt, was ankommt** | **in einem Durchgang geklärt: nur `data.videos` zählt** |

Dreimal gebaut, dreimal zurückgebaut, dazu 42 Meldungen aufräumen. Die Diagnose, die es löste,
war in fünf Minuten geschrieben.

**Und es geht nicht um Vorsicht, sondern um Reihenfolge.** Eine Messung ist kein Umweg vor der
Arbeit — sie ist der erste Arbeitsschritt. Wer sie überspringt, baut auf einer Annahme, und
jede spätere Änderung baut auf derselben.

**Zwei Griffe, die fast immer reichen:**

- **Die eigene Software fragen, statt über sie nachzudenken.** Ein Zähler auf `window`, eine
  Zeile `console.table`, ein Feld mehr in der Antwort — alles davon kostet Minuten und
  beantwortet Fragen, die sonst durch Ausprobieren beantwortet werden.
- **Die Wirklichkeit einmal ansehen, statt sie zu rekonstruieren.** Beim Netflix-Nachladen
  fehlte genau ein Stück: wie der zweite Block angefordert wird. Statt `after`, `offset` und
  `count` durchzuprobieren, schneidet die Erweiterung die Anfrage mit — ein Aufklappen von
  Hand, und die Antwort steht da.
