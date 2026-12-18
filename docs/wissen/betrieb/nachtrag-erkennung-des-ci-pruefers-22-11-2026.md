## Nachtrag-Erkennung des CI-Prüfers (22.11.2026)

`tools/pr-nachtraege.mjs` hängt außer Kommentaren mit `Nachtrag`/`Nachbesserung` am Anfang jeden Kommentar von PR-Autor und Berechtigten an, der nach dem ersten Prüferurteil steht (ohne Urteile und Bot-Kommentare). Anlass PR 4581: „Prüfer-Auflage umgesetzt …“ und „Abnahme Runde 2 … Nachtrag“ fielen durch, der Prüfer urteilte erneut „ändern“. Den Neustart des Prüfers löst weiter nur `NACHTRAG` aus (`pr-pruefer-neustart.mjs`), deshalb beginnt ein Nachtrag mit `## Nachtrag`.
