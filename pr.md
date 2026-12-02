<!-- titel: The Mighty Nein: Staffel 2 als eigener Reiter (Staffeln aus belegten Terminen) -->
Auftrag mighty-nein-reiter-0212. Vorprüfung grün (`node tools/pr-vorpruefung.mjs`), lokal: `tsc --noEmit -p .`, `check-staffel-ohne-seite`, `check-folgen-staffeln-aus-releases`, `check-patchnotes`, `check-folgen-zuordnung`, `umfang-pruefen`, `mutationsanker --diff`, `stumme-pfade`, `check-workflows` alle Exit 0.

**Ursache.** Reiter kommen nur aus dem Feld `s` der Folgen-Detaildatei (`folgen-bereich.tsx` → `staffelAbschnitte`/`reiterVon`); der Bau schreibt `s` nur aus den beiden Staffel-Yamls. Cartoons haben keine aniSearch-Folgenliste, `schreibeFolgenDateien` überspringt sie (`f` leer), also keine Datei, kein Eintrag in `folgen/index.json`, kein Reiter.

**Ansatzvergleich.** Untergrenze: Yaml wie Horizonte. Verworfen, weil `ladeStaffelGrenzen` in ~10 Stellen (Franchise-Felder, Staffel-Titel-Schnitt, Prüfungen) liest und ein Cartoon dort Folgen/Franchise-Annahmen verletzt, und weil es nur diesen einen Titel abdeckt. Gewählt: Grenzen aus belegten Releases (`firstEpisodeNumber`/`episodeCount`) ab `staffeln[0]`, lückenlos oder gar nicht. Klasse am echten Bestand gezählt (titles-core + releases, 02.12.2026): angekündigte Releases mit Start hinter Staffel 1 ohne Reiter = 1 (Mighty Nein); zwei ältere Releases (`cr-GW4HM7WK9`, `cr-GNVHKN933`, schon erschienen) fallen nicht unter „angekündigt“. Schnellweg: `staffelnAusReleases` auf allen Titeln ohne Datei ergibt genau `-219080 → [[1,1,8],[2,9,16]]`.

**Quelle der Grenzen.** Staffel 1 = 8 Folgen (`staffeln`, TMDB/JustWatch), Staffel 2 = Folgen 9–16, acht Folgen am 24.03.2027 (Release `the-mighty-nein-s2-primevideo`, Quellen TV Insider, Nerdist, de.wikipedia, in `data/curated/streaming-nachtrag-2026.yaml`). Nichts erfunden; ohne `episodeCount` bliebe die Staffel offen.

## Geänderte Dateien
- `pipeline/bau/folgen-staffeln-aus-releases.ts` (neu): `staffelnAusReleases(titel, releases)`, rein.
- `pipeline/bau/folgen-dateien.ts`: neue Funktion `schreibeAbgeleiteteStaffeln` (+15 Zeilen, `schreibeFolgenDateien` bleibt unter 80) schreibt für Titel ohne Datei `{ f: [], de, s }` und den Indexeintrag; keine `zaehlung.json`-Zeile, der Kopf zählt wie bisher.
- `pipeline/lib/staffel-ohne-seite.ts`: neue `ohneReiter(faelle, sJeTitel)`.
- `pipeline/check-staffel-ohne-seite-bestand.ts`: eigener Zähler „Release ab Folge > Staffel 1 ohne Reiter“ (liest `folgen/<id>.json`, rot bei jedem Fall, auch bei Titeln mit Yaml-Grenzen); `BEKANNT` jetzt leer; Titel mit Reiter gelten als „mit Seite“.
- `pipeline/check-staffel-ohne-seite.ts`: Tests für `ohneReiter` und `staffelnAusReleases` (Lücke, offene Staffel, Kette, widerlegt, ohne Staffel 1).
- `pipeline/check-folgen-staffeln-aus-releases.ts` (neu), `tools/check-logic-liste.txt`: Verdrahtungstest am echten `schreibeFolgenDateien` (Kulisse `AK_ROOT`, Cartoon-Fixture); Mutationsprobe: Aufruf entfernt → rot (ENOENT), zurück → grün.
- `data/patchnotes/the-mighty-nein-staffel-2-reiter.yaml`: „The Mighty Nein: Staffel 2 als eigener Reiter“ (8 Wörter).

**Wächter vorher/nachher.** `check-staffel-ohne-seite-bestand.ts` vorher am echten Bestand Exit 1 (beide Zähler melden Mighty Nein). Nachher grün erst nach dem Bestandsbau: die Detaildatei des Titels und ihr Indexeintrag entstehen im Bau (hier ohne `data/cache` nicht erzeugbar, nie von Hand).

**Warum durchgelassen (Stufe 5).** Der Wächter von 24.11. kannte nur „Titel mit Yaml-Grenzen“ als Ausweg und führte den Fall in `BEKANNT`; ob die Detaildatei den Reiter wirklich trägt, prüfte nichts. Jetzt zählt der Reiter in der Datei.
