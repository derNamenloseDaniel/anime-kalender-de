# Nicht anhalten, solange Grünes offen ist — Regel, was 🟢 heißt, Abschlussprüfung

Teil 1 von 3 des Skills `bis-nichts-mehr-offen-ist`; Einstieg: [SKILL.md](SKILL.md).

# Nicht anhalten, solange Grünes offen ist

## Die Regel

**Eine Antwort endet erst, wenn in `stand.md` nichts Erledigbares mehr offen ist (kein Footer in der Antwort).** Alles, was jetzt und ohne
fremdes Zutun erledigt werden kann, wird in derselben Antwort erledigt — nicht angekündigt, nicht
für den nächsten Prompt aufgehoben.

Daniel am 15.08.2026: *„du hast aufgehört, hör erst auf wenn es keine grünen (offenen jetzt
erledigbaren) todos mehr gibt, ich will dich nicht jedesmal anstupsen müssen."*

Ein Anstupsen ist ein Symptom. Es heißt: Die Arbeit war machbar, sie war bekannt, sie war
eingetragen — und sie lag trotzdem still. Jedes „soll ich das als nächstes bauen?" zu einer
Aufgabe, die schon auf der Liste steht und nichts Fremdes braucht, ist genau dieser Fehler.

## Was 🟢 heißt, und was nicht

🟢 ist eine Aufgabe, die **jetzt** angefangen und zu Ende gebracht werden kann: alle nötigen
Angaben liegen vor, kein Mensch und kein Fremdlauf muss vorher etwas tun, und sie fällt nicht
unter die Rückfragegründe der Regel `.claude/baum/dirigent/arbeitsablauf.md` (Geld, Außenwirkung, Server, schwer
Umkehrbares, Rechtsgrauzone).

Nicht 🟢 sind:

- **🟡 blockiert durch eigene Vorarbeit** — die Grundlage fehlt noch. Dann wird die Grundlage
  gebaut, und *die* ist das grüne Todo.
- **⏳ / 🙋** — wartet auf jemand anderen. Darauf darf angehalten werden.
- **⚙️** — läuft bereits (auch ein Subagent im Hintergrund). Ein laufender Hintergrundlauf ist
  **kein** Grund anzuhalten: Solange daneben Grünes liegt, wird daran weitergearbeitet (ich
  delegiere es oder tue den kleinen Handgriff); trifft ein Bericht ein, wird er nachgeprüft.

## Die Abschlussprüfung

Vor **jeder** Antwort, die enden soll:

1. `stand.md` und die eigene Aufgabenliste auf Erledigbares ansehen.
2. Ist etwas offen? Dann nicht antworten, sondern arbeiten.
3. Ist nichts offen? Gegenprüfen, ob wirklich nichts grün ist — oder ob etwas als 🟡 geführt
   wird, dessen Grundlage ich selbst bauen könnte. Wenn ja, ist es in Wahrheit grün.
