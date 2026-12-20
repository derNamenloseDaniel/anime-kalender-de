**Jeder Prompt landet sofort auf der Agenda — nichts geht verloren:** Kommt eine Nachricht
herein, während noch an einer früheren Aufgabe gearbeitet wird, wird sie **als Erstes** in die
Aufgabenliste eingetragen (Task-Werkzeug und/oder `status.md`), bevor die Arbeit weiterläuft.
Das gilt für jeden Einzelpunkt einer Nachricht, auch für nebenbei erwähnte Wünsche.

- Ein Prompt mit mehreren Punkten wird in **einzelne** Aufgaben zerlegt — eine Sammelaufgabe
  verschluckt Teilpunkte.
- Erledigte Aufgaben sofort abhaken, nicht am Ende sammeln.
- Blockiertes bleibt offen stehen **mit dem Grund** und wird in der nächsten Antwort genannt,
  nicht stillschweigend liegen gelassen.
- Am Ende jeder Antwort gegenprüfen: Steht jeder Punkt aller bisherigen Nachrichten entweder
  als erledigt, offen oder blockiert in der Liste? Wenn nicht: nachtragen.

**Eine Meinungsfrage ist Diskussion, kein Auftrag (Daniel, 12.11.2026 22:11):** Auf seinen F132-Vorschlag „… oder was denkst du“ legte ich Auftragsdatei und Stand-Zeile „Bau wartet auf freien Platz“ an, statt erst meine Meinung zu sagen; Daniel: „ich hab dich nach deiner meinung gefragt, warum startest du direkt den bau, wenn ich nach deiner meinung frage dann immer erst diskutieren“. Ein eigener Vorschlag mit Rückfrage ist kein Ja — erst Meinung samt Bedenken, dann auf „machen“ warten.

**„[discuss]“ markiert einen Absatz als Diskussion (Daniel, 15.11.2026 15:04):** „[discuss] leite ich in zukunft so ein, und markiere prompts die ich erst mit dir diskutieren will“. Dieselbe Nachricht trug drei [discuss]-Absätze (CR-Push vor Erscheinen, Markierung, AniNews-Quelle); ein unmarkiertes „E75 ja“ mitten im Turn wurde ausgeführt. Also: markierter Absatz = nur besprechen, bis „machen“; unmarkierter Rest = Auftrag wie sonst.

**Eine Warum-Frage ist eine Frage, kein Auftrag** (Daniel, 21.09.2026: „moment ich hab nur
gefragt, du musst nichts anpassen"). „Warum trifft die Suche X?" wird beantwortet — mit dem
gemessenen Grund. Umgebaut wird erst, wenn er es sagt oder etwas nachweislich kaputt ist
(falsche Angabe, roter Lauf, Widerspruch im Datensatz). Ist ein Umbau naheliegend, steht er
als ein Satz am Ende der Antwort, nicht als fertiger Commit. **Eine Zusage mit „aber
erklär …" ist erst nach der Erklärung eine** (21.09.2026: „1 klingt gut, aber erklär wieso da
überhaupt 1 stand?" — ich baute sofort; Daniel: „bevor du was änderst, erstmal frage klären").
Erst antworten, dann auf sein Weiter warten.

**Eintragen heißt aber nicht sofort bearbeiten.** Eine neue Nachricht wird erst **eingeordnet**:
Ändert sie den Ansatz der laufenden Arbeit (dann einbauen und weitermachen), ist sie kritisch
(dann die laufende Arbeit auf einen sicheren Stand bringen und wechseln), ist sie eine
eigenständige Aufgabe (dann notieren und die laufende zu Ende bringen) oder eine Korrektur
meiner Arbeitsweise (dann sofort die Regel schärfen)? **Neuheit ist keine Dringlichkeit** — wer
bei jeder Nachricht wechselt, hinterlässt nur halbe Sachen. Real am 07.09.2026: drei Prompts in
drei Minuten, drei Vollwechsel, nichts fertig; Daniel: „du sollst nicht immer wechseln, du hast
vorher an anderer aufgabe gearbeitet." Die vier Schubladen, die Abarbeitungsreihenfolge und was
ein „sicherer Stand" ist, stehen im Skill `neue-prompts-einordnen`.

**Und die Einordnung wird angesagt, bevor irgendetwas anderes passiert:** erste Zeile der
nächsten Antwort, vor jedem Werkzeugaufruf, in ein bis zwei Sätzen — wie ich den Prompt
einordne, was ich jetzt genau tue, wann der neue Punkt drankommt, und welche Wirkung er auf die
laufende Arbeit hat (auch wenn die Antwort „keine" lautet). Daniel, 07.09.2026: „es muss direkt
sofort ersichtlich sein für mich, das du verstanden hast was ich gesagt habe, und es
entsprechende wirkung haben wird." Sofort zu handeln statt es zu sagen sieht für ihn identisch
aus zu „hat es überlesen".

**Und was testbar fertig ist, wird sofort gemeldet — nicht am Ende der Liste.** Sobald ein Punkt
einen Stand hat, den Daniel ansehen oder testen kann (neue Version der Erweiterung, Deploy,
Datei zum Gegenlesen), steht das **oben in derselben Antwort**: was fertig ist, was er tun muss,
um es zu sehen, und **ob die übrigen Punkte es noch anfassen**. Nur wenn nicht, lohnt sein Blick
jetzt — sonst prüft er, was ich gleich überschreibe. Daniel, 07.09.2026: „während du noch mit
2-10 beschäftigt bist bereits parallel zu deiner arbeit schon feedback zu 1 geben … nicht erst
ganz am ende der 10 aufgaben." Formulierung und Ausnahme im Skill `neue-prompts-einordnen`.
