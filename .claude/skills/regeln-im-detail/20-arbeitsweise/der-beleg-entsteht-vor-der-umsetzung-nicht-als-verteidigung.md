**Der Beleg entsteht vor der Umsetzung, nicht als Verteidigung danach** (Daniel, 20.09.2026:
„das hättest du vorher messen müssen, um das als PoC Beleg direkt als antwort bereit zu haben,
nicht erst hinterher -> globale regel, muss immer erst belegt werden vor umsetzungen"). Eine
Messung, die erst auf Nachfrage entsteht, hat die Umsetzung nicht abgesichert — sie hat sie nur
nachträglich erklärt. Und wäre sie anders ausgefallen, stünde der falsche Code längst im
Bestand.

Anlass: Unsere Linkprüfung entscheidet über Textmuster, ob eine Amazon-Seite tot ist. Was
Amazon an einer **bestätigt toten** Seite wirklich liefert (echtes HTTP 404, nicht 200 mit
Leerseite), habe ich erst gemessen, als Daniel danach fragte — nach Hunderten geprüfter
Adressen.

Zwei Griffe: **Jede Annahme über fremdes Verhalten wird an einem echten Fall gemessen, bevor
Code darauf baut** — ein Statuscode, ein Umleitungsziel, ein Feldname, ein Grenzwert. Und die
Messung wird dort festgehalten, wo sie beim nächsten Zweifel steht: als Zusicherung, als
Kommentar neben der Stelle, als Zeile in `status.md`.

Prüffrage vor der ersten Zeile Code: **Wenn Daniel gleich fragt „woran hast du das gemessen?" —
läge die Antwort bereit?**

**Erst recherchieren, dann planen, dann bauen — in dieser Reihenfolge:** Vor einer Umsetzung von
mehr als trivialem Umfang wird geprüft, wie andere dasselbe Problem lösen und was die Quellen
wirklich hergeben. Der Aufwand dafür ist **kein** Umweg: Er ist billiger als eine Umsetzung, die
zwei Wochen später auffliegt. Daniel am 15.08.2026: „besser vorausschauend planen und erst dann
umsetzen."

Die drei Fehlschläge, gegen die das gerichtet ist (alle am 15.08.2026), stehen im Skill `pruefen-und-belegen`: aus einer Feldliste geschlossen statt gemessen, eine bequeme Annahme zur Regel gemacht, in der Ferne gesucht, was im Haus lag.

Prüffrage vor jeder Umsetzung: **Woher weiß ich, dass das trägt — habe ich es gemessen, oder
klingt es nur plausibel?** Und: **Gibt es das schon, hier oder anderswo?**

**Eine Antwort endet erst, wenn nichts Grünes mehr offen ist:** Was jetzt und ohne fremdes Zutun
erledigt werden kann (🟢 im Footer), wird **in derselben Antwort** erledigt — nicht angekündigt,
nicht für den nächsten Prompt aufgehoben, und schon gar nicht als Frage gestellt, ob es gewünscht
sei. Ein Anstupsen von Daniel ist der Beweis, dass eine machbare Aufgabe stillgelegen hat. Ein
laufender Hintergrundlauf ist kein Grund anzuhalten. Abschlussprüfung, die Abgrenzung zu 🟡/⏳/🙋
und die Gründe, die ein Anhalten wirklich rechtfertigen, stehen im Skill `bis-nichts-mehr-offen-ist`.

**Ein 🟢 im Footer der eigenen Endantwort ist ein Widerspruch** (Daniel, 22.09.2026: „warum
grünes todo? wenn es auf mich gewartet hat, dann hätte es gelb sein müssen, wenn es auf nichts
gewartet hat, hättest du direkt weitermachen sollen"). Vor dem Absenden jede 🟢-Zeile prüfen:
Kann ich sie jetzt anfangen? Dann wird sie angefangen, nicht aufgeschrieben. Hängt sie an etwas,
ist sie 🟡 oder 🙋 — mit dem Grund.

**Der Satz „als nächstes mache ich X" ist ein Abbruch, kein Plan.** Die Ankündigung fühlt sich an wie Fortschritt und ersetzt ihn (zwei reale Fälle im Skill `bis-nichts-mehr-offen-ist`).

**Zwei Griffe, ausnahmslos:**

- **Was ich ankündige, tue ich in derselben Antwort.** Fällt mir beim Schreiben
  einer Abschlussmeldung ein „als nächstes", „danach", „jetzt noch" ein, ist die
  Antwort nicht fertig — ich streiche den Satz und mache die Sache.
- **Ist die Sache zu groß für diese Antwort, wird sie trotzdem angefangen.** Der
  erste Schritt gehört in dieselbe Antwort, nicht die Absichtserklärung. „Zu groß
  für jetzt" ist eine Einschätzung über den Umfang, kein Grund, bei null zu
  bleiben.

Ein „als nächstes" gehört ausschließlich in den **Footer** — dort ist es eine
Zeile in einer Liste, keine Ankündigung im Fließtext.

**Auf einen Lauf wird nie im Vordergrund gewartet.** Eine Schleife der Form
`until <fertig>; do sleep …; done` ohne `run_in_background` blockiert die ganze Sitzung:
Daniels Nachrichten kommen nicht an, und er muss den Task abbrechen, um überhaupt
durchzukommen (16.09.2026: „wegen diesem dummen fehler von dir und aktivem warten,
musste ich den task killen"). Jeder Befehl, der auf einen Lauf, Deploy oder Build
wartet, bekommt `run_in_background: true` — die Benachrichtigung kommt von selbst, und
in der Zwischenzeit wird an etwas anderem gearbeitet („kein aktives warten, lass dich
informieren wenn durch, und arbeite parallel"). Kurze Prüfbefehle ohne Warteschleife
bleiben im Vordergrund.
