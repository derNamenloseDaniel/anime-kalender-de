## Unterreihen: eigene Staffelfolge für Baki und Ghost in the Shell (18.12.2026, Auftrag staffel-unterreihen-1812)

Gemessen an `franchises.json` (Seite zeigt `staffelStaende`, Liste `staffelBeschriftungen`), Quelle je Fall: fernsehserien.de, de.wikipedia. `data/unterreihe-von-hand.yaml` setzt `neueZaehlung`; `zaehlgruppen()` schneidet dort eine Gruppe (Reihenliste „Eigene Staffelfolge“), `pipeline/bau/unterreihe.ts`, Test `check-unterreihe-zaehlung.ts`.

| Fall | angezeigt | richtig | Quelle |
|---|---|---|---|
| Baki Hanma 2021 / 2023 | Staffel 5 / „Staffel 2“ (doppelt mit Baki 2001) | Staffel 1 / 2 | fernsehserien.de/baki-hanma/episodenguide |
| Baki (2018), Raitai-Saga | Staffel 3, 4 | Staffel 1–2, 3 | fernsehserien.de/baki-2018/episodenguide |
| GitS SAC 2nd GIG, SAC_2045 S2, Arise, 2026 | „Staffel 2“ und „3“ doppelt, SAC_2045 „4“ | SAC 1–2; SAC_2045 1–2; Arise, 2026 ohne Nummer | fernsehserien.de/ghost-in-the-shell-stand-alone-complex/episodenguide, de.wikipedia SAC_2045 |
| Bleach (Suchtreffer: Disney+ zählt 1–3, fernsehserien.de 17–18), Berserk, Bakemonogatari 2, 3, Fate/Stay Night, Pokémon 16, Pretty Cure 22, 23 | doppelte Nummer | ohne einheitliche deutsche Quelle nicht entscheidbar | bleiben in `remake-zaehlung-bekannt.ts` (8) |
