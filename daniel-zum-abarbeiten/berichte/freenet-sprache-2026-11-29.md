# freenet meinVOD: Sprache selbst lesen? (29.11.2026)

**Ergebnis: nicht gebaut.** Schritt 1 ließ sich in der Cloud-Sitzung nicht messen: `shop.freenet-video.de` und `www.freenet-video.de` sind durch die Netzwerkrichtlinie gesperrt (CONNECT 403, WebFetch ENOTFOUND). robots.txt, AGB und Netzwerkverkehr der Filmseite sind damit weiter ungemessen. Ohne Wortlaut gilt „unklar“, also kein Sammler.

## Klasse (public/data/titles.json, 29.11.2026, 2927 Titel)
- freenet-Wege mit `dubAbgeleitet: 'schwester-shop'`: **207** (207 Titel).
- Mit eigener Sprachangabe: **1**. Ohne jede Angabe: **36**.
- URLs mit Kennung `-mo<Ziffern>`: 217 (Aura-Beispiel: `…-mo43752638`).
- Nicht gemessen: ob die Seite bei den 207 tatsächlich „Deutsch“ nennt (Daniel sieht es bei Aura im HTML).

## Stufe 5: warum „ohne JavaScript nichts“ nie nachgemessen wurde
`quellen.md` (13.10.2026) und `schwester-shop.ts` stellen robots-Sperre und leere Seite als Tatsache hin, ohne Wortlaut, Datum, Abrufbeleg. Sie waren Begründung für Variante A (Annahme per Schwester-Shop) und wurden danach nie gegen die Seite gehalten. Die Prüfkette prüft Regeln am Datensatz, nicht die Behauptung hinter der Regel.

## Optionen
1. **Netzwerkfreigabe** für `shop.freenet-video.de` in dieser Umgebung, dann Schritt 1 wiederholen (robots-Wortlaut, AGB, XHR/JSON, 5 Titel inkl. Gegenprobe, Gegencheck der Kennung über maxdome).
2. Daniel kopiert robots.txt und eine Filmseite (Quelltext) in den Bericht; die Auswertung geht ohne Netz.
3. Nur falls robots.txt den Datensammler nicht namentlich sperrt und die AGB nichts verbieten: Sammler nach Muster `pipeline/fetch-*.ts` (Cache `data/cache/`, kleine Blöcke, Pause bei Sperre), Beleg in `dubRanges`, Wächter „Sammler-Beleg vor Ableitung“; Workflow nach `datenlaeufe-entwerfen`, Datei in `tools/quellen-liste.sh`.
4. Sperrt robots.txt: bei „laut Schwester-Shop“ bleiben, Handbeleg (`data/dub-confirmed.yaml`) pro Fall wie Aura.

## Rückblick
- Gut: Zähler und Klasse ohne Netz machbar.
- Schlecht: Kernaufgabe scheitert an der Sperre; Annahme von 13.10. bleibt unbelegt.
- Veraltet: Satz „Filmseite enthält ohne JavaScript nichts“ in `quellen.md` (jetzt als ungemessen markiert).
