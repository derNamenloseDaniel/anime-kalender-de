## Banner je Hauptstaffel: nie ein Bild über Staffeln hinweg (JoJo, 20.12.2026)

**Anlass (Daniel, 20.12.2026):** „das banner ist falsch, das ist nicht staffel 1“ — alle zehn JoJo-Teile zeigten dasselbe Bild, das der OVA „Kishibe Rohan“ (21778, `bannerVon`). Regel: **jede Hauptstaffel ihr eigenes Banner; teilen dürfen nur Unterteile derselben Staffel (4.1 / 4.2).** Film, OVA, Special spenden nie an eine Hauptstaffel und umgekehrt.

**Ursache:** `bannerEntscheidung` wählt für JoJo 2012 das eigene AniList-Banner (TMDB-Serienbild umfasst die Reihe), danach ersetzte `ersetzeAnilistBanner` es durch das einzige eigene TMDB-Banner der Reihe — das der OVA. `waehleBannerSpender` kannte keine Staffelgrenze. Dieselbe Lücke in `uebernehmeFranchiseBanner`. Daneben teilten 16 Titel (11 Gruppen, z. B. Lady Bug, Beyblade) ein TMDB-Serienbild ohne `bannerVon`: `fremd-bleibt` (Serienbild mehrerer Staffeln, AniList ohne Banner).

**Lösung (`pipeline/bau/banner-staffel.ts`):**
- `hauptstaffelNummern`: Schlüssel `<Zählgruppe>:<Staffel>` je Hauptstaffel aus `zaehleHauptstaffeln` (dieselbe Zählung wie das Panel, mit `staffelQuelle`/`-Teil`/`-Bis`, Remake, Unterreihe wie `baueReihen`), nicht `jpYear`. Film/OVA/Special haben keinen.
- `darfSpenden`: Hauptstaffel nur von derselben Staffel; Film/OVA/Special nie von/zu einer Hauptstaffel, unter sich bei gleichem Format wie bisher.
- `setzeProduktFelder`: ein Bild, das über Staffeln gleich wäre, wird durch das eigene AniList-Banner ersetzt, sonst keins.
- Zuletzt `entferneGeteilteStaffelBanner` (Sicherung) und `bannerStaffelFehler` in `schlussFehler` (Wächter am Ergebnis, rot mit Liste). Ohne Banner zeigt die Oberfläche das unscharfe Cover (`kopf-bild.tsx`).
- Oberfläche: `DetailPanel` reicht den Titel des gewählten Teils (`titleId`) an `PanelBuehne` (`title.bannerImage`); beim Reiterwechsel kam der richtige Titel an, der Fehler lag in den Daten.

**Bewusst:** richtige Staffel vor textlosem Bild — `bild-fremdsprachig` wird dadurch wieder offener (AniList-Key-Visuals statt TMDB-Bild einer anderen Staffel). Prüfung: `pipeline/check-banner-staffel.ts`, Mutanten `tools/mutationen/banner-staffel.json`.
