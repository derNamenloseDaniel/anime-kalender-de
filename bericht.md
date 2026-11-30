# Bericht: `estimated` durch Beleg ablösen (Issue 5497, 30.11.2026)

## Ergebnis
`estimated` ist an `shared/vermutung-beleg.ts` angeschlossen. Der Datensatz selbst ist noch nicht neu gebaut (hier fehlt `data/cache`); der nächste Bestandsbau schreibt es nach `public/data/`.

## Welche Belege zählen (und warum)
- **Zählt:** eine Beobachtung beim Anbieter am Starttag oder davor mit mindestens einer Folge (`katalog-release-von-hand.yaml` mit `gesehenAm`/`bisFolge`, oder `schedule.observed` mit Tag ≤ Starttag). Das ist dieselbe Mechanik wie `urteilKatalog`: Der Anbieter hatte es spätestens am Starttag.
- **Zählt nicht:** eine Beobachtung nach dem Starttag. Sie sagt nichts über den Tag (der Starttag war hier oft nur der Meldetag, `datumGeschaetzt`). Das ≈ bleibt.
- **Zählt nicht:** `dub-confirmed.yaml`. `checkedAt` ist der Tag der Stichprobe: bei Naruto Shippuden S4 vor dem Start (08.10. für den 04.11.), bei auto-169969 drei Wochen danach.
- **Zählt nicht (kein Fall im Bestand):** zweite Quelle mit festem Datum. Alle 10 vergangenen Batch-Releases haben nur Anime2You-Artikel; ohne Fall bleibt die Regel ungebaut (Vorschlag unten).
- **Nur `batch` und `movie`.** Bei Wochenserien entscheidet `terminGeschaetzt` je Folge; `estimated` am Release zu löschen würde dort fortgeschriebene Folgen als belegt ausgeben.

## Messung (Schnellweg: Funktionen direkt auf `public/data/releases.json` und `expandEvents`)
| | vorher | nachher |
|---|---|---|
| Releases mit `estimated` | 39 | 38 |
| Termine mit `estimated` | 295 | 294 |
| Fool Night, Termin `estimated` | `true` | nicht gesetzt |

Von 25 vergangenen `estimated`-Releases trifft es **1** (Fool Night). Die anderen 24:
- 11 Wochenserien, 10 davon mit beobachteten Folgen. Dort sind die beobachteten Folgen schon heute je Folge ohne ≈; die Ablösung greift nicht.
- 9 Batch und 4 Filme ohne Beobachtung am Starttag.

## 10 Stichproben (vergangenes `estimated`, Beleg am Starttag?)
1. **Fool Night** (auto-10021751-netflix, Start 26.11.): Netflix-Abruf 26.11., „Folgen 1–12 mit deutschem Ton“ → **gelöst**.
2. Naruto Shippuden S4 (Disney+, 04.11.): nur `dub-confirmed` vom 08.10. (vor dem Start) → bleibt ≈.
3. Yu-Gi-Oh! S5 (Disney+, 28.10.): `dub-confirmed` 25.09. (vor dem Start) → bleibt ≈.
4. auto-169969-netflix (01.11.): `dub-confirmed` 23.11., nach dem Start → bleibt ≈ (Gegenprobe, im Schnellweg bestätigt).
5. auto-129188-primevideo (01.11.): nur `dub-confirmed`, letzter Tag 31.10.; keine Beobachtung mit Folge → bleibt ≈.
6. auto-196144-disneyplus (14.10.): `dub-confirmed` bis 12.10., kein Abruf am Starttag → bleibt ≈.
7. auto-154965-netflix (01.10.): `dub-confirmed` 10.10., nach dem Start → bleibt ≈.
8. auto-269-disneyplus (06.09.): `dub-confirmed` 24.08. und 25.09. → bleibt ≈.
9. auto-5000001-joyn (Film, 03.11.): `dub-confirmed` 23.11., nach dem Start → bleibt ≈.
10. Ranma ½ S3 (Netflix, weekly): keine Beobachtung am Starttag → bleibt (Wochenserie, ohnehin je Folge geurteilt).

Die Trefferzahl ist klein, weil nur Fool Night einen Abruf mit Tag in der Handdatei hat. Die Ablösung wächst, sobald Beobachtungen dort landen.

## Prüfung
- `npx tsx pipeline/check-vermutung-beleg.ts`: alle Zusicherungen grün; `check-vor-beobachtung.ts` grün; `npx tsc --noEmit -p .` ohne Ausgabe.
- **Mutationsprobe** (4 Mutanten, alle erkannt): `<=` → `<` am Starttag (5 Zusicherungen rot), `folge >= 1` → `>= 2` (1 rot), `weekly` zu `EINZELTERMIN` (2 rot), `observed`-Vergleich umgedreht (1 rot).
- Nicht gefahren: `check:vor-commit` und der volle Bau (kein `data/cache`); die PR-Kette übernimmt.

## Inventur der übrigen Marker (nur gezählt, nicht gebaut)
- **`timeEstimated`**: 3 Termine, alle Netflix-Eigenproduktion (Exception 2022, Steel Ball Run 1st Stage, Cyberpunk Edgerunners 2). Kein Marker am Release; `logic.ts:282` setzt ihn beim Auffalten. Beleg wäre eine gemessene Uhrzeit (`timeSighting`). Nicht dieselbe Mechanik: die Ablösung braucht ein Feld im Release, das den Auffalt-Schritt überstimmt.
- **`sichtung`/`timeSighting`**: 3 Releases (Steel Ball Run 2nd/3rd Stage ohne `observed`; Black Clover S2 und Tank Chair mit `observed`). Beleg: belegte Folgennummer. Fehlt: eine Funktion, die `timeSighting` bei beobachteter Folge entfernt.
- **`episodeCountSource: 'anisearch'`**: 8 Releases, alle mit `episodeCountAssumed` und 1–7 beobachteten Folgen. Ablösung fehlt, solange `urteilFolgenzahl` nicht `belegt` sagt (letzte Folge nicht beobachtet). Beleg wäre eine AniList- oder Anbieter-Zahl; die Quelle müsste dafür gelesen werden.
- **`kal.katalog*`-Texte**: folgen aus `katalog`, kein eigener Beleg nötig.

## Vorschläge (nicht gebaut)
1. Zweite Quelle mit festem Datum als Beleg, sobald ein Bestandsfall auftaucht (anderer Verlag, `sagt` = Starttag, nicht `datumGeschaetzt`).
2. Beim Eintragen eines Handbelegs für ein Netflix-/Disney+-Batch den Abruf am Starttag mit `gesehenAm` in `katalog-release-von-hand.yaml` erfassen: sonst bleibt das ≈ trotz belegtem Ton.
3. `timeEstimated` mit einem Release-Feld ablösen (Messung aus `timeSighting`), eigener PR.

## Nachbesserung (30.11.)
PR **5515** angelegt. Die erste Abgabe scheiterte an der Patch-Notes-Pflicht; jetzt liegt ein Vorrats-Entwurf (`data/patchnotes/vorrat/belegte-starttage-ohne-ungefaehr-zeichen.yaml`) im Code-Zweig, `pr.md` trägt „Patch Notes: vertagt“. Lokal mit `bewerte()` aus `tools/check-patchnotes-pflicht.mjs` geprüft: ok.
