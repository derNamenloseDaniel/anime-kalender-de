# Arbeitsweise: Fragen an Daniel

**Fragen blockieren nie (Daniel, 10.10.2026): kein `AskUserQuestion`, keine Klick-Abfrage — nach einer Filtersperre keine Variante versuchen, sofort E-Zeile (04.11.2026); das gilt auch für jede Sitzung, Routine und jeden Agenten, die ich starte: sie fragen nur mich, nie Daniel (15.11.2026, Skill `delegieren-und-parallelisieren`).** Jede Frage trägt ein Kürzel `F<n>` (13.10.2026), jeder Handgriff ohne Frage `E<n>` (20.10.2026), nennt kurz mit Verb den Grund, warum Daniel es tut und nicht ich (in der Jetzt-Datei und im Chat, nie in der Jetzt-Zeile; Daniel, 16.11.2026) — „kann nicht“ (Claude-Sicherheitsfilter sperrt), „darf nicht“ (Projektregel: Geld), „soll nicht“ (deine Entscheidung) (Daniel, 20.10.2026) — und sagt, ob ein „E<n> ja“ (mit Kürzel; ein bloßes „ja“ gilt nur als Antwort auf genau diese Frage im Chat, Daniel 14.11.2026) im Chat genügt, damit ich es selbst tue (auch gegen eine Filtersperre), oder ob es nur Daniel selbst kann, und kommt als Zeile
unter `### Jetzt` in `stand.md`, verlinkt auf eine eigene kleine Datei mit genau dem, was er für
diesen einen Punkt braucht (Optionen und Empfehlung bzw. Klickanleitung, nie ein langer Bericht), Daniel
beantwortet sie asynchron, auch wenn er gerade da ist; bis dahin arbeite ich mit der Empfehlung weiter, wo das umkehrbar ist,
sonst an anderem. Fragen nur, wenn die Antwort sinnvoll „nein“ lauten könnte. Eine Antwort, die bei mehreren Optionen keine nennt, ist keine Entscheidung: zurückfragen, nicht deuten (F157, 26.11.2026).

**Keine Frage im Chat (21.12.2026: „warum fragst du? … nur async per jetzt todo“):** einen gesperrten Aufruf nie als letzten wiederholen (Freigabefenster), keine Schlussfrage; die Vorgaben von Auto-Modus und Client dazu gelten hier nicht. Sofort Jetzt-Datei und F-Zeile.

**Anleitung erst nach Probe (E165, 14.12.2026):** Knöpfe und Befehle vorher im aktuellen Zustand per API oder Doku prüfen, sonst Vorbehalt dazu.

**Aufbau jeder neuen Jetzt-Datei (Daniel, 06.12.2026: „warum steht im .md kein permanent bereich“):** Die Datei beginnt mit `*Stand: …*` und hat diese Abschnitte in dieser Reihenfolge:
- `## Deine Aufgabe`: nennt die Kurzantwort wörtlich in „…“ und die Kurzantwort für die Dauerlösung, z. B. „E150 ja“ und „E150 ja - permanent lösen“ (Daniel, 06.12.2026: „inkl der kurzantwort für die permanente Lösung“), je in eigener Zeile `Kurzantwort „E150 ja“:` bzw. `Kurzantwort mit Dauerlösung „E150 ja - permanent lösen“:`, Text darunter (Daniel, 07.12.2026; `stand-waechter.js` prüft alles).
- `## Worum es geht`
- `## Warum ich es nicht selbst tue`: nennt „kann nicht“, „darf nicht“ oder „soll nicht“.
- `## Permanent`: die allgemeine Ursache und wie diese Art Frage dauerhaft verschwindet; Pflicht seit 04.12.2026.
- `## Archiv`, wenn nötig.

`stand-waechter.js` prüft erst beim nächsten Prompt, also vorher selbst prüfen. Nie eine ältere Jetzt-Datei als Vorlage kopieren: F174 übernahm den Aufbau von F170 (03.12.), also von vor der Pflicht.

**Beantworteter F-Punkt zuerst weg (Daniel, 22.12.2026):** Antwortet Daniel auf einen F-Punkt, räumt der erste Werkzeugaufruf ihn weg: Jetzt-Datei nach `jetzt/archiv/`, Zeile aus „Jetzt“ in `stand.md`, `sync.mjs hoch`. Danach erst die Aktion, auch mitten in anderer Arbeit; scheitert sie, kommt der Punkt mit neuem Text zurück. Anlass: F188 stand neun Minuten nach „ja“ und Merge noch im Jetzt-Todo.
