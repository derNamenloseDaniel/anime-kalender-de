# Woran man merkt, dass man gerade nicht prüft

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: wenn ein Satz „müsste“ oder „vermutlich“ enthält.*

## Woran man merkt, dass man gerade nicht prüft

- „müsste", „vermutlich", „sollte eigentlich" in einem Satz, der als Tatsache formuliert wird
- eine Zahl aus dem Gedächtnis, die eine Entscheidung trägt
- ein Lauf ist ohne Fehlermeldung durchgelaufen, und das gilt als Beleg für das Ergebnis
- eine fremde Seite widerspricht, und die Erklärung dafür kommt aus der Vorstellung statt aus
  einem Abruf
- **ein Satz über den eigenen Code, den man nicht gerade gelesen hat.** Das ist die heimtückischste
  Form, weil sie sich wie Wissen anfühlt statt wie eine Behauptung: Man hat das Ding schließlich
  selbst gebaut. Real am 01.08.2026: In einer Schwachstellen-Analyse stand „die Ansicht nutzt die
  Ereignisse nur für Klang" und „Risiko wird kaum angezeigt". Beim Nachsehen erzeugte die
  Ereignisschicht für **jedes** Ereignis eine sichtbare Einblendung, und das Risiko stand an
  **11 von 11** Optionen. Ein daraus abgeleiteter Arbeitsauftrag wäre reine Beschäftigung gewesen.
  **Prüffrage: Steht in dem Satz eine Zahl oder ein „nur"/„kaum"/„nie"? Dann vorher `grep`.**
- **eine Zahl, die schon in einer eigenen Notiz steht, wird zitiert statt nachgezählt.** Das ist
  die Form, die am wenigsten nach Behauptung aussieht: Sie steht ja schriftlich da, in einer
  gepflegten Datei, mit Datum. Genau das macht sie gefährlich — **aufgeschrieben ist nicht
  geprüft**, es ist bloß ein früheres Mal ausgesprochen. Und weil die Notiz überdauert, altert
  die Zahl still weiter, während sich der Bestand ändert.

  Real am 13.08.2026: In `status.md` stand seit dem Vortag „Sieben Fälle" widersprüchlicher
  Disc-Termine, und die Aufzählung darunter nannte fünf Titel. Beides wurde in einer Antwort
  ungeprüft weitergereicht. Auf Daniels Rückfrage nachgerechnet: **zehn** Titel — und zwei
  weitere, die wie Widersprüche aussahen, waren keine. Derselbe Fehlertyp hatte schon einmal
  eine Entscheidung gekippt („516 Titel ohne Beschreibung" waren längst 70).

  **Prüffrage: Habe ICH diese Zahl gerade gezählt — oder lese ich ab, was ich beim letzten Mal
  gezählt habe?** Im zweiten Fall gehört die Zahl neu ermittelt, bevor sie ausgesprochen wird,
  und die Notiz danach berichtigt. Eine Notiz mit einer Zahl darin sagt immer nur, wie es am
  Tag ihrer Entstehung aussah; verlässlich ist sie nur, wenn dieser Tag dabeisteht **und** der
  Bestand sich seither nicht bewegt hat.
