---
name: netzwerkverkehr-statt-scraping
description: "Bevor Abrufcode gegen eine fremde Webseite entsteht: erst API, dann Netzwerkverkehr (XHR/JSON), HTML zuletzt; Token, Bot-Sperre."
---

# Erst den Netzwerkverkehr lesen, dann scrapen

## Die Regel

Bevor ein Scraper entsteht, wird in **dieser** Reihenfolge geprüft:

1. **Gibt es eine dokumentierte API?** Suchbegriff `<domain> api documentation rate limit`.
2. **Woher holt die Seite selbst ihre Daten?** Fast jede moderne Seite ist eine
   JavaScript-Anwendung, die ihren Inhalt über JSON nachlädt. Diese Schnittstelle ist da,
   auch wenn niemand sie dokumentiert hat.
3. **Erst wenn beides nichts ergibt: das gerenderte HTML lesen.**

**Punkt zwei ist der, den man überspringt.** „Es gibt keine öffentliche API" heißt nur, dass
keine dokumentiert ist — nicht, dass keine existiert.

## Wann

Bevor Abrufcode gegen eine fremde Webseite entsteht und bevor ein vorhandener Scraper weiter ausgebaut wird.

## Schritte

1. Dokumentierte API suchen (siehe „Die Regel“ oben).
2. Netzwerkverkehr der Seite mitlesen: am Ergebnis ansetzen, nie am Aufruf (`fall-und-mitlesen.md`).
3. Token, Bot-Sperre und Abrufort klären: Direktabruf scheitert oft, aus dem Browser heraus nicht (`token-grenze-und-fallen.md`, `abrufort-zwischenablage-und-geltung.md`).
4. `robots.txt` und Nutzungsbedingungen prüfen, auch ohne Rendering (`robots-prueffrage-und-vorhandener-weg.md`).

## Harte Regeln

- Vor jedem Scraper die Prüffrage: „Woher hat die Seite selbst diese Angabe?“ Wer sie nicht beantworten kann, hat den Netzwerkverkehr nicht angesehen.
- HTML lesen ist der letzte Weg, nicht der erste.
- Ein vorhandener Weg wird genauso geprüft wie ein neuer.

## Teile

- [fall-und-mitlesen.md](fall-und-mitlesen.md) — Crunchyroll-Fall, Mitlesen des Netzwerkverkehrs, am Ergebnis ansetzen
- [token-grenze-und-fallen.md](token-grenze-und-fallen.md) — Token, Direktabruf vs. Browser, vier reale Fallen
- [abrufort-zwischenablage-und-geltung.md](abrufort-zwischenablage-und-geltung.md) — Abrufort, Ergebnisse in die Zwischenablage, was trotzdem gilt
- [robots-prueffrage-und-vorhandener-weg.md](robots-prueffrage-und-vorhandener-weg.md) — gilt robots.txt auch ohne Rendering, Prüffrage vor jedem Scraper, vorhandener Weg
