<!-- Fortsetzung von „Eine falsche TMDB-Kennung verteilt fremde Wege über den ganzen Titel“ (Teil 8 von 12), Teil 1: eine-falsche-tmdb-kennung-verteilt-fremde-wege-ueber-den.md -->
### Ein „Widerspruch" zwischen Quelle und Handprüfung ist oft ein Zeitversatz

`npm run check:quellen` meldete am 09.09.2026 einen falsch negativen Befund:
„Kill Ao" (198113) — die Crunchyroll-Quelle sage nein, die Handprüfung deutsch.
Nachgesehen stehen dort **zwei** Handprüfungen, und beide sind richtig:

| Datum | Befund | Daniels Wortlaut |
|---|---|---|
| 24.08.2026 | `dub: false` | „auf crunchy gibt es fuer kill blue keine synchronisierte folge" |
| 07.09.2026 | `dub: true`, Folgen 1–8 | „crunchy und netflix haben 1-8" |

Dazwischen ist die deutsche Fassung erschienen. Der Quellenbefund in
`data/crunchyroll-dub.json` trägt `geprueftAm: 2026-08-22` — er ist nicht
falsch, sondern **älter als die Wirklichkeit**.

**Die Lehre gilt jeder Robustheitsprüfung dieser Art:** Sie hält zwei Aussagen
gegeneinander, die zu **verschiedenen Zeitpunkten** entstanden sind. Bei einer
laufenden Serie ändert sich die Antwort während der Ausstrahlung — genau
deshalb wird jede Warteschlange nach dem Alter gebildet und nicht nach „schon
beantwortet" (siehe „Ein Abruf, der nur ergänzt, veraltet zwangsläufig").

**Der Prüfgriff, bevor ein Widerspruch untersucht wird:** die beiden
Zeitstempel nebeneinanderlegen. Liegt die Handprüfung nach dem Quellenabruf und
lief die Serie dazwischen weiter, ist der Fall geklärt und niemand hat sich
geirrt. Erst wenn die Quelle **jünger** ist, lohnt die Suche nach einem Fehler.

`check:quellen` gehört bewusst nicht zu `check:vor-commit`: Ein solcher Befund
macht keinen Lauf rot, und das ist richtig so.

### aniSearchs Amazon-Links veralten — JustWatchs nicht (19.09.2026)

Daniels Prüfliste-Durchgang in der Nacht zum 19.09.2026: **37 von 37** Prime-Adressen, die nur aniSearch kannte (Partnerlinks `tag=anisearch.de-21`, sieben noch im Format `exec/obidos/ASIN/…`), waren bei Amazon tot. JustWatch kannte zu **20** davon eine aktuelle, andere Prime-Adresse; bei 12 führte aniSearch selbst eine zweite Kennung im Prime-Kanal (Crunchyroll/Aniverse) — und die stand längst als eigener Weg „Amazon Prime (Crunchyroll)“ auf der Seite (`watchLinks`, bewusst getrennt von den Prime-Verweisen, weil bei Kanal-Titeln Amazons Sprachangabe kein Beleg ist). **Korrigiert 19.09.2026, 11:05:** Meine erste Lesart „nie verwendet“ kam aus einer Auswertung, die nur `streams` ansah; ein Umbau darauf (10:48) war überflüssig und ist zurückgenommen. Prüfgriff: Wer fragt, ob ein Weg fehlt, sieht in `streams`, `entfernteStreams` **und** `watchLinks` nach. **Einordnung:** aniSearch ist eine gute Quelle für „gibt es das auf Deutsch", eine schwache für die aktuelle Amazon-Adresse. JustWatch pflegt Adressen laufend, übernommen wird trotzdem nur mit Gegenprobe (Pokémon Weiß/Schwarz, 17.09.2026). Folge: Eine aniSearch-Amazon-Adresse ohne jede weitere Bestätigung ist vor der Prüfung verdächtig, nicht neutral.

### TOGGO nennt je Folge ihr freies Fenster — und das ist nicht überall eine Woche (19.09.2026)

toggo.de ist eine JavaScript-Anwendung; die Folgenliste kommt von `production-n.toggo.de/api/assetstore/vod/asset?expand=false&filter=type[episode]&filter=series_id[VSE…]&size=500` (Serienkennung aus unserer Adresse `…-vse446`). Je Folge drei Fenster: `catchup_*` (frei nach TV-Ausstrahlung), `fvod_*` (frei auf Zeit), `svod_*` (Abo — bei Daima ab 25.09. bis 2030, das ist RTL+). Gemessen: **Daima** — jede Folge genau 7 Tage frei (21:37 bis 21:15 eine Woche später), auf der Seite deshalb nur 14–18. **Boruto** — 30 von 292 Folgen frei bis 31.12.2026, je Staffel fünf. Wer „TOGGO zeigt nur die letzten Folgen“ als Regel annimmt, liegt bei Boruto falsch — gemessen statt angenommen. `robots.txt` der API: `Disallow: /` und `Allow /api/` ohne Doppelpunkt; Daniel hat am 19.09.2026 entschieden, das als Freigabe zu lesen. TOGGO zeigt ausschließlich deutsche Fassungen (Daniel) — der Weg trägt immer „DE ✓“. Abruf: `pipeline/fetch-toggo.ts`, Anzeige: `web/src/lib/toggo.ts`.
