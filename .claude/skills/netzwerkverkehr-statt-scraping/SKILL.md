---
name: netzwerkverkehr-statt-scraping
description: "Vor Abrufcode gegen eine fremde Webseite."
---

# Erst den Netzwerkverkehr lesen, dann scrapen

Reihenfolge: 1 dokumentierte API, 2 die JSON-Abrufe, mit denen die Seite sich selbst füllt
(`page.on('response')` in Playwright, Inhalt mit ansehen), 3 erst dann HTML. Prüffrage, auch beim
**zweiten Fehler** in einer vorhandenen Auswertung: „Woher hat die Seite selbst diese Angabe?“
„Lädt nur per JavaScript“ ist kein Befund: erst Skript und XHR-Abruf benennen (06.11.2026, OFDb).
Feed- und JSON-Pfade nicht raten, sondern aus der Skriptdatei der Seite lesen (12.10.2026).

## Gemessene Fälle und Fallen

- Crunchyroll `/content/v2/…`: 70–200 ms JSON statt 5–23 s HTML, je Folge belegt. Anonymes Token
  `POST /auth/v1/token`, `authorization: Basic Y3Jfd2ViOg==`, `grant_type=client_id`. Sammelabruf
  `objects/<id1>,<id2>`. Bei Bot-Sperre (403, „Just a moment“): im Browser einmal Token holen, dann
  `fetch` in `page.evaluate`.
- Feldnamen an einem unabhängig bekannten Fall prüfen: `is_dubbed` gilt für jede Synchrosprache
  (maßgeblich `versions` mit `de-DE`); die deutsche Fassung hat eine eigene Kennung;
  `9998-11-30` heißt „nie“.
- **Region:** Cloud-Runner stehen in den USA (`eligible_region: "US"`, 693 Serien falsch gemessen).
  In der Rohantwort nach `region`/`country` suchen; `locale=de-DE` ändert nur die Textsprache.
  Aus fremder Region ist „gibt es nicht“ wertlos.
- Rohantworten archivieren, alten Weg als Rückfall hinter einem Schalter lassen.

## Grenzen

- `robots.txt` gilt auch für die JSON-Schnittstelle, mit und ohne Rendering; Netflix
  `Disallow: /` sperrt auch JSON. Danach die Nutzungsbedingungen lesen (Synchronkartei verbietet
  automatisiertes Auslesen trotz freier robots.txt).
- Takt rücksichtsvoll halten, auch wenn ein Abruf schnell ist.

## Erweiterung: in einer fremden Seite mitlesen

**Umhülle, was die Seite liest, nicht was sie aufruft:** `Response.prototype.json` und den Getter
`XMLHttpRequest.prototype.responseText`. `fetch`/`open` ersetzen oder sperren hat Netflix zweimal
lahmgelegt (NSES-UHX, „Maximum call stack“, 22.08.2026). Jede eigene Zeile in `try`, Rückgabe
unverändert, auf die eine Adresse filtern; Test stellt den Absturzfall nach (Seite wrappt selbst);
Notausschalter nennen. `PerformanceObserver` und MV3-`webRequest` liefern keinen Inhalt.

## Konsole für Daniel

`copy(…)` und `clipboard.writeText` brauchen den Benutzerkontext und scheitern am Ende einer
Promise-Kette: in ein Textfeld schreiben, dessen `input`-Handler synchron
`execCommand('copy')` ruft, dazu immer `console.log`.
