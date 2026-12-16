# Eine Korrektur gilt der Regel, nicht dem Einzelfall — Einleitung, § 1 Wann, § 2 Dokument finden

Teil 1 von 4 des Skills `korrektur-schaerft-die-regel`; Einstieg: [SKILL.md](SKILL.md).

# Eine Korrektur gilt der Regel, nicht dem Einzelfall

Wenn Daniel eine Arbeitsweise korrigiert, ist der Einzelfall die kleinere Hälfte.
Die größere: **Irgendein Dokument hat diesen Fehler zugelassen** — eine Regel in
`.claude/rules/`, ein Skill, eine `CLAUDE.md`, ein Memory. Solange dieses Dokument
unverändert bleibt, kommt derselbe Fehler wieder, und Daniel muss ihn ein zweites Mal
melden.

Seine Korrekturen sind die teuerste Eingabe im ganzen System: Sie setzen voraus, dass
er meine Arbeit liest, den Fehler bemerkt **und** ihn formuliert. Jede davon darf genau
einmal anfallen (Daniel, 13.08.2026: „das sind Hinweise, dass etwas im Skill falsch
läuft, und du solltest entsprechend selbstständig die Skills schärfen").

**Ungefragt.** Es ist kein eigener Auftrag nötig, und es wird nicht nachgefragt, ob die
Schärfung erwünscht ist. Sie gehört in **dieselbe Antwort** wie die Richtigstellung.

---

## 1 · Wann das hier greift

Bei jeder Rückmeldung, die **dem Vorgehen** gilt und nicht dem Inhalt:

- Eine ausdrückliche Korrektur („das stimmt so nicht", „nicht X, sondern Y").
- Eine Rückfrage nach dem Sinn — „wofür wird das benutzt?", „was soll ich damit?",
  „ist das für dich oder für mich?". Wer fragen muss, hat etwas Unklares vor sich;
  die Frage ist der Fehlerbericht.
- Ein Hinweis auf einen Widerspruch zwischen zwei Dingen, die ich selbst geschrieben
  habe.
- Dieselbe Anmerkung **zum zweiten Mal**. Ab hier ist es sicher kein Ausrutscher.
- Eine Nachfrage, die eine Angabe von mir anzweifelt und recht behält.

**Nicht** hier: eine reine Inhaltsfrage („welche zwei Todos genau?"), eine
Meinungsänderung („mach es doch anders"), ein Wunsch nach etwas Neuem. Das sind
Aufträge, keine Korrekturen.

**Prüffrage:** *Hätte ich es besser wissen können, wenn irgendwo etwas Genaueres
gestanden hätte?* Wenn ja, greift dieser Skill.

### Und ohne Korrektur von außen: der selbst bemerkte Fehler

Daniel am 23.08.2026: „wenn du sowas merkst, das du was falsch gemacht hast und hättest
anders müssen, dann verschärfe entsprechend den skill sofort, sodass das nicht nochmal
passiert."

Der Auslöser ist also **nicht** seine Rückmeldung, sondern die Einsicht — egal woher sie
kommt. Es zählt genauso:

- Ein Fehlschlag, den ich selbst im Testlauf sehe.
- Ein Griff, bei dem mir mitten im Tun auffällt, dass es einen besseren gibt.
- **Ein Fehler, den ich zum zweiten Mal mache, obwohl die Lehre schon geschrieben steht.**
  Dann ist nicht der Fehler das Problem, sondern der Text: Er hat nicht getragen.

Der dritte Fall ist der wichtigste und der unangenehmste. Am 23.08.2026 sind Backticks
zweimal in einem Bash-Heredoc gestorben — zwei Stunden nachdem das Werkzeug dagegen
entstanden war und die Lehre dazu in `ai_agent_learnings.md` stand. Sie sagte, dass es das
Werkzeug gibt; sie sagte nicht, dass es **ausnahmslos** zu benutzen ist. Genau diese Lücke
hat der Fehler benutzt.

**Sofort heißt sofort:** in derselben Antwort, nicht am Ende der Sitzung. Wer es aufschiebt,
schärft es nie — und beim dritten Mal fällt es niemandem mehr auf.

---

## 2 · Das steuernde Dokument finden

Zuerst: **Welches Dokument hätte den Fehler verhindern müssen?**

| Fehler betrifft … | Ziel |
|---|---|
| eine Ausgabeform, die in jeder Antwort auftaucht (Footer, Sprache, Links, Blöcke) | der zuständige **Skill**, und nur dort — die Regel verweist bloß |
| eine ausnahmslos geltende Arbeitsweise | die passende Datei in `.claude/rules/` |
| etwas, das nur für dieses Projekt gilt | dessen `CLAUDE.md` |
| eine Vorliebe oder Arbeitsweise von Daniel | Memory (`feedback`) |
| ein Werkzeug, das anders arbeitet als angenommen | der Skill dieses Werkzeugs |

**Gibt es kein zuständiges Dokument, ist genau das der Befund** — dann wird eines
angelegt. Ein Fehler ohne zuständiges Dokument ist kein Zufall, sondern eine Lücke im
Regelwerk.

---
