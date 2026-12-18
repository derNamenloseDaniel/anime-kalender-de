## ADN: Sprache je Video aus der Schnittstelle, gemeldet auf Klick (4.31.0, 14.10.2026)

**Auftrag (Daniel, 13.10.2026):** ADN unterstützen wie die übrigen Anbieter, mit den Beispielseiten, die er eingeloggt gespeichert hat (7 Seiten, 6 Fälle: Film mit Synchro, Film ohne Video, drei Filme mit Untertitel, Serie mit Synchro über 2 Staffeln, Serie mit Untertitel, wöchentliche Serie mit 2 Folgen).

**Das Muster, dem ADN folgt (gemessen an `disney.js`, `melder.js`, `worker/src/pruefung-speichern.ts`):** je Folge eine Meldung `plattform`, `url`, `vorhanden`/`ton_de`/`art: gemessen` (Stufe 1), `folge_nr`, `staffel`, `sprachen`, genau eine Rohfolge in `rohfolgen`; Senden mit Token auf Klick; schon Gemeldetes über `?gemeldet=<url>`; „nicht im Angebot" (`vorhanden: nein`) **nur auf Klick von Hand**, nie vom Durchgang oder beim Laden. ADN hat dasselbe, ohne Sonderweg: `adn-leser.js` (rein), `adn.js` (Kasten, Klick), Anzeige im gemeinsamen Kasten (`box.js`), Senden mit Wiederholung (`disney-netz.js`, `AK_DISNEY_NETZ.sende`).

**Wo ADN die Sprache sagt (gemessen an den Beispielseiten und am Archiv `data/adn-raw/`):**

| Was | Wo | Taugt zum Melden |
|---|---|---|
| Sprache je **Video** | `gw.api.animationdigitalnetwork.com/video/show/<id>?limit=100&offset=…`, Feld `languages` (`vde` = Synchro, `vostde` = japanischer Ton mit deutschen Untertiteln, `[]` = keine Angabe, 34 von 7.332 Videos) | **ja** |
| Staffel, Folgennummer, Typ | dieselbe Antwort: `season` (`"1"`, aber auch `"Saga 14 : Wano Kuni"`), `number`/`shortNumber` (`Folge 13`, `Film`, `OVA 1`, `Épisode spécial 1`, `Folge 3 (NC)`), `type` (`EPS`, `MOV`, `OAV`, `PV`), `reference` (je Staffel gezählt: `dorohedoro_tv2_0001`) | ja |
| Abzeichen „SYNCHRO"/„UNTERTITEL" | Seite, `[data-testid="text-SYNCHRO"]` im Kopf (vor dem ersten `show-tab`); dahinter stehen die Abzeichen der Empfehlungen | **nein**, nur Anzeige: Es gilt für die **Serie**. Dorohedoro trägt es auf beiden Staffelseiten, aber nur Staffel 2 hat `vde` (Staffel 1: 12 Folgen + OVA nur `vostde`) |
| Folgenliste der Seite | `[data-testid="show-video-item"]`, ohne Sprache; die Seite lädt `/video/show/<id>/seasons` (ohne `languages`) | nein |
| „Kein Video verfügbar" | Text im `<main>`, `text-count` = „0 Videos", kein Abzeichen im Kopf (Hei II, Madoka 3) | nur als Gegenprobe zu „liefert nichts" |
| `__NEXT_DATA__` | gehört zur zuerst geladenen Seite (die Datei „Steins;Gate" trägt die Daten von „B King") | **nie lesen** |

**Entscheidungen**
