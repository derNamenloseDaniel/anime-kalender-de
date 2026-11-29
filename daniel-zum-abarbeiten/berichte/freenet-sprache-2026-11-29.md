# freenet meinVOD: Sprache selbst lesen? (29.11.2026, Nachtrag Dirigent 15:40)

**Ergebnis: kein Sammler gebaut; die Cloud-Sitzung erreicht freenet nicht (CONNECT 403), die Messung hat der Dirigent lokal gemacht.** Die Klasse (Sammler oder Kennzeichnung) entscheidet Daniel mit **F166**.

## Messung (Dirigent, lokal, 29.11.2026 15:40)
- **robots.txt** von freenet/maxdome: `User-agent: *` erlaubt Filmseiten und `/ajax/`, mit `Crawl-delay: 300`. Gesperrt für alle sind nur /suche/, /suche, /Search, /cgi-bin/, /admin/, /temp/.
- **KI-Bots** sind namentlich ganz gesperrt (`Disallow: /`): ClaudeBot, anthropic-ai, GPTBot, CCBot, PerplexityBot, Google-Extended und weitere. Ein Sammler mit eigener Projekt-Kennung fällt unter `User-agent: *` und ist davon nicht betroffen.
- **Filmseite ohne JavaScript:** nur eine Hülle von 6040 Bytes ohne „Sprache“; das Skript ist `js/vc.min.js`. Die Sprache steht erst nach dem Rendern auf der Seite (bei Aura „Sprache: Deutsch“, Daniels Screenshot 29.11.2026 15:36).
- **Ursache der Anzeige „laut Schwester-Shop“:** Entscheid vom 13.10.2026 (Variante A). Die damalige Begründung („robots sperrt KI-Bots, Seite leer“) stimmt nur zur Hälfte und stand ohne Wortlaut da.

## Klasse (public/data/titles.json, 29.11.2026, 2927 Titel)
- freenet-Wege mit `dubAbgeleitet: 'schwester-shop'`: **207** (207 Titel). Mit eigener Sprachangabe: **1** (Your Forma). Ohne jede Angabe: **36**.
- URLs mit Kennung `-mo<Ziffern>`: 217.

## Entscheidung F166 (Daniel)
- **A** eigener Sammler mit Projekt-UA in GitHub Actions (robots erlaubt, `Crawl-delay: 300` einhalten; Sprache erst nach Rendern oder über einen `/ajax/`-Weg; Beleg je Titel statt Ableitung).
- **B** „Deutsch“ ohne Kennzeichnung („laut Schwester-Shop“ entfällt).
- **C** bleibt, wie es ist.

## Umgesetzt in diesem PR
- Handbeleg **Aura** (Daniels Screenshot 29.11.2026) in `data/watch-links.yaml`, dort stehen die freenet-Handbelege (Muster Your Forma); `dub-confirmed.yaml` kennt keine freenet-Plattform und verwirft sie. Am Code gemessen: ein freenet-Weg mit `dubRanges` bekommt kein „schwester-shop“. Im Bau noch nicht gesehen (kein Datenlauf in der Cloud); nach dem nächsten Bestandsbau Aura im Panel prüfen.

## Stufe 5: warum „robots sperrt, Seite leer“ nie nachgemessen wurde
`quellen.md` (13.10.2026) und `schwester-shop.ts` stellten robots-Sperre und leere Seite als Tatsache hin, ohne Wortlaut, Datum, Abrufbeleg. Die Prüfkette prüft Regeln am Datensatz, nicht die Behauptung hinter der Regel.

## Rückblick
- Gut: Klasse ohne Netz zählbar; die lokale Messung des Dirigenten schließt die Lücke.
- Schlecht: Die Begründung vom 13.10. stand 47 Tage ungeprüft.
- Veraltet: Der Satz „robots sperrt, ohne JavaScript nichts“ in `quellen.md` (13.10.2026) ist jetzt präzisiert.
