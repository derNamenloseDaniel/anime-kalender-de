## Unzuordenbare Folgen mit Live-Bezug: L1, L2, L3 (16.10.2026)

Gemessen nur an Repo-Daten (`data/tmdb-folgen.json`, `data/anisearch*.json`, `data/dub-confirmed.yaml`, `data/adn-raw`, `data/meldungs-auffaelligkeiten.json`). `data/prime-unzugeordnet.json` hält nur Adresse, Titel, Grund und Folgenzahl, nicht die gemeldeten Folgentitel; die liegen in D1 (Meldungskopie nicht holbar). Der Zuordner lässt sich deshalb nicht auf der Datei laufen lassen; belegt ist die Wirkung an Anker-Abdeckung und an einer Simulation mit den ADN-Rohdaten von Dorohedoro.

### L3 (gebaut)
- TMDB als zweiter Anker gab es schon (`sammleAnker`, PR 1352). Zwei Lücken blieben:
  1. `ordneUeberAnker` nahm den ersten Anker mit mindestens einem Treffer. Dorohedoro Staffel 2 (ADN-Rohdaten, 11 Folgen): aniSearch 1 Treffer, TMDB 8. Jetzt gewinnt der Anker mit den meisten Treffern, bei Gleichstand der frühere.
  2. Titel ohne eigenen TMDB-Eintrag (Staffeln, die TMDB unter dem Reihenkopf führt) hatten keinen TMDB-Anker. `tmdbFuerTitel` nimmt den Eintrag des Reihenkopfs, wenn genau eine Staffel zu Folgenzahl, gleichem Startjahr (Nachbarjahr nicht: Attack on Titan 3 und Food Wars Third Plate bekamen so die falsche Staffel) und Folgenlaufzeit passt (höchstens 8 min Abweichung vom Median; angenommene Titel max. 6, Akame ga Kill! Theater 23). 161 von 2.921 Titeln gewinnen so einen Anker (179 ohne Jahresprobe).
- Pokémon Reisen (112153) bleibt offen: Keine TMDB-Staffel hat 136 Folgen (Reisen liegt in TMDB-Staffeln 23 bis 25 der Serie Pokémon mit 48 + 42 + 57 = 147 Folgen). Eine Zuordnung dort bräuchte Staffelbündel und eine Zählung über Staffelgrenzen; das wäre geraten.
- Dorohedoro (ADN, 15 Folgen): ob die 15 gemeldeten Folgen jetzt treffen, ist ohne ihre Titel nicht zu sagen. ADN führt Staffel 1 (12 plus OVA) und Staffel 2 (11) unter einer Adresse; TMDB-Titel sind bei mehreren Teilen mit " / " verbunden (Segmente), ADN nennt nur den ersten Teil. Mögliche Folgearbeit: Segmente als zusätzliche Schlüssel.

### L1: Prime-Adresse B0CJQDVS5H "Pokémon" (nicht zugeordnet, keine Änderung)
- Die Adresse ist keine Titelseite, sondern der Prime-Kanal "pokemonde" (aniSearch führt sie als `primevideo-channel-pokemon-de`; Handbelege tragen "Kanal-Titel", Abo `pokemonde`). Der Kanal enthält die ganze Reihe in Prime-Staffeln zu 10 bis 14 Folgen.
- Kandidaten mit Beleg: Titel 527 (Pokémon, 276 Folgen; Meldung 6642) und 97634 (Sonne & Mond, 146 Folgen; Meldung 8961); Handbelege für beide stehen in `data/dub-confirmed.yaml` (Zeilen 7029, 16449, 20415). Weitere Staffeln desselben Kanals (z. B. B0CGMVVT8X) hängen an denselben Titeln.
- Nicht eindeutig: Je Eintrag (10 bis 14 Folgen) fehlt der Folgentitel, um die Prime-Staffel einer TMDB-Staffel zuzuordnen; dafür braucht es die Rohfolgen aus D1. Amazons Sprachangabe ist auf Kanal-Titeln kein Beleg. Gebaut wurde nichts.

### L2: Netflix Dangers in My Heart und Vinland Saga, 62 Folgen (nur geprüft)
- Vinland Saga (24 Folgen, 101348 und 136430): TMDB hat für beide Staffeln je 24 Folgen mit deutschen Titeln und Daten, Netflix meldet "Folge n". Ein Platzhalter ist kein Titelanker, die Laufzeit (je rund 24 min) und die Länge trennen die Staffeln nicht. Ohne Datum der Netflix-Zeilen trägt kein Anker; ein Erscheinungsdatum bei Netflix ist das der Plattform, nicht die Erstausstrahlung.
- Dangers in My Heart (25 Folgen, 153152 und 166216): TMDB Staffel 1 führt alle 25 mit deutschen Titeln; die zwei Cours trennt eine Datumslücke (18.06.2023 bis 07.01.2024). Netflix meldet "Karte n: …". Trägt das, wäre es ein Titelanker; ob "Karte"-Titel zu den TMDB-Titeln passen, ist ohne die Rohfolgen aus D1 nicht prüfbar. Eine Zuordnung nach Position bleibt gestrichen.
- Aussage: Vinland (24 Folgen) trägt kein Anker aus den vorhandenen Daten. Dangers (25 Folgen) möglich, aber unbelegt; entscheidet sich an einer Stichprobe der Netflix-Titel nach `meldungskopie holen`.
