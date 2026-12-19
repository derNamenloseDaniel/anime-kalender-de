## Wertung: Rest 108 erklärt und geschlossen (22.11.2026, Auftrag wertung-rest-2211)

Messung am selben Tag an den 108 Titeln ohne `score` (AniList-GraphQL, 25 je Anfrage; kein TMDB-Schlüssel in der Umgebung, TMDB-Stimmen nicht gemessen):

| Gruppe | Titel | Quelle | Ergebnis |
|---|---|---|---|
| AniList-Kennung (< 5 Mio.) | 50 | AniList ≥ 10 Stimmen | 48 mit Zahl (Schwelle 1/3/5/10 gleich, ≥ 20: 40), 2 ohne `averageScore`/`meanScore` |
| nur aniSearch (≥ 10 Mio.) | 55 | aniSearch-Seite 0–4 Stimmen (22 mal 0, 33 mal 1–4), kein AniList-Eintrag, keine `malId` | keine Quelle mit genug Stimmen |
| Eigentitel/Cartoon (5 Mio.) | 3 | TMDB ohne ≥ 10 Stimmen (`cartoons.ts`), keine aniSearch-ID | keine Quelle mit genug Stimmen |

Ursache des Stillstands: `fetch.ts` holte abgeschlossene Zwischenspeicher-Einträge nie neu, auch nicht ohne `stats`/`meanScore` (vor 22.11.2026); der Rückfall aus #4574 hatte nichts zu lesen. Fix: `eintragNochOffen` (`lib/anilist.ts`) holt Einträge ohne `stats` einmal neu (wie bei `countryOfOrigin`, 09.10.2026). Die 58 Titel ohne Quelle sind in der Regel `wertung` die Ausnahme `keine-quelle-mit-stimmen` (Kennung ≥ `EIGENE_ID_BASIS`). Erwartung nach dem nächsten Bestandsbau: wertung offen 108 → 2 (+ 58 Ausnahme). Beobachten: nächster Bestandsbau, dann nach einem Tag.
