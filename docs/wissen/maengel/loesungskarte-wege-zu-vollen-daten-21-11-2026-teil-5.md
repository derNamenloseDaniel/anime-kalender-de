<!-- Fortsetzung von „Lösungskarte: Wege zu vollen Daten (21.11.2026)“ (Teil 5 von 6), Teil 1: loesungskarte-wege-zu-vollen-daten-21-11-2026.md -->
| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) AniList neu holen | 9 von 40 | S | niedrig | ja (`auto-arten-2111`); **gebaut 22.11.2026 (Rang 7b)**: `lib/anilist-mangel.ts`, `data:fetch` holt einen abgeschlossenen Titel ohne Wertung oder ohne Studio trotz Cache neu (Stempel `abgerufen`, frühestens alle 2 Tage, je Lauf höchstens 100 MAL-Weg / 10 Kennungs-Weg = rund 2 Blöcke + 10 Einzelabrufe stündlich, AniList erlaubt 90 je Minute; älteste zuerst, damit der Rest reihum drankommt) |
| (a) aniSearch `st` / `info.studios` | 0 (bei allen 62 leer) | — | — | — |
| (c) Franchise | 76,6 % gleich | — | mittel | nein |
| Rest | ~93 | — | — | Ausnahme „quelle-ohne-studio“ |

**handlung-de (73 offen; 54 ohne Weg, 16 mit Synchro)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) aniSearch | 0 (41 Einträge ohne `descriptionDe`) | — | — | — |
| (a) TMDB `overviewDe` | 4 (geteilte Kennung) | — | — | nein |
| (a) Crunchyroll-Katalog über die Weg-Adresse | 2 | S | niedrig | ja, Rückfall |
| Hand (`handlung-eigen.yaml`) | 16 Synchro-Titel | M | niedrig | ja |

**kein-weg (204) und erstausgabe-ohne-weg (174; alle 174 auch in kein-weg)**

| Weg | gemessen | Aufwand | Risiko | Empfehlung |
|---|---|---|---|---|
| (a) JustWatch, TMDB-Angebote, CR-, ADN-Katalog | JW-Stream 2, JW-Kauf 1, TMDB-Angebote 4, CR 0, ADN 1 | — | — | nichts zu holen |
| (c) Regel: historische Erstausgabe | 150 ohne Publisher, Erstausgabe 1950–2009: 87 | — | — | **Entschieden 21.11.2026 (F152): Ausnahme „historisch“ verworfen.** Die Mängel bleiben Mängel und zählen in die Summe; `node tools/maengel.mjs` weist sie getrennt aus (Erstausgabe ≤ 2020, ab 2021, ohne Jahr), `--top` stellt ≤ 2020 bei gleicher Wirkung hinter neuere (Rang 9) |
| Hand | 17 mit Streamer als Publisher (Netflix 12, Crunchyroll 3, Amazon 2) — wahrscheinlich ausgelaufen | S | niedrig | belegtes „nicht mehr verfügbar“ setzen. **Umgesetzt 22.11.2026 (Ausnahme `belegtes-nein`, bei `kein-weg` und `erstausgabe-ohne-weg`):** Ist der Verlag der Erstausgabe selbst der Anbieter und verneint ein Handbeleg `available: false` ihn dort (nach dem Erstausgabe-Tag), ist es kein offener Mangel. Belegt sind 2 von 16 gefundenen: Glitter Force Doki Doki (Netflix, Handbeleg 22.08.; JustWatch-Treffer ohne Angebot, MOTN ohne Dienst) und Kaguya-sama Ishigami (Crunchyroll-DE-Katalog 16.09.). Die übrigen 14 bleiben offen: JustWatch `ohneTreffer` und fehlender MOTN-Eintrag sind Nichtauskunft, Netflix-Serienseiten sind gesperrt |

**sprachurteil-offen (59; 52 Prime)**: (a) JustWatch-Tonspur `de` bei 33, aniSearch „Deutsch, synchronisiert“ bei 48, zusammen 54 — beides nur Hinweis; Weg: Prüfliste nach diesen Hinweisen sortieren, Handbelege (`synchro-belegen`). **synchro-schwach (66, alle Prime)**: Hinweise nur bei 10; Anime2You-Belegsuche. **titel-de (32)**: TMDB-`nameDe` bei 18, aber fast alle über geteilte Kennung falsch zugeordnet, Wikidata schon gefragt; Hand. **folgenzahl-widerspruch (19)**: Hand.
