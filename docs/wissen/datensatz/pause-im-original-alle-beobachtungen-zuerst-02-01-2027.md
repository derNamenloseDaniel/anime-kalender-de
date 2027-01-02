## Sendepausen zu Neujahr: drei Gründe, warum der Kalender sie nicht kannte (02.01.2027, N249)

Anlass: Gegenlesen des Kalenders 02. bis 24.01.2027 gegen Anime2You. Die Regel „Synchro folgt den Pausen des Originals“ ([15.10.2026](synchro-fortschreibung-nach-den-originalterminen-15-10-2026.md)) gab es, drei Serien standen trotzdem falsch:

- **Die sieben Ritter des Königreichs der Marronniers** (Prime): TMDB kannte Folge 13 am 09.01., der Kalender zeigte sie am 02.01. Die Tage der Prime-Seite (`setzeFolgentage`) kamen erst nach der Tabelle dazu, die Regel sah zwei statt elf Beobachtungen. Jetzt stehen beide in `10-komplettabwurf.ts`, erst die Tage, dann die Tabelle.
- **Magic Knight Rayearth (2026)** (Crunchyroll): Der TMDB-Stand war vom 04.11. Titel ohne bekannte Folgenzahl las der Abruf nie wieder (`waehleAbrufe`, `episodes ?? 0`). Mit vorhandenem Eintrag zählt „unbekannt“ jetzt als Serie; Langläufer ohne Eintrag (One Piece, Conan) bleiben draußen.
- **PSYREN** (Crunchyroll): AniList zählt zur Pause nur die zehn Folgen davor, der Kalender nannte Folge 10 das Finale. Führt aniSearch die Staffel als „Pausiert“ mit mehr Folgen und späterem Ende, gilt aniSearch (`uebernehmePause`, `03-3-anisearch-und-titel.ts`). Am 02.01. traf das genau einen Titel.

**Meldung schneller als TMDB:** `data/original-termine.yaml` nimmt den japanischen Tag nach der Pause auf (Folge, Tag, Quelle, Wortlaut). Die Zeile gilt, solange TMDB vor der Meldung gelesen wurde oder keinen Tag nennt. Der deutsche Tag bleibt „≈“.

**Kurzadresse:** Aoashi Staffel 2 hängt an `/de/aoashi` ohne Serienkennung, `trageFolgenTageNach` und die Wache `schaetzungTrotzKatalog` übersprangen sie; Folge 9 und 10 mussten von Hand nach. `serieZurAdresse` findet die Serie jetzt über dieselbe Adresse im Abruf.

**Nicht geändert, mit Grund:** „Synchro offen“ bei zwei Aniverse-Starts (Kennung 15617 am 07.01., 5571 am 14.01.): Anime2You nennt Deutsch, die Messungen davor nur Originalton. Dieselbe Lage war am 26.11.2026 falsch ([Last Boss Queen](handbeleg-nein-nach-dem-starttag-widerlegt-den-deutschen.md)), darum entscheidet die Messung ab dem Starttag.
