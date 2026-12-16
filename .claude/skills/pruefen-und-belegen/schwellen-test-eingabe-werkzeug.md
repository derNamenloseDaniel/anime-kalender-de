# Daraus folgt: Schwellen, Testeingaben, Werkzeug für später

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bei Schwellenwerten und Tests mit eigener Eingabe.*

## Was daraus folgt

Der Aufwand einer Prüfung ist fast immer kleiner als der Schaden einer falschen Behauptung —
und **um Größenordnungen** kleiner als der einer falschen Behauptung, auf der weitergebaut
wurde. Vier der fünf Fälle oben wären ohne Prüfung in ein Produkt gewandert, das Nutzern
Termine verspricht.

Das Prüfergebnis wird anschließend dauerhaft festgehalten, nicht nur berichtet — siehe die
Boot-Regel „Recherche-Ergebnisse gehören ins Projekt, nicht in den Chat" und den Skill
`erkenntnisse-festhalten`.

## Eine Schwelle wird an der ganzen Quelle gemessen

Am 13.10.2026 maß ein Bauer die Verteilung der „Im Angebot seit“-Tage nur an den 109
Titeln, die sein Code schon ausgewählt hatte. Den Erfassungstag mit 234 Titeln fand erst
die zweite Runde über das ganze Archiv. Eine Schwelle oder ein Sonderfall wird an der
Gesamtheit der Quelle gemessen, nie an der vorgefilterten Teilmenge.

## Ein Test mit anderer Eingabe als die Wirklichkeit prüft nichts

Am 25.08.2026 waren 209 Zusicherungen grün, während Daniels erster echter Klick
falsch meldete. Der Grund steckte in der Eingabe: Die Tests fütterten die
Erweiterung über den **Seiten-Quelltext**, die Wirklichkeit liefert die Daten
über eine **JSON-Antwort**. Beide Wege existierten im Code, nur einer wurde
geprüft — und es war der falsche.

Daniels Urteil: „genau deshalb hab ich vorhin gesagt an einem beispiel
durchtesten, auf herz und niere, aber nein du hast nur das skript drüber laufen
lassen, ein dry run gemacht und abgestempelt, statt es ordentlich in prüfliste
aufzunehmen und den echten weg durchzugehen."

**Die Prüffrage vor jeder Zusicherung mit Attrappe:** *Kommt die Eingabe auf
demselben Weg herein wie im Betrieb — oder auf einem, den ich für gleichwertig
halte?* „Gleichwertig" ist die Falle: Zwei Wege, die dasselbe Ergebnis liefern
**sollten**, sind genau dann verschieden, wenn einer kaputt ist.

Konkret heißt das:

- **Die Attrappe bildet den Transportweg nach, nicht nur die Nutzlast.** Kommen
  die Daten als Ereignis, wird das Ereignis ausgelöst — nicht ein Feld gesetzt,
  aus dem der Code sie auch lesen könnte.
- **Ein Weg, der abgeschafft wird, wird auch im Test abgeschafft.** Bleibt er in
  den Zusicherungen stehen, prüfen sie Verhalten, das es nicht mehr geben soll,
  und werden grün, während der echte Weg schweigt.
- **Nach dem Umbau geht ein echter Durchlauf durch die ganze Kette** — der Titel
  auf die Prüfliste, der Klick von Hand, der Blick in das, was wirklich
  angekommen ist. Ein grüner Testlauf ersetzt ihn nicht; er sagt nur, dass die
  geprüfte Annahme hält.

### Ein Werkzeug für später wird beim Anlegen gefahren (17.10.2026)

`mit-lauf-token.mjs` wurde geschrieben, im Werkzeugkasten eingetragen und als fertig gemeldet —
gefahren wurde es nie, weil der echte Lauf erst nach einer Freigabe kommen sollte. Es fand das
Token nicht; erst ein Prüfer stieß zufällig darauf. **Ein Werkzeug, dessen echter Lauf später
oder gesperrt ist, bekommt beim Anlegen einen harmlosen Selbsttest-Befehl (findet es seine
Eingaben, ohne zu wirken) und wird damit sofort gefahren; „eingetragen“ erst nach grünem
Selbsttest.**
