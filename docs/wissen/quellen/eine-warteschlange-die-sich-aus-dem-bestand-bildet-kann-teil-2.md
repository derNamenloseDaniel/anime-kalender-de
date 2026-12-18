<!-- Fortsetzung von „Eine Warteschlange, die sich aus dem Bestand bildet, kann eine Lücke nie schließen“ (Teil 2 von 2), Teil 1: eine-warteschlange-die-sich-aus-dem-bestand-bildet-kann.md -->
**Ein abgebrochener Bau hinterlässt dieses Gedächtnis trotzdem — gemessen am
06.09.2026.** `data/verweise-entfernt.json` wird in `build.ts` rund 430 Zeilen
**vor** dem Riegel geschrieben, der einen Titelschwund abfängt. Ein lokaler Lauf
mit älterem `data/cache/` brach dort ab („2 Titel würden aus dem Datensatz
fallen") — und die Datei war da bereits von 782 Zeilen auf zwei geschrumpft, weil
dieser Lauf weniger entfernte Verweise gesehen hatte. Committet, hätte der
nächste Bau alles wieder angelegt, was frühere Läufe als belegtes Nein entfernt
haben.

Gefangen hat es `git status` vor dem Commit; in der CI bleibt der Lauf rot und
committet nichts. **Der Riegel schützt also den Datensatz, nicht die Nebendateien
daneben** — wer nach einem abgebrochenen Bau committet, sieht den Diff der
Nebendateien durch, nicht nur den von `public/data/`.
