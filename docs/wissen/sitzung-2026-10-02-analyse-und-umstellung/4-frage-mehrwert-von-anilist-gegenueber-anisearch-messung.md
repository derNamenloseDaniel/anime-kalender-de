## 4. Frage „Mehrwert von AniList gegenüber aniSearch" — Messung

- Wo beide einen Titel führen, stimmen Basisfakten: Folgenzahl 2.572 von 2.621 gleich, Startjahr 2.520 von 2.583 gleich. Abweichungen: Sonic X (AniList 52, aniSearch 78 =
  deutsche Zählung), Hamtaro (193/296), Baki Hanma S2 (27/13), Stone Ocean Teil 2 (26/12) — **jede Quelle irrt gelegentlich**.
- aniSearch-HTML enthält Genres/Nebengenres/Tags, Cover (`cdn.anisearch.de/images/anime/cover/…_600.webp`), Bewertung, Relationen, Charaktere; unser Parser liest nur
  Sprachen, Format, Folgen, Laufzeit, Saison, Studios, Staff, Vorlage, Websites, Synonyme. Das Roharchiv (`data/anisearch-raw`, 3.190 Dateien, 30,7 MB) erlaubt Nachlesen ohne neue Anfragen
  (`npm run data:anisearch:reparse`). Kein Banner bei aniSearch (AniList: 2.123 Banner).
- **Deutsche Sprecher:** bei **582** Titeln ausschließlich von AniList, 1.164 AniList+ANN, 218 nur ANN. Daniel: aniSearch listet sie auch — bestätigt: `/anime/<id>,<name>/seiyuu`
  (Cat's Eye: Hitomi → Schaukje Könning, Ai → Silvia Missbach; Eyeshield 21: Sena → Grischa Olbrich) und per API `/{id}/characters`.
- Was AniList sonst allein liefert: Katalog der 15.147 Titel „ohne Synchro" und frühe Ankündigungen, Staffelgranularität (36+37), der Schlüssel `id` in Adressen, Favoriten (localStorage und D1),
  ICS-Kennungen, Push-Abos. **Daniel: Schlüsselwechsel ist im Aufbau verkraftbar (Breaking Change akzeptiert).**
- MAL dient nur als Brücke (MyDubList, manami, ANN). Ohne MyDubList und mit der aniSearch-Zuordnung über `/associated` entfällt es als Pflicht.
