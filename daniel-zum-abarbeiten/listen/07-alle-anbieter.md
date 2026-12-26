# Prüfliste: Wo läuft es wirklich auf Deutsch?

Stand 2026-12-26 · **16 offene Verweise** in **16 Zeilen**.

Erzeugt von `npm run data:dub-checks`, **nicht von Hand pflegen**. Was geprüft ist, gehört
nach `data/dub-confirmed.yaml`; beim nächsten Lauf verschwindet es hier.

**Eine Zeile ist eine Reihe auf einem Anbieter.** Wer den Verweis öffnet, sieht dort in aller
Regel alle Staffeln auf einmal und kann sie auch auf einmal beantworten. In der letzten Spalte
steht, welche Einträge dieser Reihe dort noch offen sind — bereits Bestätigtes fehlt dort.

Sortiert von heute in die Vergangenheit, ausschließlich Titel, die es schon gibt.

Zum Abarbeiten gibt es dieselben Zeilen in `dub-batches.md` — nach Nutzen sortiert und in
Paketen zu je zwanzig.

## Wie geantwortet wird

Kurzschrift, damit ein Batch in einer Zeile beantwortet werden kann (Daniel, 12.08.2026):

| Zeichen | Bedeutung | wird zu |
|---|---|---|
| `1` | hat deutsche Synchro | `dub: true` |
| `0` | keine deutsche Synchro, nur Untertitel | `dub: false` — Verweis bleibt mit ✕ |
| `x` | kein Video: nicht verfügbar, Verweis tot, Weiterleitung | `available: false` — Verweis wird entfernt |

Stehen in einer Zeile **mehrere** Einträge zum Prüfen, werden die Ergebnisse mit Punkt
getrennt in derselben Reihenfolge angegeben: `1.0` heißt „erster Eintrag ja, zweiter nein".
Eine **einzelne** Angabe gilt für alle Einträge der Zeile.

Beispiel: `1-x 2-1 3-1.0 4-x` — Zeile 1 tot, Zeile 2 Synchro, Zeile 3 erster Eintrag
Synchro und zweiter ohne, Zeile 4 tot.

| Offen je Anbieter | Verweise |
|---|---|
| [Netflix](07-netflix.md) | 6 |
| [Prime Video](07-primevideo.md) | 6 |
| [ADN](07-adn.md) | 2 |
| [Pluto TV](07-plutotv.md) | 1 |
| [Disney+](07-disneyplus.md) | 1 |

## Zu prüfen

| # | Datum | Reihe | Noch zu bestätigen |
|---|---|---|---|
| 1 | 2026-12-18 | Tougen Anki | [Nikko Kegon Falls Arc](https://www.netflix.com/title/81969861) |
| 2 | 2026-12-18 | Tougen Anki | [Nikko Kegon Falls Arc](https://www.amazon.de/gp/video/detail/B0HKGYPFYP) |
| 3 | 2026-10-06 | My Hero Academia | [Vigilantes Staffel 2](https://www.netflix.com/title/82036361) |
| 4 | 2023-11-23 | My Daemon | [Hauptserie](https://www.netflix.com/title/81261227) |
| 5 | 2020-06-26 | Titipo: Der kleine Zug | [Titipo Titipo 2](https://www.netflix.com/title/81099976) |
| 6 | 2020-06-26 | Titipo: Der kleine Zug | [Titipo Titipo 2](https://www.amazon.de/gp/video/detail/B0FVF9T7ZP) |
| 7 | 2020-06-17 | Dorohedoro | [Teuflische Anekdoten](https://animationdigitalnetwork.com/de/video/1375-dorohedoro/31275-ova-13) |
| 8 | 2020-02-15 | Twittering Birds Never Fly: The Clouds Gather | [Hauptserie](https://www.netflix.com/title/81789438) |
| 9 | 2020-02-15 | Twittering Birds Never Fly: The Clouds Gather | [Hauptserie](https://www.amazon.de/gp/video/detail/amzn1.dv.gti.53f8a74c-8685-461c-9c96-33802f045466) |
| 10 | 2019-12-13 | Dr. Stone | [Hauptserie](https://pluto.tv/gsa/shows/dr-stone/) |
| 11 | 2019-07-28 | JoJo’s Bizarre Adventure | [Golden Wind](https://animationdigitalnetwork.com/de/video/444-jojo-s-bizarre-adventure?s=4) |
| 12 | 2016-12-29 | The Senior Class | [Hauptserie](https://www.amazon.de/gp/video/detail/B0FM3RJCHQ) |
| 13 | 2016-05-24 | Miraculous: Geschichten von Ladybug und Cat Noir | [Hauptserie](https://www.netflix.com/title/80164216) |
| 14 | 2016-05-24 | Miraculous: Geschichten von Ladybug und Cat Noir | [Hauptserie](https://www.disneyplus.com/browse/entity-8220ebf4-997c-4874-816d-4fdaa82c4ebb) |
| 15 | 2009-03-27 | Black Butler | [Hauptserie](https://watch.amazon.de/detail?gti=amzn1.dv.gti.6aad68c8-1e46-46e9-be1e-3d4de43488a5) |
| 16 | 2003-10-22 | Ikki Tousen: Dragon Girls | [Hauptserie](https://watch.amazon.de/detail?gti=amzn1.dv.gti.a91edae6-6d15-43a2-b5cc-a9a417105282) |

## Warum die einzelnen Anbieter unsicher sind

- **ADN:** Der Titel steht nicht im ADN-Bestand mit Sprachcode vde. Möglich, dass er inzwischen dazugekommen ist.
- **Disney+:** Disney+ hat keine öffentliche Schnittstelle; die Sprachwahl steht nur im Player.
- **Netflix:** Netflix veröffentlicht keinen maschinenlesbaren Katalog; die Sprachliste steht nur im eingeloggten Player.
- **Pluto TV:** —
- **Prime Video:** Prime Video nennt die Tonspuren erst auf der Produktseite, und die ist ohne Anmeldung unvollständig.
