# Ein neuer Prompt ist eine Einordnung, kein Themenwechsel — Schritte 3–4, Eingangsordnung, Fertiges melden

Teil 3 von 4 des Skills `neue-prompts-einordnen`; Einstieg: [SKILL.md](SKILL.md).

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

## Was fertig ist, wird sofort gemeldet — nicht am Ende der Liste

**Sobald ein Punkt einen Stand erreicht, den Daniel ansehen oder testen kann,
kommt die Meldung dazu in dieselbe Antwort** — nicht, wenn die übrigen neun
Punkte auch fertig sind. Er kann dann prüfen, während ich weiterarbeite, und
sein Feedback erreicht mich früh statt nach einer Stunde.

Daniel am 07.09.2026: „du hast extension angepasst, ich könnte bereits hingehen
und gucken, und während du noch mit 2-10 beschäftigt bist bereits parallel zu
deiner arbeit schon feedback zu 1 geben … du musst es nur ordentlich
kommunizieren und nicht erst ganz am ende der 10 aufgaben."

**Die Prüffrage nach jedem abgeschlossenen Punkt: Könnte er das jetzt ansehen?**
Auslöser sind unter anderem: eine neue Version der Erweiterung, ein Deploy, eine
Datei zum Gegenlesen, eine Liste, eine Messung, ein Screenshot.

Die Meldung besteht aus **drei** Angaben und steht **oben** in der Antwort, nicht
in `stand.md`:

1. **Was fertig ist** — mit Versionsnummer oder Ort, damit er es findet.
2. **Was er tun muss, um es zu sehen** („Erweiterung neu laden", der Link).
3. **Ob es sich noch ändert** — das ist die entscheidende Angabe. Nur wenn die
   übrigen Punkte diesen Stand *nicht* mehr anfassen, lohnt sich sein Blick
   jetzt; sonst prüft er etwas, das ich gleich überschreibe.

> „**Jetzt testbar — Erweiterung 4.15.1:** Der Knopf heißt jetzt ‚Suchtreffer
> anklicken: `<Titel>` (`<ASIN>`)' und markiert die Kachel. Neu laden. Ändert
> sich durch die übrigen Punkte nicht mehr."

**Und die Ausnahme ist genauso wichtig:** Wird derselbe Gegenstand von einem
späteren Punkt noch einmal angefasst, wird **nicht** zwischendurch gemeldet —
sonst testet er zweimal dasselbe und findet beim ersten Mal Fehler, die zehn
Minuten später ohnehin weg sind. Dann steht die Meldung, wenn der Gegenstand
seinen letzten Stand hat.
