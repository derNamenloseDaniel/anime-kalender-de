## „Auf Deutsch seit“: kein Disc-Tag, wenn die deutsche Fassung vorher lief (25.12.2026)

Anlass: Kaiju No. 8 zeigte den 03.04.2026 (Vol. 1/2), Crunchyroll führt alle zwölf Folgen auf Deutsch mit Tagen ab April 2024.

Nennt aniSearch nur den Simulcast, nimmt `setzeErstausgabe` (`pipeline/bau/09-5-0-erstausgabe.ts`) den frühesten Disc-Tag. Er entfällt jetzt samt Disc-Verlag, wenn im Repo ein früherer deutscher Start steht (`vorherDeutsch`, `pipeline/lib/frueher-deutsch.ts`):

- **eigener Termin** ohne `sprache` vor der Disc (158028: ADN 24.01.2025, Disc 22.05.2025);
- **Wikipedia-Episodenliste** mit früherer deutscher Ausstrahlung: Deren Tag gilt dann (21459 My Hero Academia: 14.03.2018 statt 30.03.2018);
- **Crunchyrolls Folgentage** (`data/crunchyroll-dub.json`), auch wo die Terminableitung die Serie verwirft („Blöcke und Titel verschieden viele“). Sie widerlegen nur, sie setzen kein Datum: Crunchyroll datiert deutsche Folgen zurück.

Welcher Crunchyroll-Block zählt: der, der den Titel oder seine Staffelnummer nennt; sonst der, der nach dem japanischen Start des Titels und vor dem der nächsten Staffel beginnt. Die Folgenzahl passt (einfach bis doppelt plus eine Sonderfolge, für zwei Cours in einem Block zählen die letzten Folgen). Nie zählen Tage vor dem 29.05.2021, Blöcke, die mit dem japanischen Ende enden (Tag der Untertitelfassung: Villainess X, 120209), und Titel unter vier Folgen.

**Ausgaben ohne deutschen Ton** sind kein Beginn (`hatDeutschenTon`, `pipeline/lib/disc-bonus.ts`): Es gelten die Tonspuren aus `data/anisearch-artikel.json`, ohne Angabe die Zusätze „(OmU)“, „(OwS)“, „(AU)“. Hat die Liste nur solche, gibt es keinen Tag (117756: britische Ausgabe vom 04.08.2025).

**Offen:** Nicht prüfbar sind Titel, deren Crunchyroll-Tage vor dem 29.05.2021 liegen oder dem japanischen Ende gleichen. Dort bleibt der Disc-Tag, bis ein Artikel den früheren Start belegt (`data/erstausgabe-von-hand.yaml`).

Prüfung: `pipeline/check-frueher-deutsch.ts`, Mutanten: `tools/mutationen/n50-erstausgabe-adn-staffel.json`.

- Falle (PR 8167): `setzeSpaetestensSeit` läuft später und machte aus dem Disc-Tag „spätestens seit“, wenn ein Beleg davor liegt. Ist der Disc-Tag schon gestrichen, fehlt ihm die Vorlage (Yaiba: Samurai Legend, 177476). Darum merkt sich `entfalleneDiscTage` die gestrichenen Tage des Laufs.
