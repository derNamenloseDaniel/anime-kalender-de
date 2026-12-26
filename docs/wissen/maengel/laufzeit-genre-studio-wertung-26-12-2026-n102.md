## `laufzeit`, `genre`, `studio`, `wertung`: was wirklich offen ist (26.12.2026, N102)

**Zählfalle:** `zeilen` in `data/maengel.json` führt auch behobene Zeilen. Am 26.12.2026 waren es 310 / 175 / 110 / 110 Zeilen, davon `offen` nur **2 / 1 / 6 / 0** (`main`, 83755fa1cc). Offen zählt `node tools/maengel.mjs` oder `zaehler.<art>.offen`, nie die Zahl der Zeilen je Art.

Gemessen an 2.946 Titeln, gegen aniSearch-Abruf, aniSearch-Einträge, archivierte Seiten, TMDB und AniList (GraphQL, 26.12.2026, 20 Kennungen):

| Art | ohne Wert | Ausnahme | offen | Ursache der offenen |
|---|---|---|---|---|
| laufzeit | 7 | 5 | 2 | 10017963, 10020137: aniSearch-Eintrag ohne `min`, kein AniList-Eintrag |
| genre | 43 | 42 | 1 | 5000004: neuer Eigentitel, TMDB-Eintrag (movie/10150) noch nicht geholt; danach füllt `genre-aus-tmdb` |
| studio | 68 | 62 | 6 | 3 im Bau verloren (unten), 5000002 ohne Quelle; 102473 und 5000004 seit [N104](offene-widersprueche-26-12-2026-n104.md) von Hand |
| wertung | 68 | 68 | 0 | keine |

- **Behoben:** 102426, 109171, 115567 haben keine archivierte aniSearch-Seite, `st` in `data/anisearch-eintraege.json` nennt das Studio (Studio Dadashow, GRIZZLY, GRIZZLY). Der Rückfall las nur das Archiv; jetzt gilt zuerst die Seite, dann der Eintrag (`seitenStudios`, `pipeline/bau/studio-aus-archiv.ts`). AniList nennt GRIZZLY als Hauptstudio, aber mit `isAnimationStudio: false`, deshalb verwirft es `titleFromMedia`.
- **Ausnahmen geprüft:** Kein Titel mit Ausnahme hat in einer dieser Quellen einen Wert. Acht aniSearch-Titel tragen nur „Unbestimmt“ oder „Ganbatte“ als Genre, das ist keines.
- **Nicht gebaut:** Laufzeit aus TMDB-Folgen. Für 10017963 stehen dort 140 Folgen zu je 11 Minuten in drei Staffeln, unser Titel hat 28: Die Folgenzahl passt nicht, der Wert wäre geraten (Regel in `data/laufzeit-hand.yaml`). Weg bleibt der Handbeleg.
