# Mängel, die ohne gesperrte Quelle lösbar sind (19.12.2026, N-685)

Teil von [maengel.md](maengel.md). Anlass: `node tools/maengel.mjs --top` zeigte zuerst Winter-Ankündigungen mit Handbedarf, `--wer auto` nur Netzfälle; von 1819 offenen Zeilen (Stand 19.12.) sind nur wenige ohne fremde Seite lösbar, und die Rangfolge fand sie nicht.

## Aufruf

`node tools/maengel.mjs --top 10 --loesbar` (mit `--wer` kombinierbar). Gleiche Rangfolge wie `--top`, aber:

- nur offene Zeilen einer Art, die in `LOESBAR` (`tools/maengel.mjs`) einen `weg` trägt;
- nur an Titeln, die erschienen sind (mindestens ein Termin vor `register.stand`, aus `events.json`), außer die Art ist `vorab` lösbar;
- Wirkung und Artenliste zählen nur die lösbaren Zeilen (ein Cover W3 hebt einen Titel mit lösbarer Handlung nicht auf W3);
- unter jeder Zeile steht `Weg <art>: <Werkzeug oder Ablage>`.
- Auslassliste: `AUSLASSLISTEN` in `tools/maengel.mjs` nennt je Art eine Datei, in der Menschen Titel schon als nicht lösbar geführt haben; `--loesbar` blendet sie aus und druckt am Ende `verdeckt durch Auslassliste (<Datei>): N Zeilen an M Titeln` (nichts verschwindet still). Eingebunden ist nur `handlung-de` (Kommentarzeilen `# --- Runde … ausgelassen …` in `data/handlung-eigen.yaml`, Kennungen mit 5 bis 8 Stellen). Gesucht in `data/` (ausgelassen, ohne lesbare Quelle, kein Beleg): `data/studio-von-hand.yaml` und die Handdateien der übrigen lösbaren Arten tragen keine Kennungsliste dieser Art; `dub-confirmed.yaml` betrifft Prime-Arten (gesperrt). Neue Liste: Eintrag dort ergänzen.

## Tabelle LOESBAR (eine Stelle)

Gesperrt aus der Cloud-Umgebung: aniSearch, amazon.de/Prime, fsk.de, aniverse.de, Joyn, Synchronkartei, themoviedb.org-Webseite (TMDB nur über den Workflow), netflix.com, JustWatch (nie Beleg für die deutsche Tonspur). Einstufung nach dem Weg-Feld `wer` des Registers und der Lösungskarte in [maengel.md](maengel.md); eine Art ohne Eintrag gilt als nicht lösbar.

| Lösbar | Weg | vorab |
|---|---|---|
| handlung-de | Eigentext `data/handlung-eigen.yaml` | nein |
| studio | Handwert `data/studio-von-hand.yaml` | ja |
| adresse-mehrfach | Titelseite je Titel bei Crunchyroll, `data/verweise-von-hand.yaml` | nein |
| staffel-zuordnung, herkunft-fremder-titel | nur gespeicherte Daten | nein |
| folgenzahl-widerspruch | Handbeleg de.wikipedia, ANN, MAL | nein |

Nicht lösbar (Sperre in der Tabelle genannt): alle TMDB-Arten (cover, banner, bild-fremdsprachig, folgentitel), fsk, laufzeit und sprecher (aniSearch), kein-weg und erstausgabe-ohne-weg (Entscheidung Daniel), die Prime-Arten (sprachurteil-offen, synchro-schwach, erschienen-ohne-weg, termin-trotz-nein, termin-geschaetzt-ohne-weg, weg-ohne-adresse), titel-de, termin-fehlt-laufend, die AniList-Sammler-Arten, tv-sichtung-ohne-folge (TMDB-Staffelzuordnung nicht belegt, maengel.md 06.12.2026).

## Grenzen

- „Erschienen“ heißt hier: ein Termin vor heute in `events.json` (Folgen einzeln werden nicht gezählt); ein Termin aus einer Ankündigung ist kein Beleg (6630).
- Die Tabelle ist eine Einstufung nach Weg und Sperre, kein Beleg, dass ein Wert zu finden ist; die Stichprobe im PR zeigt, ob der Weg trägt.
- „Erschienen“ gilt auch für eine deutsche Erstausgabe vor heute (`deErstausgabe.von`; ein bloßes Jahr erst im Folgejahr), sonst fehlten Märchen- und Disc-Titel ohne Termin.
- Stichprobe 19.12.2026: 11 von 17 Titeln der Ausgabe trugen `handlung-de` und standen schon in der Auslassliste; mit der Ausblendung bleiben 7 Titel (5 folgenzahl-widerspruch, 2 studio), 11 verdeckt.
- Neue Mängelart: Eintrag in `LOESBAR` ergänzen, sonst fehlt sie in `--loesbar`. Test `tools/maengel.test.mjs`, Mutationen `tools/mutationen/maengel-loesbar.json`.
