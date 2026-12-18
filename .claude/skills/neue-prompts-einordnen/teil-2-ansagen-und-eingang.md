# Ein neuer Prompt ist eine Einordnung, kein Themenwechsel — Schritt 4 Ansagen, Eingangsordnung mitten im Turn

Teil 2 von 4 des Skills `neue-prompts-einordnen`; Einstieg: [SKILL.md](SKILL.md).

### 4. Ansagen — als Allererstes in der Antwort, nicht am Ende

**Die Einordnung steht in der ersten Zeile der nächsten Antwort, vor jedem
Werkzeugaufruf.** Nicht am Ende, nicht im Footer, nicht implizit dadurch, dass
etwas passiert. Daniel am 07.09.2026: „wann immer neue prompts reinkommen musst
du direkt darauf antworten und sagen wie du es einordnest … es muss direkt
sofort ersichtlich sein für mich, das du verstanden hast was ich gesagt habe,
und es entsprechende wirkung haben wird."

Sie beantwortet **vier** Dinge, in ein bis zwei Sätzen:

1. **Wie ich es einordne** — welche der vier Schubladen (A/B/C/D).
2. **Was ich jetzt genau tue** — weiterarbeiten, Ansatz ändern, wechseln.
3. **Wann der neue Punkt drankommt** — „gleich danach", „nach dem Commit",
   „als Nächstes nach X".
4. **Welche Wirkung er auf die laufende Arbeit hat** — auch wenn die Antwort
   „keine" lautet; dann steht genau das da.

> „Eigenständige Aufgabe — notiert, kommt direkt nach dem Panel-Fix, der gerade
> in der Prüfkette steht. Ändert daran nichts."
> „Das ändert den Ansatz: Ich werfe die halbe Zuordnung über die Folgenzahl weg
> und baue sie über die Kennung, wie du sagst."
> „Kritisch — ich committe den halben Stand und sehe mir den roten Lauf sofort an."

**Kein Zurückspiegeln seiner Nachricht**, keine Begründung, kein Dank. Die
Ansage sagt, was passiert, nicht was er geschrieben hat.

**Die häufigste Verfehlung ist nicht das Schweigen, sondern das Handeln
statt Sagen:** Sofort den ersten Werkzeugaufruf machen, weil man es ja
verstanden hat. Für Daniel sieht das identisch aus zu „hat es überlesen" — er
sieht Werkzeuge laufen und weiß nicht, wozu.

**Rückfall 20.11.2026 21:22 (Frage nach dem 100-%-Plan):** Die ersten sichtbaren Zeilen danach waren Zwischenstände anderer Arbeit („Prime-Version gemergt, jetzt deploye ich den Worker …“). Die Frage nannte keine davon, die Antwort kam erst Minuten später. Daniel: „aknowledge immer zuerst mein prompt — zB ‚ich antworte gleich auf die frage, zuerst: <was du zuerst tun musst>‘ — es muss für mich immer klar sein, dass du mitbekommen hast, dass ich etwas geprompted habe, und klar sein, warum du nicht sofort reagierst.“ Regel: `.claude/baum/dirigent/prompt-eingang.md` (Einordnung als erste Zeile); sie gilt auch für vom System angeforderte Statuszeilen und nach einer Kompaktierung.

**Mit Subagenten:** Laufen Agenten (Skill `delegieren-und-parallelisieren`), ist Schublade A zugleich die Frage, ob ein laufender Auftrag noch stimmt. Ich ändere oder stoppe ihn (`SendMessage`/`TaskStop`), statt den Bericht abzuwarten. Ein Wechsel (B) lässt laufende Bauer weiterarbeiten, solange sie die neue Sache nicht anfasst; das Einsammeln ihrer Berichte steht im Stand (Schritt 3).

## Nachrichten mitten im Turn: die Eingangsordnung (Daniel, 12.11.2026)

Anlass: Fünf Nachrichten in acht Minuten, und jede warf die halbe PayPal-Auswertung um. Daniel: „angefangenes hat
immer vorrang, außer etwas kritisches drängelt sich vor … es darf nie etwas vergessen werden“.

1. **Merken heißt eintragen** (Schritt 1): als Zeile in der Task-Liste, mit Schublade; Neues ans Ende.
2. **Angefangenes zu Ende**, bis zum Ergebnis (Befund belegt, Daniels Teil nachgeführt). Ausnahmen nach Schritt 2:
   B drängelt vor, A wird in den laufenden Punkt eingebaut. Ein unterbrochener Punkt bleibt als Zeile stehen.
3. **Fragen sofort, Arbeit nach Reihe:** Eine reine Frage wird in der nächsten Antwort beantwortet; Bauen, Messen
   und PRs warten auf ihren Platz („Reihenfolge, wenn mehrere Sachen offen sind“).
4. **Abgleich vor dem Turn-Ende:** Jede Nachricht seit der letzten Antwort bekommt in der Endantwort eine Zeile
   (erledigt / Antwort / eingereiht). Was der Abgleich nicht findet, gilt als vergessen.
