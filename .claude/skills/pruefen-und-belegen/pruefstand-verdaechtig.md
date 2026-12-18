# Der Prüfstand ist so verdächtig wie der Prüfling

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn eine grüne Prüfung als Beleg gilt.*

## Der Prüfstand ist genauso verdächtig wie der Prüfling

Alle Fälle oben handeln von einer falschen **Behauptung**. Es gibt die Umkehrung, und sie ist
tückischer: die **Messung** ist falsch, und man beginnt, funktionierenden Code zu reparieren.

Real am 10.08.2026: Ein selbst gebauter Prüfstand für eine Kipperkennung meldete in **allen**
Richtungsfällen das Gegenteil — nach vorne kippen ergab „Weiter", nach hinten „Richtig". Der
Verdacht fiel auf die App. Tatsächlich lag in meiner eigenen Rotationsmathematik ein
Vorzeichenfehler, und zwar **zweimal hintereinander**, weil ich beim ersten Korrekturversuch nur
die Beschriftungen tauschte statt die Herleitung zu prüfen.

- **Systematisch falsch ≠ sporadisch falsch.** Kippt *jeder* Fall gleichsinnig, ist es fast immer
  ein einzelnes Vorzeichen oder eine vertauschte Achse — und zwar dort, wo zuletzt geschrieben
  wurde. Das ist der Prüfstand, wenn er neu ist, und nicht der Code, der seit Wochen läuft.
- **An etwas ankern, das nicht von mir stammt.** Die Frage „welche Richtung ist positiv" wurde
  erst entschieden, als ich einen Punkt nahm, den die Spezifikation festlegt: flach liegendes
  Gerät, Bildschirm nach oben, Sollwert +9,81. Fünf Zeilen, und die Diskussion war beendet.
  Selbst gebaute Drehmatrizen verlängern sie nur.
- **Vor „der Code ist kaputt" zählen, was überhaupt ankam.** In derselben Sitzung schlug eine
  Messfunktion scheinbar fehl, weil der versteckte Browser-Pane Timer auf ~1 Hz drosselt und
  statt 43 Proben eine ankam. Der Code war richtig, die Umgebung lieferte nicht.
- **Und im Bericht sagen, was dadurch nicht geprüft ist.** Ein Prüfstand, der die Logik abdeckt,
  aber nicht die echte Abtastrate, belegt genau das — nicht mehr.

### Eine grüne Prüfung ist kein Beleg, solange sie nie rot war

Der dritte Fall, und der stillste: Die Prüfung läuft, sie ist grün, und sie sucht an der
falschen Stelle. Nach außen sieht das genauso aus wie „alles in Ordnung".

Real am 24.08.2026 (anime-kalender-de): Eine Prüfung soll melden, wenn ein Datenlauf eine
Datei schreibt, die eine Aufräum-Liste nicht kennt — sonst wird die Arbeit jedes Laufs
weggeworfen. Sie las aber nur `.ts`-Dateien und suchte nur nach einem einzigen Schreibmuster.
**Vier Dateien fielen durch beide Maschen und gingen wochenlang in jedem Lauf verloren.**

Verschärfend kam ein Satz in der Projektdokumentation hinzu: „Die Prüfung fängt das ab." Er
stand da als Tatsache, war aber nie nachgemessen — und genau deshalb hat niemand nachgesehen.
**Ein Satz, der eine Prüfung für zuständig erklärt, ist selbst eine Behauptung.**

Zwei Griffe:

- **Den Wächter einmal absichtlich brechen.** Zeile entfernen, Prüfung laufen lassen: Wird sie
  rot? Zeile zurück: Wird sie grün? Das kostet zwei Minuten und ist der einzige Beleg dafür,
  dass sie überhaupt etwas misst.
- **Fragen, wonach sie *nicht* sucht.** Jede Prüfung hat einen Zuschnitt — Dateiendungen,
  Namensmuster, ein Verzeichnis. Der Zuschnitt gehört in den Kommentar, damit der nächste
  Leser ihn nicht für „alles" hält.

Faustregel: **Bei einem Wächter ist Grün die Vorgabe, nicht das Ergebnis.** Er verdient erst
Vertrauen, wenn man ihn hat rot werden sehen.
