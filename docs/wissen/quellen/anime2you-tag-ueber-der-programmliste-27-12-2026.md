## Anime2You: Der Tag steht über der Programmliste (27.12.2026)

Fernsehartikel nennen den Tag einmal („Anime-Filme am 31. Dezember 2026:“), darunter Zeilen „07:30 Uhr: »Titel«“. Das Zitat der Lesung ist die Zeile, der Tag fehlte: Silvester 2026 lagen sieben Zeilen ohne Datum in `anime2you-extraktion.json`, gezählt nur als „unbelastbar: kein Tag im Zitat“ im Bauprotokoll.

Seit N135 liest `pipeline/lib/anime2you-tagzeile.ts` den Tag beim Übernehmen nach (Datumszeile, sonst der einzige Tag aus Überschrift oder Einleitung). Kein Tag bei Spanne, Takt, „heute“, zwei Tagen oder Zeilen nach Mitternacht. Probe an den 25 Altzeilen: 20 bekommen einen Tag, 5 nicht (00:20 nach Mitternacht, vier unter „Heutiges Programm“, ein Fließsatz).

Was trotzdem ohne Tag bleibt, nennt `check:bestand` als „TV-Zeile ohne Tag“ (`check-tv-zeile-ohne-tag-bestand.ts`): gelesen ab 28.12.2026, 30 Tage lang, bis ein Eintrag mit diesem Artikel, Sender und dieser Uhrzeit da ist. Zeilen mit Wochentagsangabe (TV-Guide) zählen nicht.
