## Disney+: ein Zustand je Seite außerhalb der Prüfliste (01.01.2027)

Anlass: Daniel, 30.12.2026 (wie bei Prime, `prime-ein-zustand-je-seite-01-01-2027.md`). Auf einer Disney+-Seite, die nicht in unserer Liste stand, zeigte der Kasten nichts, und melden ging nicht. Bei beantworteten Titeln stand dagegen „trotzdem erneut melden“.

| Was wir wissen | Anzeige | Knopf |
|---|---|---|
| auf der Prüfliste | „prüfen und melden“ wie bisher | ja |
| in der Liste, erledigt | „✓ im Datensatz beantwortet“ | nein, außer die Seite hat mehr Folgen als wir |
| bei uns, aber nicht in der Liste (346 Filme, die JustWatch deutsch nennt) | „✓ schon bei uns“ | nein |
| nicht bei uns, schon gemeldet | „✓ schon gemeldet, wird noch zugeordnet“ | nein |
| nicht bei uns, nie gemeldet | „Kennen wir nicht. Anime oder Cartoon?“ | ja |
| Worker schweigt | nichts, wie bisher | nein |

- **Wer entscheidet:** `extension/disney-fremd.js`. Die 346 Filme stehen in `extension/offene-disney-weitere.js` (Kennung → Name), geschrieben vom selben Listenbau (`tools/extension-offene-disney.mjs`).
- **Gemeldet heißt je gemeldet:** `?gemeldet=<Adresse>` kennt keine Zeitgrenze; `gemeldeteHolen` in `disney.js` zählt nur ab dem Prüfstand und taugt dafür nicht.
- **Grenze:** Disney+ führt dieselbe Serie unter zwei Adressen (`/browse/entity-…` und `/series/…/…`). Zehn unserer Serien stehen unter der alten Form; öffnet jemand sie unter der neuen, heißt es „Kennen wir nicht“. Abhilfe ist die neue Adresse im Bestand.
