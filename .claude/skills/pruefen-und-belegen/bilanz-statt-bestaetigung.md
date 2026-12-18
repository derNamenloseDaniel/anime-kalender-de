# Bilanz statt Bestätigung

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: bevor eine Freigabe erteilt wird.*

## Bilanz statt Bestätigung: eine Freigabe braucht die ganze Rechnung (15.10.2026)

**Fehlermuster:** Ich messe, was ich erwarte, und finde es bestätigt. Was ich nicht erwartet
habe, fällt dabei durch, oder ich sehe es und lege es als „Grundlast“, „Nebenbefund“ oder
„Analyst klärt“ ab. Dann gebe ich trotzdem frei. Am 15.10.2026 ist das zweimal an einem Tag
passiert, beide Male mit dem D1-Tageslimit als Folge:
- **11:50:** Das Messwerkzeug kannte den neuen Codeweg nicht. Es bestätigte den alten Weg als
  billig, und live las der neue 2,5 Mio. Zeilen.
- **12:33:** Der Prime-Test zählte nur die `prime_folge`-Abfragen. Die teuerste Abfrage im selben
  Fenster (`offenePruefungen`, 25.600 Zeilen je Aufruf) legte ich als Grundlast mit unbekanntem
  Aufrufer ab, gab sie einem Analysten und gab frei. Sie kam aus genau diesem Test: Bei jedem
  Prime-Seitenaufruf waren das 2,7 Mio. in einer Stunde.

**Regel, für jede Freigabe nach Messung** (Probelauf, Deploy, Merge, Massenabruf, „funktioniert“):
1. **Gesamtwirkung messen, nicht Bestandteile.** Das ist die Summe im Fenster, verglichen mit
   einem Vorher gleicher Länge und mit dem Budget, etwa alle Abfragen nach Kosten sortiert. Eine
   Messung, die nur die erwarteten Tabellen, Routen oder Fälle filtert, ist keine Messung.
2. **Jeder Posten bekommt einen Besitzer.** Jeder große Posten wird einer Ursache zugeordnet. Die
   Freigabe gilt erst, wenn erwartete Posten plus Grundlast vom Vorher die Summe erklären.
3. **Ein unerklärter Rest gehört dem Prüfling,** bis das Gegenteil belegt ist. Er hält die
   Freigabe auf. Delegieren ist erlaubt, aber nur als Warten auf das Ergebnis, nicht als Freigabe
   mit offener Frage.
4. **Der Probelauf muss die Hochrechnung tragen.** Wiederholt sich ein Posten je Einheit (je Titel,
   Seite, Anfrage), wird er mit der vollen Menge hochgerechnet. Das gilt auch für Posten, die bei
   zwei Einheiten klein aussehen.
5. **Bau-Vergleich: `titleStatus` vorher/nachher ist fester Posten** (`tools/bau-vergleich.mjs`) —
   ein Fix, der Zuordnungen verschiebt, verschiebt oft auch Status (Vorschlags-Ledger, 01.11.2026).

**Woran man es merkt:** Im eigenen Text stehen „vermutlich Grundlast“, „unabhängig davon“, „klärt
parallel“, „nicht vom Test“ ohne Beleg, und kurz darauf steht ein „Go“.

**Bilanz einer Phase mit festgehaltenem Zustand (31.10.2026, Prüfer PR 2547):** Liest eine Phase
einen gespeicherten Vorzustand (`bisher`, z. B. `data/folgen-zuordnung.json`), wird die Bilanz mit
und ohne ihn gefahren und beide Zahlen genannt (dort 130 ohne, 221 mit; Fairy Tail 24 → 2). Der
CI-Prüfer rechnet eine Bilanz im PR-Text nach, statt sie zu übernehmen.
