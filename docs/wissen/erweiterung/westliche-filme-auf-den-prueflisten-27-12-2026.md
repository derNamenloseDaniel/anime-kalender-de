## Westliche Filme auf den Prüflisten (27.12.2026)

Anlass: „Ray Gunn“ (-100940009, Netflix 81756797) hat deutschen Ton, die Seite zeigte „Sprache offen“. Die Listen lasen nur `titles.json` und `cartoons.json`; 740 Filmwege bei Netflix, Disney+ und Prime trugen keine Sprachangabe.

- **Regeln:** `pipeline/lib/pruef-filme.ts`, aufgerufen über `ladeFilme` (`tools/pruef-bestand.mjs`) von den drei Listen und vom Prüfstand. Nur mit `erweitert`. Rang: Hauptbestand, Filme mit Start in den letzten zwölf Monaten, Cartoons, ältere Filme.
- **Obergrenze:** höchstens 150 Filme ohne Urteil je Anbieter, neueste zuerst; ist einer gemeldet, rückt der nächste nach. Jeder Lauf nennt die Zahl der wartenden, der beantworteten und der Filme ohne Adresse.
- **„laut JustWatch“:** Nennt JustWatch den Anbieter selbst mit deutschem Ton, zeigt die Seite das schon, und der Film kommt nicht auf die Liste (`film-justwatch` in `data/pruefliste-regeln.json`; `laut-justwatch` aus `ausblenden` nehmen, um auch sie zu messen). „Amazon Video“ ist der Kauf und zählt nicht für den Prime-Weg. Netflix nennt JustWatch nie mit Deutsch.
- **Stand 27.12.2026:** Netflix 150 auf der Liste, 28 warten; Prime 23, Disney+ 16, dort wartet keiner. Laut JustWatch deutsch: Prime 131, Disney+ 346. Ohne Adresse: Netflix 21, Prime 14, Disney+ 11.
- **Rückweg:** Der Worker verwirft negative Kennungen, zugeordnet wird über die Adresse (`ladePruefTitel`) oder die [gti der Seite](prime-meldung-ueber-die-gti-ihrer-seite-28-12-2026.md), nie über den Namen. Ein Ja steht als `dub: true` am Weg; ein Nein und „nicht verfügbar“ nehmen den Weg heraus, wie bei Titeln und Cartoons. Ablauftest: `pipeline/check-pruefliste-filme-lauf.ts`.
- **Von Hand:** `node tools/erneut-melden.mjs <Kennung>` nimmt Filme an und setzt sie auch über die Obergrenze und „laut JustWatch“ hinweg auf die Liste. `--vollauf` lässt sie aus.
