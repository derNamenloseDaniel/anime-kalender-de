# Link-Vorschaubilder — Testen, Caches, Vor dem Abhaken

Teil 2 von 2 des Skills `link-vorschaubilder`; Einstieg: [SKILL.md](SKILL.md).

## Testen — nicht raten

| Dienst | Werkzeug |
|---|---|
| Facebook, Instagram, WhatsApp | <https://developers.facebook.com/tools/debug/> |
| LinkedIn | <https://www.linkedin.com/post-inspector/> |
| Bluesky | <https://bsky-og-card-preview.vercel.app/> |
| Alle auf einmal | <https://www.opengraph.xyz/> |

Ohne solche Werkzeuge: `curl -A "facebookexternalhit/1.1" <url>` holt genau das, was ein Crawler
sieht — die reine HTML-Datei ohne jedes JavaScript.

## Caches

Die Netzwerke merken sich die Vorschau **tage- bis wochenlang**. Ändert sich das Bild, zeigen sie
weiter das alte. Zwei Wege:

1. Beim Facebook-Debugger „Scrape Again" drücken (wirkt auch für WhatsApp).
2. Dateinamen ändern (`og/produkt-42.v2.png`) — wirkt überall und sofort.

**Ein Query-Anhang an der Seitenadresse (`?v=2`) umgeht den Seiten-Cache nicht**, solange
`og:url` auf die kanonische Adresse zeigt — Facebook/WhatsApp führen jede Variante auf sie zurück
und zeigen deren alte Vorschau. Erst live mit `curl -A "facebookexternalhit/1.1"` belegen, dass
der Server Neues liefert; dann bleibt nur „Scrape Again" auf der kanonischen Adresse.

Deshalb: **vor** dem ersten Teilen prüfen, nicht danach.

## Vor dem Abhaken prüfen

- [ ] Bild ist 1200×630 und über eine **absolute** URL erreichbar
- [ ] `og:image:width`/`:height` gesetzt
- [ ] Jede teilbare Unterseite hat eine eigene Datei mit eigenen Angaben
- [ ] Hash-Routen haben eine echte Teilen-Adresse bekommen
- [ ] Kein doppelter `<title>` in den erzeugten Dateien
- [ ] Mit einem Debugger geprüft, nicht nur im Browser angeschaut
- [ ] Im Produkt gibt es einen Teilen-Knopf, der **diese** Adresse kopiert — nicht die aus
      der Browserleiste
