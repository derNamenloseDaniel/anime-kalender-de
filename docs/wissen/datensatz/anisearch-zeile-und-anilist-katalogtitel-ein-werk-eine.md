## aniSearch-Zeile und AniList-Katalogtitel: ein Werk, eine Zeile (09.10.2026)

Daniel fand „The Laid-Off Cheat-Granting Mage" zweimal in der Datenbank. Ursache: Die aniSearch-Zeilen (`data/anisearch-eintraege.json`, 8.261 Einträge) und der
AniList-Katalog hinter dem Schalter (`ohne-synchro.json`) kamen unabhängig voneinander in die Ausgabe; `anisearch.json` ordnet nur Titel zu, die einmal
abgerufen wurden. Gemessen am Datensatz von `main` (09.10.2026): **2.389 Paare** (gleiche MAL, Formatklasse, Jahr ±1, Folgenzahl gleich oder auf einer Seite offen), fast
alle Zeilen ohne Deutsch (`dub: '-'`) hinter dem Schalter; die Prüfung `malDubletten` sah sie nie, weil sie nur Zeilen im Hauptbestand mit AniList-Titeln in
`titles.json` vergleicht und die Ausgabe keine MAL an der Zeile trägt.

Regel (`pipeline/bau/anisearch-dubletten.ts`, aufgerufen aus `schreibeOhneSynchro`): Eine Zeile hinter dem Schalter entfällt zugunsten des Katalogtitels; steht
die Zeile im Hauptbestand oder trägt sie einen Termin (Beerus, Fool Night), entfällt der Katalogtitel. Zeilen mit Deutsch (`d`/`p`/`c`) und Zeilen aus `MAL_AUSNAHMEN`
bleiben (die Handdatei bindet sie); bei mehr als einem Treffer auf einer Seite wird nichts geraten. Die Kennung der entfallenen Zeile bekommt keine Umleitung
(`zuAk`), sie stand nur hinter dem Schalter. Zusicherung: `pipeline/check-anisearch-dubletten.ts` (Teil von `check:logic`; am Bestand `check-anisearch-dubletten-bestand.ts` in `check:bestand`), mit Übergang bis 16.10.2026, bis der
nächste Datenlauf den Datensatz neu gebaut hat.

**Cours (09.10.2026, Tougen Anki Nikko Kegon):** AniList führt 24 Folgen, aniSearch zwei Zeilen zu 12 (die zweite „… - Dai 2 Cour" ohne MAL). Gehen die Folgen der
Zeilen mit gleicher MAL, Formatklasse und Jahr (±1) in der Zahl des Katalogtitels auf, entfallen alle (`coursZeilen`); gemessen auf dem Bestand trifft das genau diese zwei.
Titel 15906 ist ein anderes Werk (MAL 50066); Tougen Anki Staffel 1 ist AniList 177474, aniSearch 19258, und die Suche findet ihn im Hauptbestand.

### Magical Explorer zweimal (09.10.2026, Nachtrag)

Daniel sah die Dublette nach dem Fix weiter: **Der ausgelieferte Bestand war seit dem 09.10.2026 00:26 nicht mehr neu gebaut worden.** Jeder Bestandsbau lief durch, wurde aber
mit „Bestand nicht übernommen" verworfen, weil `check:cr-zuordnung` „Titel nur bei aniSearch tragen keinen erratenen Weg" meldete: Seit #521 hängt der Cartoon-Zwilling
(`cartoon-zu-anime.ts`) TMDB-Anbieter (`herkunft: 'tmdb'`) an Anime-Titel, auch an aniSearch-Zeilen (Devil May Cry, Mech Cadets, ONI, Pacific Rim, YooHoo). Die Zusicherung
nimmt TMDB-Wege jetzt aus. Gemessen am Datensatz von `main`: 5.636 aniSearch-Zeilen, 2.568 Paare (1.342 über die aniSearch-Kennung des AniList-Titels, Rest über die MAL).
Zweite Lücke: aniSearch führt asiatische Web-Serien als „TV-Serie", AniList als ONA; `gleichesWerk` verglich die Formatklassen streng (Magical Explorer, Snow Eagle Lord 3,
Frontier Lord, Stepbrother …) — TV und ONA sind jetzt eine Klasse. Dritte Lücke: nur eine Gegenprobe auf dem Bestand, mit Übergang bis 16.10.; jetzt prüft der Bau selbst
(`anisearchZeilenDoppelt`, in `auslieferungsInvarianten`) ohne Übergang, dass keine Zeile ohne Deutsch neben einem AniList-Titel mit ihrer Kennung oder gleichem Werk steht.
Nach dem Bau (Näherung am Cache vom 09.10.): 2.848 Zeilen, 0 Paare. Offen und gewollt: 255 Zeilen ohne Deutsch bleiben unter gleicher MAL, weil Folgenzahl oder Format
abweichen (Mehr-Staffel, Specials: Japan Anima(tor)'s Exhibition 36 Kurzfilme, Wappi-chan 2 × 13 gegen 26); 34 Zeilen mit Deutsch warten auf die Handdatei (u. a. Rick and Morty: The Anime, Titipo 2, Ao Ashi 2).

### Undatierte Katalogeinträge veralten (The Boxer, 09.10.2026)

Der Katalog-Frischlauf holt das laufende und die kommenden Jahre sowie die jüngsten Kennungen. Ein Eintrag **ohne Startdatum mit älterer Kennung** (The Boxer,
163794, angekündigt) erreichte keiner der beiden Wege: Er blieb mit Platzhalter-Cover und falschem Herkunftsland (KR statt JP) stehen, obwohl AniList das Cover am
09.10.2026 nachgetragen hatte. 169 von 279 undatierten Ankündigungen haben eine Kennung unter 200.000. `frischeUndatierte` (`fetch-anilist-katalog.ts`) holt jetzt
in jedem Lauf alle Einträge ohne `start` nach Kennung (`id_in`, 50 je Abfrage). Offen: The Boxer ist laut anime2you (1058533, 1058606, 09.10.2026) ein Crunchyroll-Simulcast
im Original mit Untertiteln, Start unbekannt, keine Synchro genannt — für eine Ankündigung ohne Termin kennt `ankuendigungen.yaml` kein Feld (`omuAb` ist Pflicht und wird in
`vorDemStart`, `ankuendigungs-termin` und der Meldung als Datum gelesen).
