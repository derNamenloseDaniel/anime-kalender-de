## Abgebrochene Überschrift im Kasten: DD-66 (28.12.2026)

Anlass (N193, Titelansichten Herbst 2026 und Winter 2027 gelesen): Bei Aoashi stand „Folge 10 seit“ ohne Tag. Ursache: `kopfLaeuft` hielt jeden vergangenen Tag für heute, weil der Abstand im Satz für alle Tage ab heute rückwärts „heute“ heißt (`abstandGrob`); ohne Uhrzeit blieb nichts übrig. Jetzt entscheidet der Tag (`e.date === today`).

- **DD-66** (`satzOhneAngabe` in `regeln-seite-sprache.ts`): Die Überschrift endet auf „seit“, „ab“, „am“, „bis“, „von“ oder „um“. Gelesen wird jeder Titel mit Termin zur Uhr des Laufs; um 07 UTC ist die gestern fällige Folge zu sehen. Cartoons sind nicht dabei.
- **Lesen mit dem Browser:** Der Stream-Reiter bleibt von Titel zu Titel auf „Disc“, wenn er einmal gewählt wurde. Wer viele Ansichten nacheinander liest, wählt „Stream“ je Titel selbst; sonst fehlen TV-Zeilen und es sieht nach fehlenden Terminen aus.
- **Kennungen:** Die Live-Dateien tragen die eigene `ak`-Kennung, `public/data` im Repo die AniList-Kennung.
