## Meldung ohne Release: Frist statt Start, Kanal ohne eigene Seite (25.12.2026)

Anlass: drei Meldungen auf der Warnzeile „Meldung mit Termin und deutschem Ton ohne Release“ (Bestandsbau 11:22 UTC).

- **„Noch bis zum 4. Januar 2027“ ist ein Ende** (Anime2You 1088709, zehn Ghibli-Filme): `terminDerMeldung` (`pipeline/lib/meldungen.ts`) nahm den Tag als Start. `istFristTag` (`pipeline/lib/frist-datum.ts`) nimmt Tage hinter „bis“, „bis zum“, „bis einschließlich“ heraus, auch das Ende eines Zeitraums. Ein Artikel zu nur einem Film hätte sonst ein Release am letzten Tag bekommen.
- **Aniverse steht im Kalender als Prime-Kanal** (1088208, „Berserk – Part 2“): Der Termin war da, aus einem anderen Artikel am selben Tag. Der Wächter verglich „aniverse“ mit der Plattform Prime Video. `belegtDurchTermin` (`pipeline/lib/meldungen-ohne-release.ts`) erkennt den Kanal jetzt, nur für Anbieter ohne eigene Seite (`hatKeineEigeneSeite`).
- **Titel fehlte im Bestand** (1088208, „Das letzte Einhorn“, 1982): Weder AniList noch die Cartoon-Liste führen ihn. Er steht in `data/eigene-titel.yaml`, der Termin entsteht aus der Meldung.

Die zehn Filme stehen einzeln in `data/curated/streaming-nachtrag-2026.yaml`: geschätzter Tag (Meldetag), das Ende im Hinweis; ein Feld für das Ende eines Angebots gibt es nicht.

Prüfung: `pipeline/check-frist-datum.ts`, `pipeline/check-meldungen-ohne-release.ts`, Mutanten `tools/mutationen/n62-frist-und-kanal.json`.

**Zwei Folgen der nachgetragenen Termine**, im Bauvergleich gefunden: Nennt aniSearch nur ein Jahr („1986“ bei Nausicaä), warf der neue Termin die deutsche Erstausgabe weg; `eigenerTerminVerdraengt` lässt sie jetzt stehen, wenn das Jahr vor dem Termin liegt und der Verlag kein Streamingdienst ist. Monatsangaben („11.2014 - 08.04.2015“) zählen nicht, so führt aniSearch Viewsters Simulcasts mit Untertiteln (Log Horizon 2, Cross Ange); `verlagAlsDienst` kennt Viewster noch nicht. Und ein eigener Titel (`data/eigene-titel.yaml`) bekam „Nach 44 Jahren endlich auf Deutsch“, obwohl „Das letzte Einhorn“ seit 1983 auf Deutsch läuft: `neuJahre` lässt den Satz bei eigenen Titeln weg.
