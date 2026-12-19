## 1. Untergrenze (einfachster denkbarer Weg)

Eine Phase **nach** `schliesseWegeAb`/`stelleZurueck` und **vor** `baueMeta` in `pipeline/bau/phasenfolge.ts` (Zeile 106, dort steht der Kommentar „Alles, was Verweise ändert, muss vor `baueMeta` stehen“) liest `horizonte-staffeln.yaml` und macht aus dem fertig gebauten Titel 158871 vier Titel:

1. **Staffel 4 bleibt der Titel 158871** (id, `ak` 14839, Slug, alle Handdaten unverändert).
2. Staffel 1–3 sind Kopien mit neuer Kennung (siehe 3c), neuem Namen („Pokémon Horizonte – Staffel N“), eigenen Streams, Releases, Terminen und Folgenliste.
3. Alles Spätere (Meta, Auslieferung, Teilen-Seiten, ICS, Kennungen, `folgen/*.json`) sieht vier normale Titel.

Warum spät: Alle Handdaten (`dub-confirmed.yaml`, `verweise-von-hand.yaml`, `watch-links.yaml`, `urteile.json` mit 45 Schlüsseln `158871|netflix|N`), alle Sammler (TOGGO, Wikipedia, aniSearch, TV-Sichtungen) und die Zuordnung `bewerteTreffer` laufen unverändert gegen **eine** Kennung. Ohne die Phase blieben nur die Abbildung auf der Oberfläche, und genau die hat Daniel verworfen.

Was die Untergrenze **nicht** spart: Wächter umschreiben (Abschnitt 3f), Meldungs-Stille (neue Titel lösen sonst „neu“-Meldungen aus), Adress- und Abo-Fragen (3a, 3b).
