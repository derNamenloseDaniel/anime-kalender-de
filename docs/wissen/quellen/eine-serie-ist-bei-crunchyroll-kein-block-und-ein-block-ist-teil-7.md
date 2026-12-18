<!-- Fortsetzung von „Eine Serie ist bei Crunchyroll kein Block — und ein Block ist kein Beleg über die Serie“ (Teil 7 von 7), Teil 1: eine-serie-ist-bei-crunchyroll-kein-block-und-ein-block-ist.md -->
### ADN im Browser: die Sprache steht je Video in der Schnittstelle, nicht in den Abzeichen der Seite (14.10.2026)

Anlass: ADN in der Erweiterung (4.31.0, `erweiterung.md` „ADN: Sprache je Video"). Gemessen an Daniels gespeicherten Seiten (13.10.2026, 7 Seiten) und am Archiv `data/adn-raw/` (262 Serien, 7.332 Videos, Stand 14.10.2026).

- **Sprache je Video:** `GET gw.api.animationdigitalnetwork.com/video/show/<id>?limit=100&offset=…` (Kopf `x-target-distribution: de`) gibt je Video `languages`: `["vostde"]` 3.156, `["vostde","vde"]` 2.660, `["vde"]` 1.482, `[]` 34. Auch `season`, `number`/`shortNumber`, `type` (`EPS` 7.269, `MOV` 28, `OAV` 27, `PV` 8), `reference`, `available` (alle 7.332 `true`). Die Folgenliste der Seite (`/video/show/<id>/seasons`) hat keine Sprache.
- **Das Abzeichen „SYNCHRO"/„UNTERTITEL" gilt für die Serie.** Dorohedoro (`1375`): beide Staffelseiten zeigen beide Abzeichen, im Archiv hat Staffel 1 (12 Folgen und eine OVA) kein `vde`, Staffel 2 (11 Folgen) alle. Wer das Abzeichen als Staffelaussage liest, bucht Synchro für Staffel 1.
- **Die Seite im Browser:** Kopf mit Abzeichen (`data-testid="text-SYNCHRO"`/`text-UNTERTITEL`/`text-HD`, `text-count` = „2 Staffeln", „18 Videos", „1 Video", „0 Videos"), dann der erste Reiter (`show-tab`), dahinter Folgenliste (`show-video-item`) und Empfehlungen, die ihre eigenen Abzeichen tragen. Staffeln sind Reiter `season-<n>`/`season-<n>-selected` mit Adresse `?s=<n>`. Ohne Video: „Kein Video verfügbar.", „0 Videos", kein Abzeichen im Kopf (The Legend of Hei II, Madoka Magica Film 3).
- **ADN zählt Folgen über Staffeln durch.** Dorohedoro Staffel 2 hat `number` „Folge 13" bis „Folge 23", `reference` zählt je Staffel (`dorohedoro_tv2_0001`). Filme tragen `number` „Film" oder „Film 1"; es gibt „OVA 1", „Épisode spécial 1" und „Folge 3 (NC)" (Fassung ohne Vor- und Abspann, 13 Videos).
- **Persönliche Daten stehen im Kopf der Seite** (Name, Abo, „Mitglied seit") und in `__NEXT_DATA__` (gehört zur zuerst geladenen Seite, nicht zur angezeigten). Testdaten im Repo kommen deshalb aus dem Archiv und aus einer Positivliste von `data-testid` im `<main>` (`tools/adn-ausschnitte-erzeugen.mjs`).

### Eine Nebenausgabe hat bei Crunchyroll oft zwei Blöcke — und nur einer ist der richtige

Gemessen am 13.09.2026 von Daniel an zwei Titeln, beide mit Bild:

| Titel | Block | Folgen | Fassung |
|---|---|---|---|
| Chunibyo Heart Throb | „(German Dub)“ | 13 = Staffel 12 + OVA als S2 E13 | Synchro |
| Chunibyo Heart Throb | „(OVA)“ | 1 | nur Untertitel |
| Durarara!! | Serie | 25 = 24 + Special Tenka Taihei (aniSearch 6986, belegt) | Synchro |

Der Lauf hatte die OVA über ihren eigenen Block beurteilt und ein **Nein** gebucht, obwohl dieselbe Folge im Dub-Block synchronisiert steckt; die Staffel blieb offen, weil er eine Staffel mit genau 12 Folgen suchte. **Vor einem Nein zu einer Nebenausgabe wird deshalb nach einem deutschen Block gesucht, der eine Hauptserie der Reihe um die Nebenausgabe übersteigt**, und eine Staffel darf als Summe aus Werk plus Nebenausgabe derselben Reihe aufgehen (fetch-crunchyroll-offene.ts). Dieselbe Rechnung wie „Der Anbieter zählt kumulativ“ bei Netflix, nur eine Ebene tiefer.

### Eine Folgennummer kann im Block neu beginnen — die laufende Nummer nicht

Captain Tsubasa 2018 (17.09.2026): Crunchyroll führt die Serie von 2018 (1–52) und „Junior
Youth" unter **einer** Kennung, im selben Block. Junior Youth beginnt bei `episode_number` 1,
`sequence_number` läuft 53–91 weiter — und genau diese 39 Folgen sind deutsch. Die Regel
„einzige Serie an der Adresse bekommt die deutschen Folgen" und die Bereichsübertragung
schrieben daraus „Crunchyroll Fg. 1–39 DE ✓" an die Serie von 2018, deren Folgen dort nur
japanisch laufen. Seitdem speichert `deutscheFolgen` auch `laufend`, nachgetragen aus dem
Archiv (`tools/cr-laufend-nachtragen.ts`, 24.860 Folgen, keine fehlte), und
`deutscheFolgenNachDemEnde()` sperrt beide Wege. Über 248 Serien gemessen trifft das genau
diesen einen Fall. **Es waren vier Wege, nicht zwei:** Nach dem ersten Fix stand das Ja weiter
da, weil auch der Namensabgleich in `beurteileJeBlock`, die zweite Bereichsübertragung und die
Katalog-Runden in `build.ts` (Kennung mit genau einer Staffel und `de-DE`) es setzten.
`check:logic` zählt die Sperren. Wer ein Ja für Crunchyroll setzt, sucht vorher jede Stelle mit
`stream.dub = true` für diese Plattform.

Das Feld `katalog` (Typ `CrSerie`, `pipeline/lib/crunchyroll-dub.ts`) sagt, aus welchem Länderkatalog eine Lesung stammt: nur `de` ist ein deutscher Befund, leer oder `us` ist der US-Katalog und kein Deutsch-Nein (09.11.2026).
