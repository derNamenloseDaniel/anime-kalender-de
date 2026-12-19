## Eine Liste wird nach Entitäten gebündelt, nicht nach Ereignissen

Die Nachrichtenseite führte am 12.09.2026 eine Zeile je **Meldung**. Ein Anime
mit vier Auskünften an einem Tag belegte vier Zeilen, und die Seite wuchs, ohne
mehr zu sagen. Daniel: „pro tag max 1 eintrag je anime — alle infos zu diesem
anime … müssen unter diesem anime gebündelt aufgelistet sein. und die übersicht
muss noch kompakter, damit man nicht so viel scrollen muss."

**Gebündelt wird je Reihe, nicht je Titel.** Für den Leser ist „Lord of
Mysteries" ein Anime; dass die Specials im Datensatz ein eigener Titel sind, ist
eine Auskunft über den Datensatz. Die Meldung nennt ihren Teil in einem Feld,
statt eine eigene Zeile zu bekommen.

**Der Aufbau ist gemessen, nicht ausgedacht.** Zehn vergleichbare Listen im
Browser vermessen (`getBoundingClientRect`, nicht geschätzt):

| Seite | Zeilenhöhe | Textgrößen |
|---|---|---|
| Wikipedia, erweiterte Letzte Änderungen | 22 px | 1 |
| GitHub Activity / Commits | 64 / 71 px | 2 |
| LiveChart Schedule | 80–92 px | 2 |
| Discourse Latest | 88 px | 2 |
| Sentry Issue Stream | 119 px | 3 |

Zwei Befunde daraus tragen jede künftige Liste dieser Art:

- **Keine dieser Listen mischt beliebig viele Ereignisarten in eine Zeile.** Wer
  feste Arten hat, nimmt **Spalten** (Sentry: Events/Users; Discourse:
  Antworten/Aufrufe); wer wechselnde hat, nimmt **Chips**. Spalten ertragen
  keine schwankende Menge — Chips schon.
- **Der Zähler ist der Aufklapper** (Wikipedia „3 Änderungen", incident.io
  „6 components ⌄"), und aufgeklappt wird **inline**. Ein Hover-Popover scheidet
  aus: Auf Touch gibt es keinen Hover, und WCAG 1.4.13 verlangt zusätzlich, dass
  der Inhalt überfahrbar und schließbar bleibt.

Die Chips stehen in **fester** Reihenfolge, nicht nach Häufigkeit — sonst
springen sie von Tag zu Tag an eine andere Stelle. Und der Chip nennt die
**Art**, die Zeile die **Umstände**: „Kino 29.09." neben einem Chip „Im Kino"
wäre dieselbe Auskunft zweimal (siehe „Keine Information zweimal").

**Geprüft wird der aufgeklappte Zustand mit** (`npm run check:news`). Ein Lauf,
der nie klickt, prüft grundsätzlich nicht, was hinter einer Interaktion liegt —
und hier war genau die die Anforderung. Dasselbe Werkzeug misst die Zeilenhöhe
gegen eine Obergrenze, denn Dichte ist hier die Sache selbst und kein Stilwunsch.
