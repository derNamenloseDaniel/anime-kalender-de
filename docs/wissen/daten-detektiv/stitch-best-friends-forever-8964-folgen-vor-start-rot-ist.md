## Stitch! ~Best Friends Forever~ (8964): `folgen-vor-start` rot ist richtig, kein Fix möglich (Q6bc, 04.12.2026)

**Befund.** `pipeline/check-folgen-vor-start-bestand.ts` meldet im frischen Bau (Job 144900071677, Basis HEAD^1 ebenso) „Folgen 1–26 vor dem ersten Termin ohne Beleg“ für Titel 8964 (aniSearch 6271, Yuna & Stitch Staffel 3). Die Prüfung arbeitet wie gebaut (`pipeline/lib/folgen-vor-start.ts`: `folgenDavor` gegen `vereinteFolgen` der Handbelege `dubRanges`); die Zuordnung ist kein Logikfehler.

**Gemessen (Stand `origin/zug` 3f7386793a, nur Lesen):**
- `data/anisearch-folgen.json` Kennung 6271: 29 Folgen, Nr. 27 „Die falsche Yuna“, 28 „Der böse Klon“, 29 „Die Macht der Freundschaft“.
- `data/tv-programm.json`: 24 Disney-Channel-Sendungen „Yuna & Stitch“ (`titleId` dort noch 5027). Die ersten drei, 27.09.2026 14:50, 15:20 und 15:45, tragen genau diese drei Folgentitel; die 21 ab 04.10.2026 (Einmal begegnet, für immer Brüder … Stitch gegen Dr. van Hamsterdam Teil 2) sind Folge 1–25 von aniSearch 5037 (Titel 5027).
- Seit #5821 (Commit 028a11f5b5) führt die aniSearch-Liste statt der leeren TMDB-Platzhalterliste; der Titel-Abgleich ordnet die drei Sendungen vom 27.09. deshalb dem Titel 8964 zu, Start bei Folge 27. Davor hingen sie ohne Folgennummer ungenutzt am Programmbestand.
- `public/data/titles.json` und `releases.json` auf zug (Bau 00:26 UTC) kennen 8964 nicht; die rote Zeile entsteht erst im frischen Bau. Das Sammler-Archiv `data/cache/` fehlt lokal, den Bau konnte ich nicht nachfahren; `episodes` von 8964 ist deshalb nur aus dem Prüfergebnis (Start 27, Ende innerhalb der Folgenzahl) geschlossen, nicht gelesen.

**Warum nichts gebaut wurde.** (a) Die Zuordnung 27–29 stimmt mit den Titeln der Quelle überein. (c) Die Regel irrt hier nicht: Ob Folge 1–26 vor dem 27.09. deutsch liefen, steht in keiner lokalen Quelle (tv.de reicht nur bis 20.09. zurück und sperrt die Runner, siehe oben; fernsehserien.de ist tabu). (b) Ein Handbeleg (`dubRanges`) bräuchte eine erreichbare Quelle, die die Ausstrahlung der Folgen 1–26 zeigt; eine Websuche am 04.12.2026 fand keine (nur Hinweise, dass Staffel 3 in Japan bei Disney+ liegt). Vermutung, nicht belegt: Disney Channel zeigte Staffel 3 in den Wochen davor und schloss am 27.09. mit Folge 27–29 ab.

**Wirkung:** Die Quarantäne hält nur den Titel 8964 zurück (drei Termine am 27.09.2026, schon vergangen); sichtbar fehlt kein künftiger Termin. Die rote Zeile erbt jeder PR-Datenbau, bis ein Beleg vorliegt.

**Offen / nächster Schritt:** Ein Beleg für die Ausstrahlung von Folge 1–26 (zum Beispiel eine Disney-Channel-Programmseite oder Wayback-Kopie des Programms vor dem 20.09.) als `dubRanges`-Handbeleg unter dem Zweig `korrektur/…`, dann ist die Prüfung grün. Ohne Beleg bleibt sie rot oder Daniel entscheidet, ob der Titel 8964 dauerhaft zurückgestellt bleibt.
