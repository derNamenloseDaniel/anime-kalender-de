<!-- Fortsetzung von „Beim Scrapen nichts wegwerfen“ (Teil 2 von 3), Teil 1: beim-scrapen-nichts-wegwerfen.md -->
### Netflix gibt die Tonspuren nur mit dem Player heraus — dreifach gemessen

Am 22.08.2026 stand fest, dass die **angemeldete Titelseite** im Ruhezustand nichts hergibt (ohne Login anders, siehe oben). Offen blieb,
ob die **Folgenliste** mehr weiß — Daniel am 26.08.2026: „wir sollten da nochmal untersuchen ob
wir bessere metadaten haben, und evtl die infos bereits in overview hab, sonst muss ich
schlimmstenfalls alle ep einzeln durchklicken, bei über 1000 ist das zu viel."

Er hat den Aufruf mitgeschnitten, mit dem Netflix die Folgenliste holt:

```
POST https://web.prod.cloud.netflix.com/graphql
operationName  PreviewModalEpisodeSelectorSeasonEpisodes
variables      { seasonId: 82756676, count: 30 }
persistedQuery { id: "4cf0a279-dd32-454d-9758-486359c0d48b", version: 102 }
```

**204 Feldpfade, kein einziger mit Sprache, Tonspur oder Untertitel.** Was die Antwort führt:
Nummer, Titel, Laufzeit, Beschreibung, Bild, `isAvailable`, `isPlayable` — und je Folge eine
eigene `videoId` (Folge 1156 → `82756678`).

Drei Wege danach gegeneinander gemessen, alle in Daniels angemeldeter Sitzung:

| Weg | Ergebnis |
|---|---|
| `shakti/metadata?movieid=<videoId>` | **HTTP 404, Antwortkörper „BLOCKED"** |
| dieselbe GraphQL-Operation, Folge einzeln | HTTP 200, 3.763 Zeichen, **0 Sprachfelder** |
| Seitenzustand (`falcorCache`, `models.graphql`) | 2 Treffer, beide die **Profilsprache** |

Damit ist es keine Vermutung mehr: **Für Netflix gibt es keinen lesenden Weg zu den Tonspuren
je Folge.** Es bleibt das Player-Manifest, und das setzt eine Wiedergabe-Sitzung samt
DRM-Lizenz voraus — ein Klick je Folge.

**Was der Mitschnitt trotzdem wert ist:** Die `videoId` je Folge steht jetzt fest und ist ohne
Klicken zu haben. Sollte je ein Manifest-Weg in Frage kommen, fehlt daran nichts mehr als die
Entscheidung, ob wir ihn gehen wollen.

**Und die Folge für den Kalender:** Bei einer Reihe wie One Piece (1.175 Folgen) beantwortet
**ADN** die Frage nach der Synchro (`vde` je Folge, im Datensatz: 1–516 deutsch, ab 780 nicht).
Netflix ist dann nur noch ein zweiter Ort für dieselben Folgen — und ob er sie führt, ist eine
andere Frage als die, die dieses Projekt stellt.

**Und der Player-Weg ist verschlüsselt — damit ist die Frage abschließend beantwortet.** Daniel
hat am 26.08.2026 den ganzen Verkehr eines Folgenklicks mitgeschnitten: 208 Aufrufe, davon 190
Videosegmente von `nflxvideo.net` und **ein** Manifest.

```
POST /msl/playapi/cadmium/licensedmanifest/1?mainContentViewableId=82756678
     HTTP 200, 110.824 Zeichen
     {"headerdata":"eyJjaXBoZXJ0ZXh0IjoiRXhIaDcxbnhBcGYwcW84…
```

`/msl/` ist Netflix' **Message Security Layer**: Die Nutzlast ist Chiffrat, der Klartext
entsteht erst im Player-JS. Die Aussage weiter oben, das Manifest trage `audioTracks`, gilt
also für den **entschlüsselten Zustand im Browser** — nicht für etwas, das sich abrufen ließe.

Damit steht der vollständige Befund:

| Weg | Ergebnis |
|---|---|
| Folgenliste (`PreviewModalEpisodeSelectorSeasonEpisodes`) | 204 Felder, keine Sprache |
| `shakti/metadata?movieid=…` | HTTP 404, Antwortkörper „BLOCKED" |
| Seitenzustand (`falcorCache`, `models.graphql`) | nur die Profilsprache |
| Player-Manifest über die Leitung | **MSL-verschlüsselt** |

**Für Netflix bleibt es bei einem Klick je Folge** — genau der Weg, den die Erweiterung geht.
Eine Reihe wie One Piece ist damit nicht abzudecken, und das muss sie auch nicht sein: Die
Frage „gibt es diese Folge auf Deutsch" beantwortet ADN (`vde` je Folge), und Netflix wäre nur
ein zweiter Ort für dieselben Folgen.

Wer diesen Weg noch einmal aufmacht, sollte einen neuen Anlass haben — hier ist er viermal
zugegangen.

**Fünfter Versuch, fünfte Absage: Die Player-API kennt keinen Weg ohne Wiedergabe.** Daniel am
26.08.2026: „welche interne funktion ruft netflix auf die das auslöst?" Die Bestandsaufnahme
zeigt 94 Methoden in `getAPI()` und 66 in `videoPlayer` — **alle** arbeiten auf einer
bestehenden Sitzung (`…BySessionId`). Es gibt kein `openPlaybackSession`, kein
`prefetchManifest`.

Die einzige Ausnahme nimmt eine Kennung statt einer Sitzung: `getVideoMetadataByVideoId`. An
drei Folgen von One Piece geprüft, mit der laufenden als Kontrolle:

| Folge | Kennung | Antwort |
|---|---|---|
| 1156, läuft gerade | `82756678` | Objekt — Felder `_metadataObject`, `_video`, `_seasons` |
| 1157, nie geöffnet | `82756679` | **`undefined`** |
| 1158, nie geöffnet | `82756680` | **`undefined`** |

Zweimal widerlegt also: Die Funktion liest nur den Zwischenspeicher der **laufenden** Sitzung,
und selbst dort steht keine Tonspur. Was der Filter als 41 Treffer meldete, waren `trackIds`
und `trackingInfo` — Verfolgungsmarken für Empfehlungen.
