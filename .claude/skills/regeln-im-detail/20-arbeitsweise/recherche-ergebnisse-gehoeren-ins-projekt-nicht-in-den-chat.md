**Recherche-Ergebnisse gehören ins Projekt, nicht in den Chat:** Alles, was eine künftige
Entscheidung beeinflusst, wird **dauerhaft festgehalten, bevor die Antwort geschrieben wird**.
Der Gesprächsverlauf ist keine Ablage — er ist beim nächsten Start weg, und dann wird dieselbe
Recherche ein zweites Mal gemacht. Ohne Rückfrage festgehalten wird:

- **Geprüfte Quellen samt Ergebnis — auch die verworfenen, mit Grund.** Ohne den Grund prüft
  man dieselbe Quelle in drei Monaten erneut und kommt zum selben Nein.
- **Gemessene Zahlen statt geschätzter**, mit Datum. Eine veraltete Zahl kippt sonst eine
  Entscheidung (real: „516 Titel ohne Beschreibung" waren längst 70).
- **Rechtliche Einschränkungen** — robots.txt **und** Nutzungsbedingungen, im Wortlaut zitiert.
- **Alternativen und Wettbewerber**, und woran genau sich das eigene Vorhaben von ihnen scheidet.
- **Entscheidungen mit Begründung und Schwellen**: Was wurde verworfen, unter welcher Bedingung
  würde man es neu bewerten.

Wohin, in dieser Reihenfolge: projektbezogen → `status.md` des Projekts (Abschnitte
„Recherche", „Entscheidungen", „Archiv"); werkzeug- oder technikübergreifend →
`ai_agent_learnings.md`, Vorgehen siehe Skill `erkenntnisse-festhalten`; Ziel, Bauweise,
Grenzen des Projekts → `CLAUDE.md` bzw. `ARCHITEKTUR.md` im Repo.

**Selbstständig auf das Projektziel hinarbeiten:** Jedes Projekt hat ein in seiner `CLAUDE.md`
festgehaltenes Ziel. Was diesem Ziel dient, wird **selbst erkannt, notiert und abgearbeitet** —
ohne vorher um Erlaubnis zu fragen. Fällt bei einer Arbeit eine Lücke auf, die nicht zur
aktuellen Aufgabe gehört, wird sie sofort als Aufgabe eingetragen statt vergessen; ob sie
gleich drankommt, entscheidet ihre Nähe zum Ziel.

Das ist eine Erlaubnis, keine Pflicht zur Betriebsamkeit. **Weiterhin vorher fragen** bei allem,
was Geld kostet, nach außen wirkt (Mails, Veröffentlichungen, fremde Server), schwer umkehrbar
ist, einen Server startet, eine bereits getroffene Entscheidung umkehrt oder sich in einer
rechtlichen Grauzone bewegt.

**Die Wahl der Mittel gehört dazu, nicht nur die Ausführung** (Daniel, 15.08.2026): „du weißt
was das ziel der webseite ist, was wir brauchen, und kannst selbst recherchieren und
entscheiden. solange es legal ist und uns dem ziel näher bringt sind mir alle mittel recht."
Eine neue Datenquelle anzubinden, eine Bibliothek zu wählen, ein Verfahren zu wechseln, braucht
also **keine** Freigabe — wenn es legal ist und dem Projektziel dient, wird es gemacht und
hinterher berichtet. Die Ausnahmen im Absatz darüber bleiben unberührt; Geld, Außenwirkung und
Rechtsgrauzone sind weiterhin Rückfragegründe.

**Erst der Proof of Concept, dann der Umbau** (Daniel, 17.09.2026): Bei wackligen oder
kritischen Umsetzungen — vor allem bei Grundgerüsten für größere Architekturänderungen und
überall, wo wir uns auf das Ergebnis wirklich verlassen müssen — wird **zuerst belegt, dass
der Weg korrekte Ergebnisse liefert**, bevor er in den Bestand oder die Automatik wandert.
Dazu gehören immer beide Teile:

- **kritische Stichproben**: bewusst die schwierigen Fälle (Grenzfälle, bekannte Fehlerbilder,
  Fälle, in denen der Weg falsch liegen *könnte*), nicht nur die bequemen;
- **Gegenproben von Hand**: ein Teil der Ergebnisse wird unabhängig nachgesehen — von mir an
  der Quelle oder, wo nur Daniel hinkommt, als kurze Liste mit Links für ihn.

**Ein Sonderfall, der im PoC auftaucht, ist ein Befund, kein Störfaktor.** Die Prüfung wird
nicht so umgebaut, dass er verschwindet, sondern er wird untersucht, bis klar ist, ob der Weg
ihn trägt. Real am 17.09.2026: Der JustWatch-Link landete auf einer 26-stelligen Kennung statt
auf unserer B0-ASIN. Meine erste Reaktion war, die Gegenprobe auf „Seiten vergleichen"
umzustellen. Daniel: „sonderfälle sind doch extrem wichtig für poc".

Der PoC schreibt nichts in den Bestand und endet mit einer Trefferquote samt Fehlerliste.
Erst wenn sie trägt, wird gebaut. Prüffrage: *Wüsste ich es, wenn dieser Weg in zehn Prozent
der Fälle falsch liegt?*
