<!-- Fortsetzung von „Die Erweiterung zählt zweistellig — und hinten“ (Teil 2 von 3), Teil 1: die-erweiterung-zaehlt-zweistellig-und-hinten.md -->
### Zweiter Ausfall, 24.09.2026: der Melde-Durchgang und ein Index, der fehlte

Um 19:45 war das Tageskontingent wieder weg. Diesmal zeigte `wrangler d1 insights` den Täter
sofort (liest Analysedaten, **nicht** die Datenbank — kostet also kein Kontingent):

```
CLOUDFLARE_API_TOKEN=… npx wrangler d1 insights anime-kalender --config wrangler.toml \
  --sort-type sum --sort-by reads --timePeriod 1d --limit 8 --json
```

`SELECT DISTINCT plattform, url, staffel FROM pruefung WHERE … gemeldet_am > ?1` (Prüfstand,
`?stand=1`) lief 1.834-mal und las **9,2 Millionen** Zeilen. Der Cache davor hält, bis jemand
schreibt — und der Melde-Durchgang schrieb an diesem Tag rund tausend Meldungen, jede verwarf ihn.
Ohne Index auf `gemeldet_am` las jede Neuberechnung die ganze Tabelle. Migration 037 legt einen
deckenden Index an. **Der Cache schützt nur, solange selten geschrieben wird;** wer einen
Schreibstrom plant (Durchgang, Massenmeldung), prüft vorher die Abfragen hinter dem Cache.
Außerdem nimmt D1 bei aufgebrauchtem Kontingent **auch keine Migration** an — der Index kommt
erst nach Mitternacht UTC. Und `fetch-pruefungen.ts` beendet den Bestandslauf bei HTTP 5xx seitdem
gelb statt rot.

Dazu am selben Abend: `?stand=1` wird beim Schreiben nicht mehr verworfen (hält 60 s, Ausnahme in
`tools/worker-cache-pruefen.cjs`), und Migration 038 legt Indizes für die Status-App
(`lauf_status (workflow, zustand, gemeldet_am)`, 886.000 Zeilen am Tag) und das Löschen je
Rohfolge (`prime_folge (gti)`, 280.000) an. **Nach dem Einspielen mit `d1 insights` nachmessen**
— die Wirkung ist bis dahin geschätzt, nicht gemessen.

Zweite Runde am selben Abend, aus der vollständigen Liste (`--limit 25`, Summe 11,1 Mio. Zeilen):
Jede Meldung zählte danach alle offenen Meldungen nach (`COUNT(*)`, 560.000 Zeilen, Ergebnis las
niemand) — entfernt. Jede Meldung schickt außerdem ein Ereignis „pruefung", und die Status-App holte
darauf auch die Läufe neu; dazu fragte sie während eines Laufs alle 5 Sekunden, auch bei stehendem
Push-Kanal, und ein hängender „läuft"-Eintrag hielt das stundenlang am Laufen (2.313 Abrufe,
714.000 Zeilen). Beides in `C:\code\ai\__assets\tools\lauf-status\index.html` behoben; greift
nach einem Neustart der App. **Merksatz: Ein Ereignis je Schreibzugriff ist ein Lesezugriff je
Zuhörer** — wer Ereignisse sendet, prüft, was die Empfänger darauf abfragen.
