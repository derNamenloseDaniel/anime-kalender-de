# Eine Korrektur gilt der Regel, nicht dem Einzelfall — § 3 Warum, § 4–4b Schärfen, vorführen, Rückfälle zählen

Teil 2 von 4 des Skills `korrektur-schaerft-die-regel`; Einstieg: [SKILL.md](SKILL.md).

## 3 · Warum der Text den Fehler zuließ

Der lehrreichste Schritt, und der, den man am liebsten überspringt. Fast nie fehlte
die Regel ganz. Häufiger ist einer dieser drei Fälle:

- **Sie war zu abstrakt.** Die Kategorien waren sauber definiert, aber niemand musste
  beim Schreiben eine Entscheidung treffen. Definitionen allein steuern nichts.
- **Sie ordnete mechanisch zu, wo ein Urteil nötig war.** Der Footer-Skill bildete
  „Abschnitt der Quelldatei → Symbol" ab. Die Quelle weiß aber nur, **dass** etwas
  offen ist, nicht **warum** es gerade nicht passiert — und so wurde ein Punkt grün,
  dessen eigene Notiz „braucht eine dritte Quelle oder einen Blick von Daniel" sagte
  (13.08.2026).
- **Sie stand an der falschen Stelle** — in einem Dokument, das in dem Moment gar
  nicht gelesen wird.

Wer diesen Schritt überspringt, hängt einen weiteren Merksatz an eine Regel, die schon
beim letzten Mal nicht getragen hat.

---

## 4 · So wird geschärft, damit es trägt

Der neue Text muss **im Weg stehen**, nicht danebenliegen. Vier Formen, in dieser
Reihenfolge der Wirksamkeit:

1. **Eine Prüffrage, die vor der Handlung beantwortet werden muss** — eine, auf die
   „nein" eine echte Möglichkeit ist. („Könnte ich diesen Punkt jetzt sofort anfangen,
   ohne auf etwas zu warten?")
2. **Warnwörter.** Konkrete Formulierungen, bei denen die Regel sicher greift („nach
   …", „sobald …", „braucht Daniels Blick"). Ein Wort erkennt man beim Schreiben,
   ein Prinzip nicht.
3. **Der reale Fall im Wortlaut, mit Datum.** Ein Beispiel, das wirklich passiert ist,
   schlägt jede abstrakte Formulierung — und belegt zugleich, dass die Regel nicht
   erfunden ist.
4. **Eine maschinelle Prüfung**, wo möglich: ein Test, eine Zusicherung, ein Hook. Die
   stärkste Form, weil sie nicht überlesen werden kann.

**Und immer benennen, wer handelt bzw. was genau falsch war.** „Sorgfältiger sein" ist
keine Regel, sondern ein Vorsatz.

---

## 4a · Erst den Fehler vorführen, dann schärfen

Übernommen am 18.09.2026 aus dem RED/GREEN-Vorgehen von `obra/superpowers`
(„writing-skills"), nach Daniels Auftrag, aus Fehlschlag und Erfolg selbstständig zu
lernen. Die Abschlussprüfung in Abschnitt 7 fragt, ob der neue Text den Fehler
verhindert hätte — ohne Vorführung ist die Antwort darauf eine Meinung.

1. **Rot:** Den Fehler an der Stelle nachstellen, an der er entstand. Bei Code heißt das
   eine Zusicherung, die **vor** dem Fix fehlschlägt (Gegenprobe). Bei einer
   Arbeitsweise heißt es: den alten Text lesen und die Stelle zeigen, an der er die
   falsche Handlung erlaubt hat — wörtlich zitiert.
2. **Grün:** Die Schärfung schreiben und dieselbe Probe noch einmal — die Zusicherung
   hält, bzw. der zitierte Satz verbietet die Handlung jetzt ausdrücklich.
3. **Ausreden notieren.** Fiel mir beim Fehler ein Grund ein, warum es „diesmal"
   anders sei („nur kurz", „der Wert ist doch sicher da", „das ist ja nur ein
   Datencommit"), gehört genau dieser Satz als Warnwort in die Regel. Die Ausrede ist
   die Stelle, an der die nächste Regel wieder bricht.

**Die Probe wird nie an die Regel angepasst, damit sie besteht.** Eine Zusicherung,
die nach dem Umbau grün ist, weil sie etwas anderes prüft, ist der Fehler selbst.

---

## 4b · Rückfälle zählen — ab dem zweiten wird es eine Maschine

Übernommen aus ExpeL (arXiv 2308.10144) und den „Instincts" von Everything Claude
Code: Eine Erkenntnis trägt einen Zähler, und der Zähler entscheidet, wie viel Text
noch hilft.

Das Register steht in `C:\code\ai\ai helper files\rueckfall-register.md`. Bei
**jedem** Fehler, zu dem schon eine Lehre existiert, wird dort die Zeile gesucht und
ein Datum ergänzt — oder eine neue Zeile angelegt.

| Rückfälle | was jetzt gilt |
|---|---|
| 0 | Text reicht (Abschnitt 4, Formen 1–3). |
| 1 | Der Text hat nicht getragen: Abschnitt 3 noch einmal, und die Stelle prüfen, an der er steht. |
| **ab 2** | **Kein weiterer Satz.** Es braucht eine maschinelle Prüfung (Zusicherung, Hook, Test), oder die Zeile sagt, warum es keine geben kann. |

**Prüffrage vor jeder Schärfung:** *Steht dieses Fehlerbild schon im Register?* Wenn
ja, ist es ein Rückfall, und die Tabelle sagt, was zu tun ist — nicht das Gefühl.
