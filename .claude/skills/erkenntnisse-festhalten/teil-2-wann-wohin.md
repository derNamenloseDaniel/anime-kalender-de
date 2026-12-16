# Erkenntnisse festhalten — Zwischenzeit, § 1 Wann, § 2 Wohin

Teil 2 von 4 des Skills `erkenntnisse-festhalten`; Einstieg: [SKILL.md](SKILL.md).

## Was in der Zwischenzeit passiert

Zwischen Einfall und Beleg liegen manchmal Stunden — ein Lauf über neunhundert Serien belegt erst
am Ende, ob die Änderung trägt. Damit die Erkenntnis diese Lücke überlebt, ohne verfrüht zementiert
zu werden:

- **Eine Zeile in die Aufgabenliste** (`status.md`, Abschnitt „Erkenntnisse offen"): was vermutet
  wird und **woran es sich entscheidet**. Zwei Sätze, keine Regel.
- **Der Zettel wird eingelöst, wenn der Beleg kommt** — bestätigt sich die Vermutung, wird sie
  verankert; widerlegt sie sich, verschwindet der Zettel. Beides ist ein Ergebnis.
- Ein Zettel, der eine Woche liegt, ist ein Zeichen, dass der Beleg nie kam. Dann gilt § 1: Ohne
  Messung wird daraus keine Regel, höchstens eine als `[Vermutung]` markierte Notiz.

### Warum das gerade schiefging

Am 21.08.2026 lagen fünf werkzeugübergreifende Erkenntnisse einen ganzen Tag lang unverankert —
Escaping-Fallen, ein Secret, das gesetzt, aber nicht durchgereicht war, ein Wächter, der bei
Zeitablauf „fertig" meldete. Alle waren belegt, alle waren repariert, keine war aufgeschrieben.
Daniel musste danach fragen: „ich habe nicht gesehen wie du selbstständig deine skills verbessert
hast."

Der Grund war nicht Unkenntnis dieser Regel, sondern der Arbeitsfluss: Nach dem belegten Fix stand
sofort die nächste Aufgabe an, und die Antwort ging ohne den Eintrag raus. Genau deshalb hängt der
Auslöser oben an der **Antwort**, nicht an der Aufgabe — eine Antwort schreibe ich immer, eine
Pause zwischen Aufgaben womöglich nie.

---

## 1 · Wann das hier greift

Immer, wenn eines davon zutrifft:

- Etwas hat **anders funktioniert als dokumentiert oder erwartet**.
- Etwas ist **still fehlgeschlagen** — kein Fehler, kein Warnhinweis, trotzdem falsches Ergebnis.
- Eine **Annahme hat sich als falsch erwiesen**, und zwar eine, die man wieder haben würde.
- Der Fehler hat **Geld, Zeit oder Daten gekostet**.
- Die Lösung ist **nicht offensichtlich** — jemand mit demselben Wissensstand würde sie nicht raten.
- Ein **Filter, ein Limit oder eine Quote** hat zugeschlagen, deren Auslöser man nicht kannte.
- Ein Werkzeug hat einen Parameter **kommentarlos verschluckt**.

**Nicht** festhalten:

- Tippfehler, Syntaxfehler, vergessene Imports — der Compiler findet die beim nächsten Mal auch.
- Was schon in der Dokumentation des Werkzeugs steht und dort auch gefunden worden wäre.
- Einmalige Zustände einer Sitzung („der Port war belegt").
- Vermutungen. Was nicht gemessen oder mindestens zweimal beobachtet wurde, kommt allenfalls als
  `[Vermutung]` markiert hinein — nie als Regel.

**Prüffrage:** *Würde ich in drei Monaten, mit demselben Wissensstand, denselben Fehler noch einmal
machen?* Wenn ja: aufschreiben.

---

## 2 · Wohin die Erkenntnis gehört

Der häufigste Fehler ist, alles in dieselbe Datei zu kippen. Die Erkenntnis gehört dorthin, wo
jemand sie **beim nächsten Mal ohnehin liest** — sonst ist sie archiviert, nicht verankert.

| Art der Erkenntnis | Ziel |
|---|---|
| Betrifft **ein bestimmtes Werkzeug, eine API, einen Dienst** | Der **Skill dieses Werkzeugs**. Gibt es keinen, **lege einen an**. |
| Betrifft **eine Technik oder ein Muster über Projekte hinweg** (Build, Deploy, DOM, State, Escaping …) | `C:\code\ai\ai helper files\ai_agent_learnings.md`, in die passende Kategorie |
| Gilt **nur für dieses eine Projekt** | Dessen `CLAUDE.md` |
| Betrifft **den Nutzer, seine Arbeitsweise, seine Vorlieben** | Memory (`user` oder `feedback`) |
| Gilt **nur an genau dieser Codestelle** | Kommentar **direkt daneben**, nicht in eine Datei weit weg |
| Ist eine **Regel, die maschinell prüfbar ist** | **Zusätzlich ein Test.** Siehe § 4 — das ist die stärkste Form. |

Mehrfachablage ist erlaubt und oft richtig: die Regel in den Skill, die Begründung als Kommentar
neben den Code, die Absicherung als Test. Was nicht passieren darf: derselbe Text an drei Stellen,
der dreimal gepflegt werden muss. **Eine Stelle führt, die anderen verweisen.**

---
