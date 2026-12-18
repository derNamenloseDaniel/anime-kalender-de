## Beim Scrapen nichts wegwerfen

Der Abruf ist der teure und der schädliche Teil, nicht das Speichern. Wer eine fremde Seite
holt und nur zwei Felder herauslöst, zahlt für jedes später gebrauchte Feld ein zweites Mal —
und zwar mit Last auf einem fremden Server, nicht mit eigenem Speicherplatz.

- **Paginierte Schnittstellen paginiert abfragen.** `?limit=100` ohne `offset` ist keine
  Begrenzung, sondern stiller Datenverlust — und weil ADN die **neuesten** Folgen zuerst
  liefert, fehlte ausgerechnet der Anfang: 99 von 199 Folgen bei Sailor Moon, 45 von 145 bei
  Eyeshield 21, 31 von 131 bei Dragon Ball Super. Bei Sailor Moon fielen dadurch die beiden
  frühesten Veröffentlichungstermine weg, und der Datensatz führte den 23.12.2025 als Start
  statt des richtigen 29.10.2025.
- **Rohantworten archivieren** (`data/adn-raw/*.json.gz`, `data/anisearch-raw/*.html.gz`, rund
  9 KB je Titel). Ein
  nachträglich gebrauchtes Feld ist dann eine Änderung am Parser, kein zweiter Lauf über 2.612
  Seiten. Genau das war am 11.08.2026 der Fall: Die Folgenzahl stand auf jeder bereits geholten
  Seite und war trotzdem nur durch einen kompletten Neuabruf zu bekommen.
- **Infobox vollständig auslesen**, auch Felder, die heute niemand anzeigt. Das kostet nichts.
- **Nicht archiviert werden** Forum, Kommentare, Rezensionen, Umfragen und Bearbeiterlisten.
  Das ist keine Platzfrage: Es sind Beiträge einzelner Menschen, veröffentlicht auf aniSearch
  und nicht in unserem Repo.
- **Kein Live-Scraping beim Seitenaufruf.** Das macht aus einem Abruf je Titel und Woche einen
  Abruf je Besucher — dieselbe Last, unbegrenzt, und ein fremder Server im Ladepfad der
  eigenen Seite.
- `npm run data:anisearch:check` prüft den Parser gegen das Archiv, ohne einen einzigen neuen
  Abruf. Bricht er ab, hat aniSearch die Seitenstruktur geändert.

### Titelseite ohne Login zeigt die Audio-Sprachen (gemessen 01.11.2026)

Nicht angemeldet liefert `GET https://www.netflix.com/de/title/<id>` (200, ohne JavaScript) im HTML `<h4>Audio</h4>` mit bis zu 6 Sprachen, auch im eingebetteten `netflix.reactContext` (`loggedOutDetailPage`, `mediaTracks.audioTracks`). Die Angabe gilt **je Serie, nicht je Staffel** (My Hero Academia zeigt Deutsch, obwohl nur Staffel 1 und 6 synchronisiert sind) und ist auf 6 Sprachen begrenzt. **Verwertbar sind nur Filme** (2 von 66 offenen Netflix-Titeln am 01.11.2026): Eine Angabe für den ganzen Titel belegt keine einzelne Folge, auch nicht bei einer Staffel, weil einzelne Folgen ohne deutschen Ton sein können. Serien gelten erst, wenn die Synchro je Folge ermittelt werden kann (Entscheidung Daniel, 01.11.2026); kein „Einstaffel-Titel“-Beleg und kein „nein“ auf Reihenebene. Alte Kennungen können per 301 umleiten (81253489 → 60023642, Chihiros Reise). `robots.txt` von netflix.com: `User-agent: *` / `Disallow: /` — ein Abruf aus CI oder Worker war Daniels Entscheidung (F97), er hat sich am 01.11.2026 für den Abruf in der Linkprüfung entschieden (Weg B). **Umgesetzt:** `pipeline/check-links.ts` liest nach ihrem Lauf die Titelseite der offenen Netflix-Filme (Format MOVIE, kein Sprachurteil oder Wiedervorlage in `erneut-melden.yaml` jünger als der Beleg; `pipeline/lib/netflix-tonspur-lauf.ts`), höchstens 10 je Lauf, 5 s Takt, mit dem Projekt-User-Agent, Wiederholung nach 7 Tagen. Deutsch in der Audio-Zeile wird über `haengeBelegeAn` als Handbeleg in `data/dub-confirmed.yaml` gemeldet; Nein und Nichtauskunft (403/429 beenden den Lauf, 404, Netzfehler, keine Audio-Zeile, volle Liste von 6 Sprachen ohne Deutsch) stehen nur als `audio` im Linkbefund und belegen nichts. Der erste Abruf aus der CI ist ungemessen (Daniels IP: 200 mit dem Projekt-User-Agent). Die Erweiterung liest weiterhin nur auf `/watch/`. Ein `curl -I` auf `/de/title/81253522` und `/de/title/81234986` antwortete am 01.11.2026 auch mit Browser-User-Agent 403 (Umleitung ungeprüft). Bericht: `daniel-zum-abarbeiten/berichte/2026-11/netflix-ohne-login-2026-11-01.md`.
