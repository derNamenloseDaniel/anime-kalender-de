# Reale Fälle aus einem Arbeitstag (11.08.2026)

*Teil des Skills `pruefen-und-belegen` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: als Anschauung, warum plausible Behauptungen falsch waren.*

## Reale Fälle — alle aus einem Arbeitstag (11.08.2026)

Fünf Behauptungen, die plausibel aussahen und falsch waren. Vier davon waren meine eigenen.

| Behauptung | Was die Prüfung ergab |
|---|---|
| „Chiikawa Folge 369 erscheint in 2 Tagen" (fremde Seite) | ADN-API direkt gefragt: 120 Folgen, Sprachcode `vostde` — deutsche **Untertitel**, keine Synchro. Zwei Fehler in einer Zeile: japanischer Folgenzähler **und** eine Synchro, die es nicht gibt |
| „17 von 20 Titeln haben deutsche Stimmen" | Stimmt als Zahl. Die Namen gelesen: Henriettas „deutsche" Stimme hieß Yuuka Nanri — die API hatte japanische Sprecher geliefert. Nur das **Lesen** fand das |
| „516 Titel ohne Beschreibung" | Zahl aus einer früheren Sitzung. Nachgezählt: 70. Sie hätte eine ganze Quellenkette gerechtfertigt, die sich nicht lohnt |
| „Die Folgenzahl wird ausgelesen" | Der Parser lief fehlerfrei — und traf bei 97 % der Titel die Laufzeit statt der Folgenzahl. Kein Fehler, kein Absturz, falsches Ergebnis |
| „robots.txt erlaubt das Auslesen" | Stimmte. Die Nutzungsbedingungen derselben Seite verbieten es wörtlich |
| „0 von 580 Serien haben eine deutsche Synchro" | Ein `limit=500` überschritt die API-Grenze von 100. Jede Anfrage kam als 400 zurück, wurde wie „nicht verfügbar" behandelt und still übersprungen. Der Lauf meldete sauber „0 Treffer" — **eine Stunde nachdem dieser Skill geschrieben war**. Aufgefallen nur, weil eine frühere Stichprobe einen Treffer hatte und der Widerspruch nicht ignoriert wurde |

**Die Nullmeldung ist der gefährlichste Messwert.** „Nichts gefunden" sieht aus wie ein
Ergebnis, ist aber meist ein kaputter Aufruf. Vor jedem „es gibt keine" gehört die Gegenfrage:
Hätte dieser Code einen Treffer überhaupt finden können? Ein einzelner bekannter Positivfall,
durch dieselbe Funktion geschickt, beantwortet das in Sekunden.

**Fehlerklassen nicht in einen Topf werfen.** `404` ist eine Antwort („gibt es hier nicht"),
`400` ist ein Fehler im eigenen Aufruf, `5xx` ein Problem der Gegenseite. Wer alle drei gleich
behandelt und stumm überspringt, verwandelt den eigenen Programmierfehler in ein plausibles
Messergebnis.
