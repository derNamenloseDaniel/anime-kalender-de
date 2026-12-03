# A2 PR 5768 (adn-clannad), 03.12.2026

- Vergleich `ordneBloeckeZuStaffeln` origin/zug gegen Kopf 22c48b61e auf 119 ADN-Serien (`data/adn.json` + `adn-catalog.json`, Titel aus `public/data/titles.json`): genau 1 Änderung, Clannad (655): 24→CLANNAD, 25→After Story; vorher fiel der 25er-Block heraus.
- Beleg: ADN-`seasonReference` `clannad_tv`/`clannad_tv2`; 23+1 OVA = 24, 24+1 OVA = 25 (MAL 4059, 6351, Wikipedia).
- Gunslinger Girl (190): Blöcke 13 und 15, Staffeln 134 (13) und 3231 (13); Zuordnung alt = neu, keine Änderung.
- Kein weiterer Fall, der nur durch die Toleranz neu zugeordnet wird; Toleranz bleibt, kein Code-Push nötig.
- „Nachtrag“-Kommentar auf 5768 über REST gepostet (`gh pr comment` scheitert an GraphQL-Sperre). Vergleichsskript lag nur im Scratchpad, nicht im Repo.

## Rückblick
- gut: Alt-Fassung per `git show origin/zug:…` in eine Temp-Datei und beide Funktionen im selben Skript aufrufen — Vergleich in einem Lauf.
- schlecht: `data/cache` fehlt in der Cloud; Titelstand kommt aus dem fertigen `titles.json`, nicht aus Bauphase 07.
- unerwartet: Gunslinger Girl war schon vor dem PR unscharf zugeordnet (alter Pfad), die Sorge aus dem Kettenlog betraf Staffel 1, nicht den 15er-Block.
- Vorschlag: den Vergleich als `tools/adn-zuordnung-vergleich.mjs` ablegen (zwei Hashes, Bestand), wenn die Toleranz noch einmal angefasst wird.
- veraltet: Auftragsvorlage `gh pr comment` → `gh api …/issues/<n>/comments -F body=@datei`.
