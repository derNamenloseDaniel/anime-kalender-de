# Erkenntnisse festhalten — § 3–5 Formulieren, unumgehbar machen, Ablauf

Teil 3 von 4 des Skills `erkenntnisse-festhalten`; Einstieg: [SKILL.md](SKILL.md).

## 3 · Wie sie formuliert wird

Immer in dieser Reihenfolge, immer vollständig:

1. **Die Regel zuerst**, als Handlungsanweisung. Nicht „es gab ein Problem mit X", sondern
   „X immer so, nie so."
2. **Das Warum in einem Satz.** Ohne Begründung wird eine Regel beim nächsten Widerspruch
   weggewischt — oder blind befolgt, wo sie nicht passt.
3. **Der Beleg**: was real passiert ist, mit **Datum** und wenn möglich mit **Zahl**. „Vier von
   sechs Bildern trugen erfundene Beschriftungen" trägt weiter als „manchmal kommt Text ins Bild".
4. **Die Gegenprobe**, falls es eine gab: was stattdessen funktioniert hat und woran man es
   gemerkt hat.

Zwei Formulierungsregeln, die den Unterschied machen:

- **Die Ursache benennen, nicht das Symptom.** „Der Anker forderte einen leeren Bildrand an und
  hat damit die Signatur erzeugt, gegen die er schützen sollte" ist brauchbar. „Manchmal sind
  Signaturen drin" ist es nicht.
- **Sagen, woran man es erkennt, bevor es weh tut.** Das ist der eigentliche Wert: nicht wie man
  repariert, sondern wie man es das nächste Mal *sieht*, solange es noch billig ist.

---

## 4 · Die stärkste Form: die Erkenntnis unumgehbar machen

Eine Notiz kann überlesen werden. Besser ist, wenn die Erkenntnis **im Weg steht**. Nach jedem
Fix prüfen, ob eine dieser Formen möglich ist — in dieser Rangfolge:

1. **Ein Test**, der bei Rückfall rot wird. („Der Anker darf nie wieder einen leeren Rand
   anfordern.")
2. **Eine Zusicherung im Code**, die hart abbricht. („Wirf, wenn ein Parameter mitgeschickt wird,
   den es nicht gibt.")
3. **Ein Standardwert oder eine Signatur**, die den Fehler unmöglich macht. (Pflichtfeld statt
   optional.)
4. **Ein Kommentar** an der Stelle, die man anfassen müsste, um es kaputtzumachen.
5. **Ein Eintrag im Skill oder in den Learnings** — das Minimum, nie das Maximum.

Ein Test kostet Minuten und hält Jahre. Eine Notiz kostet Sekunden und hält bis zur nächsten
Person, die sie nicht liest.

---

## 4b · Vorher: ist das Problem so gross, wie es aussieht?

Bevor eine Erkenntnis in ein Werkzeug gegossen wird, gehoert eine Frage dazwischen: **Wie gross
ist der Schaden dort, wo er tatsaechlich auftritt?**

Ein Fehler, den man beim Pruefen findet, sieht fast immer groesser aus als er ist — weil man beim
Pruefen genauer hinsieht als jeder Nutzer. Deshalb:

- **In der Zielgroesse und im Zielkontext beurteilen**, nicht in der Lupe. Ein Bildartefakt bei
  200 % Zoom ist etwas anderes als dasselbe Artefakt in der ausgelieferten Groesse. Ein
  Log-Rauschen im Terminal ist etwas anderes als dasselbe im Produktivbetrieb.
- **Haeufigkeit schaetzen, nicht raten.** Tritt es bei 2 % oder bei 60 % auf?
- **Die Kosten der Loesung gegen den Schaden halten** — und zwar ehrlich, inklusive dem Risiko,
  dass die Loesung selbst etwas kaputt macht.

Real (31.07.2026): Gegen ein Bildartefakt wurde ein Detektor gebaut, der es automatisch entfernen
sollte. Er erzeugte Fehlalarme auf echtem Bildinhalt — das Werkzeug haette mehr beschaedigt als
das Problem. Die Nachmessung in Auslieferungsgroesse zeigte ausserdem, dass das Artefakt dort kaum
sichtbar war. **Auffaellig war es nur bei doppelter Vergroesserung waehrend der Pruefung.** Richtig
war, an der Ursache zu arbeiten (Prompt) und den Rest stehen zu lassen.

Auch das ist eine Erkenntnis und gehoert aufgeschrieben: **welcher Weg sich als Sackgasse
herausgestellt hat und warum.** Das spart der naechsten Person den ganzen Umweg — oft mehr wert
als die Loesung selbst.

---

## 5 · Ablauf

1. **Fix fertig und belegt** — Gegentest grün, Messung da, Lauf durch. Vorher nicht: siehe § 0.
2. **Einordnen:** Ist das eine Erkenntnis nach § 1? Bei Nein: fertig, weiter.
3. **Ziel wählen** nach § 2. Existiert kein passender Skill, **anlegen** —
   `~\.claude\skills\<name>\SKILL.md` mit `name` und einer `description`, die beschreibt,
   *wann* der Skill gebraucht wird, nicht was er enthält.
4. **Schreiben** nach § 3. Bestehenden Eintrag zum selben Thema **ergänzen oder korrigieren**
   statt einen zweiten danebenzusetzen. Was sich als falsch herausgestellt hat, wird **berichtigt,
   nicht gelöscht** — die alte Annahme mit dem Vermerk, warum sie nicht stimmte, ist selbst eine
   Erkenntnis.
5. **Absichern** nach § 4, soweit möglich.
6. **Im selben Commit** wie der Fix. Die Commit-Nachricht nennt Ursache und Erkenntnis, nicht nur
   „fix".
7. **Dem Nutzer sagen**, was gelernt und wo es abgelegt wurde — in einem Satz.

---
