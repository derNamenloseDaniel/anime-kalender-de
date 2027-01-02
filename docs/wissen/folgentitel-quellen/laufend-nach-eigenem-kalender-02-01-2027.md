## Laufend ist, was bei uns künftige Folgentermine hat (02.01.2027)

Messung 02.01.2027: 43 Anime-Serien mit künftigem Folgentermin, 29 mit TMDB-Serie; 16 von 24 Folgenlisten älter als 14 Tage, auch mit dem Stand des Wochenlaufs vom 28.12. noch 12. Ursachen:

- Die 6-Tage-Frist hing an TMDB: eine titellose junge Folge oder ein TMDB-Datum ab heute. TV-Wiederholungen alter Serien haben beides nicht, es blieb bei 30 bis 51 Tagen.
- Ohne Anbieter (172453, 11763) und ohne Folgenzahl und Eintrag (One Piece 21, 197619) kam eine Serie nie regulär dran.
- Der Lauf vom 28.12. steckt in einem roten PR (#8496), seine TMDB-Daten sind nicht auf `main`.

Regel jetzt: `mitKuenftigenFolgen` (Kalender ohne Filme und Discs) macht eine Serie laufend; sie ist nach 6 Tagen fällig und kommt vor Lückentiteln und Grundfälligen dran. `data:cartoon-reihen` (täglich) hängt `fetch-tmdb-folgen.ts --nur-laufende` an. Wochenlauf mit Grenze 300: 12 Abrufe mehr (rund 108 TMDB-Anfragen).
