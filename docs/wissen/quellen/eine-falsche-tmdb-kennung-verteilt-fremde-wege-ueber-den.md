## Eine falsche TMDB-Kennung verteilt fremde Wege über den ganzen Titel

Daniel am 17.09.2026 an „Your Name.": „appletv pill führt zu #2 (bug? wie ist dieser
verweis entstanden, symptom eines größeren problems?)". Der Verweis führte zu einem
anderen Film, und die Kette dahinter beginnt eine Ebene tiefer.

`fetch-tmdb-titles.ts` maß die Titelähnlichkeit gegen den **kürzeren** der beiden Namen.
„Your Name." steckt vollständig in „Call Me by Your Name" — Ähnlichkeit 1,0, und die
Kennung 398818 wurde gespeichert. An der Kennung hängt alles Weitere: JustWatch-Angebote,
Trailer, die Streaming-Availability-Daten und über `justwatchUrl` die Bezugswege. Ein
einziger Zuordnungsfehler erzeugt damit eine ganze Reihe plausibel aussehender Wege zu
einem fremden Werk.

Drei Griffe, alle am selben Tag gemessen:

- **Geteilt wird durch den längeren Namen** (`Math.max`), Schwelle 0,75. Bei Gleichstand
  gewinnt der bekanntere Treffer (`vote_count + popularity`) — der erste Fix landete sonst
  auf einem leeren Eintrag (553301) statt auf 372058.
- **Ein Fehltreffer behält die alte Zuordnung.** Vorher ersetzte ein leerer Suchlauf die
  gefundene `tmdbId`, und mit ihr alles, was daran hängt.
- **Der Altbestand wird nachgemessen, nicht gehofft.** `tools/tmdb-teilstueck-treffer.mjs`
  holt zu jeder gespeicherten Kennung die echten Titel und meldet genau dieses Muster
  (unser Titel ⊂ fremder Titel, fremde Zusatzwörter **vorn**). Über den Bestand: 16
  Verdachtsfälle, 15 davon legitime Präfixe („Wind Breaker: Staffel 2" ⊂ „Wind Breaker").

**Und ein Befund, der gegen die falsche Kennung entstanden ist, ist hinfällig.**
`fetch-justwatch-audio.ts` speichert deshalb auch am Fehlschlag die Kennung, gegen die er
lief, und fragt sofort neu, sobald sie abweicht — sonst hielte ein „nichts gefunden" die
Wiedervorlage 28 Tage auf, obwohl es einen anderen Film meinte.

**Die Prüffrage bei jedem Verweis, der zum falschen Werk führt:** *Welche Kennung hat ihn
erzeugt, und wer hängt noch an ihr?* Ein falscher Link ist selten ein Einzelfall — er ist
das sichtbare Ende einer Zuordnung.

### Ein Special erbt die TMDB-Hauptserie nicht — auch nicht im Sammler (12.10.2026)

Der TMDB-Durchlauf vom 12.10. (05:30) ordnete drei aniSearch-Specials (Fate/Stay Night UBW Prologue, SAO Alternative GGO Refrain,
Slime: Veldora’s Journal; Titel-ID ≥ 10.000.000) den Hauptserien tv/61415, 78204 und 82684 zu; im Bau trugen sie deren Anbieterwege,
und der Bestandsbau wurde rot. Die Bau-Sperre `sperreSerienTreffer` (`lib/treffer-erben.ts`) kennt nur AniList/MAL-Titel (`medien`), nicht
die aniSearch-only-Titel — und `fetch-tmdb-titles.ts` suchte jedes Nicht-MOVIE-Format unter `search/tv` und nahm den besten Namenstreffer.

- **Regel im Sammler** (`lib/tmdb-hauptserie.ts`, am Ende von `fetch-tmdb-titles.ts`): SPECIAL/OVA/ONA/MUSIC, deren TMDB-Serie auch ein
  TV/TV_SHORT-Titel unseres Bestands trägt, verlieren die Kennung samt Handlung, FSK und Anbietern (Eintrag wird `miss`, Wiedervorlage
  nach 7 Tagen) — außer Name (`nameDe` = englischer/Romaji-Name) oder Folgenzahl (`tmdb-folgen.json`) passen oder `tmdb-von-hand.yaml`
  führt den Titel. Dieselbe Prüfung wie im Bau (`darfTrefferErben`), nur eben vor dem Speichern und für alle Titel.
- **Movie:** unverändert, `search/movie` kann keine Serienkennung liefern.
- **Bestand 12.10.2026:** 45 Titel gestrichen (22 OVA, 22 SPECIAL, 1 ONA), 42 AniList-Titel, die der Bau ohnehin sperrte, und die drei aniSearch-only.
- **Reste entfernt (12.10.2026, Folge-PR):** `tmdb-poster.json` (42), `tmdb-banner.json` (45), `tmdb-folgen.json` (8), `justwatch-audio.json` (42)
  führten für diese Titel Kopien der Hauptserie (Bilder byte-gleich mit dem TV-Titel, JustWatch-Befund derselben `jwId`). Gestrichen; die Titel
  fallen auf das AniList-Cover und -Banner zurück, wo AniList keins hat (18 Titel, dazu die drei aniSearch-only) auf die Banner-Lückenliste. Poster-`null`
  (die drei aniSearch-Titel) bleibt. `check-tmdb-hauptserie.ts` hält fest: Banner und Folgenliste nur mit der Kennung aus `tmdb-titles.json`.
  Neue Abrufe kommen nicht mehr dazu (jeder Sammler geht von einer Kennung in `tmdb-titles.json` aus).
- **Offen:** Die Bau-Sperre für Titel ohne Eintrag in `medien` (aniSearch-only) ist weiter nur durch PR 906 (`13-3-1-tmdb-wege.ts`) für die Wege gedeckt.
