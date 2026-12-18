## Prüfliste für alle Pillen-Lücken, hinter einem Schalter (11.10.2026)

Anlass (Daniel, 11.10.2026): Alle Anbieter-Pillen ohne Haken oder ohne belegte Folgenzahl sollen auf die Prüfliste.
**Messung** (echte Pillen-Funktion `folgenAuskunft`, `pipeline/pillen-luecken.ts`; Netflix / Prime / Disney+):

| Bestand | Wege mit Lücke | davon auf der Liste (heute) | mit Schalter `erweitert` |
|---|---|---|---|
| Hauptbestand | Netflix 10, Prime 4, Disney+ 0 | Netflix 8, Prime 1 | alle bis auf Golden Wind (Kanal-Titel, Prime zeigt dort ohne Abo keinen deutschen Ton) |
| Cartoons (TMDB) | Netflix 254, Prime 120, Disney+ 183 | 0 | Netflix 238, Prime 108, Disney+ 168 |
| ohne Adresse (nicht öffnbar) | Cartoons: Netflix 16, Prime 12, Disney+ 15 | | bleiben außen |

Der Hauptbestand fehlt fast nur bei Haken-losen Wegen; die Masse sind die 557 Cartoon-Wege, deren Pillen weder Haken noch Folgenzahl tragen
(`dub` fehlt, TMDB nennt nur den Anbieter). Hauptbestandswege mit Haken, aber ohne Folgenzahl (laufende Serien ohne Bereiche: Detektiv Conan,
Shin-chan, Cyberpunk: Edgerunners 2, Fool Night) kommen als Verdachtsquelle `folgenzahlFehlt` (`tools/verdacht.mjs`) auf die Liste.

- **Schalter:** `data/pruefliste-regeln.json`. `erweitert: false` (Vorgabe) lässt die Listen unverändert; `true` schaltet Cartoons, Folgenzahl-Lücken und
  Rangordnung zu (`tools/pruef-bestand.mjs`, Zuordner `pipeline/lib/pruef-titel.ts`). Die Listen in `extension/offene-*.js` erzeugt der tägliche Bestandsbau;
  der Schalter allein genügt, der Browser sieht sie nach Neuladen der Erweiterung. `PRUEFLISTE_ERWEITERT=1` schaltet nur für einen Lauf zu.
- **Reihenfolge:** Hauptbestand vor Cartoons, darin laufende/aktuelle zuerst, dann neuere vor älteren; gilt für die Listen und für `ziele` in `pruefstand.json`
  (die erweiterungsinterne Netflix-Liste sortiert selbst nach Titel).
- **Quelle und Vertrauen:** Jeder Eintrag trägt `quelle` (`justwatch` = JustWatch nennt den Anbieter mit deutschem Ton, `tmdb` = TMDB führt ihn nur auf,
  `datensatz` = Urteil im Bestand, `keine` = kein Urteil) und `vertrauen` (Vorgabe überall `ungeprueft`). Setzt die JustWatch-Quellenprüfung eine Quelle auf
  `hoch` und steht `hoch` in `ausblenden`, kommen deren Wege nicht mehr auf die Liste — ohne Code. Wege ohne Urteil (`keine`) werden nie ausgeblendet.
  **Seit 11.10.2026 `justwatch-regel`:** ein Prime-Weg mit `dubQuelle: 'justwatch'` („Deutsch laut JustWatch", Vertrauensregel `pipeline/lib/jw-vertrauen.ts`,
  99,4 % richtig bei n = 468) trägt diese Quelle mit Stufe `hoch`. Vorgabe weiter: nichts ausblenden (`ausblenden: []`) — `["hoch"]` blendet genau diese Wege aus
  (nur mit `erweitert`). Cartoons bleiben bei `justwatch` / `ungeprueft`, bis Daniels Stichprobe (50 + 50) vorliegt. Gibt es einen JustWatch-Irrtum über der Grenze
  (Bericht: Fruits Basket bei Crunchyroll), setzt man `justwatch-regel` auf `ungeprueft` zurück.
  **Seit 16.10.2026** gilt die Prime-Vertrauensregel nicht mehr: `dubQuelle: 'justwatch'` steht an jedem Anbieter, an dem JustWatch an genau
  der Seite des Wegs „de“ nennt (`pipeline/lib/jw-seite.ts`, quellen.md „JustWatch-Ton je Seite“). Mit `dubHintOnly` ist es nur ein Hinweis
  (Mehrteiler, mehrere Staffeln, Wächter); `quelleVon` in `tools/pruef-bestand.mjs` zählt beide noch gleich als `justwatch-regel`.
- **Staffel-Unschärfe:** Cartoon-Serien tragen `staffelUnscharf: true` und `hinweis` (TMDB zählt Gesamtfolgen; der Anbieter kann anders schneiden, z. B.
  Avatar Buch 1–3). Die Erweiterung zeigt das Feld noch nicht (nur `pruefstand.json` `ziele[].hinweis`); der Zuordner ordnet nur zu, wenn die Folgenzahl
  stimmt (`ordneNachStaffelliste`), eine unpassende Meldung bleibt unzugeordnet statt falsch belegt zu werden.
- **Zuordner:** `titelId` negativ verwirft der Worker (`zahlOderNull`); der Zuordner findet den Cartoon dann über die Adresse. Kein Worker-Deploy nötig.
- Bugfix nebenbei: `geprueftePrime` las `- anilistId: -…` (Cartoon-Handbelege) nicht und warf deren Adressen mit dem Vorgänger zusammen.
