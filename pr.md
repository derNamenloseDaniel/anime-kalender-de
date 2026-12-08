<!-- titel: Patch Notes 08.12.: Texte -->
<!-- zweig: patchnotes/2026-12-08 -->
Täglicher Lauf des Patch-Notes-Autors für den 08.12.2026. Geprüft gegen main (Bestand 08.12. 22:23 UTC) und live (`meta.json` mit demselben Bestand, Bundle `index-Bt1oz7so.js`). Stempel 2026-12-06 → 2026-12-08. Nicht mergen, die Hauptsitzung prüft.

**Ersetzt PR 6290, 6290 schließen.** Der Vortagslauf ist noch offen; sein Commit ist hier per Cherry-Pick enthalten (erster Commit dieses Zweigs), damit nicht zwei PRs denselben Stempel heben.

## Geänderte Einträge vom 08.12. (vorher → nachher)

- `data/patchnotes/prime-seite-zwei-eintraege-hinweis.yaml`: Text „Hinweis bei geteilten Prime-Seiten jetzt vollständig“ → „Hinweis am Prime-Link: Seite deckt zwei Einträge ab“, Untertitel „Etwa „There’s No Freaking Way I’ll Be Your Lover! Unless…““ → „Bei „There’s No Freaking Way I’ll Be Your Lover! Unless…““. Der alte Text sagte nicht, was der Hinweis dem Besucher mitteilt, und „Etwa“ ließ weitere Fälle vermuten; PR 6317 nennt genau dieses eine Titelpaar. „Einträge“ ist das Wort des Hinweises auf der Seite („Führt zu 2 unserer Einträge. …“). Main und live: beide Titel (184591 und der Eintrag „Episoden 13-17“) tragen in `titles.json` am Prime-Weg `sharedWith: 2`.
- `data/patchnotes/verpasst-goldrand-und-live.yaml`: Text und Untertitel unverändert („„Verpasst?“ markiert Neues der letzten 24 Stunden golden“ / „Neue Folgen erscheinen dort ohne Neuladen“), neu `highlight: true`. Einziger Höhepunkt des Tages: Design, das man sofort sieht, vor einem Hinweis an einem Titelpaar. Live: der Text „Neu in den letzten 24 Stunden:“ steht im ausgelieferten Sprachpaket (`i18n-spaet-DE6jHaFe.js`). Den Rand selbst habe ich live nicht angesehen.
- `data/patchnotes/_ueberarbeitet-bis.txt`: 2026-12-07 → 2026-12-08 (gegen main: 2026-12-06 → 2026-12-08).

## Aus dem Vortagslauf übernommen (Commit aus PR 6290, unverändert)

- `data/patchnotes/verpasst-reiter.yaml`: Untertitel „Erschienene Folgen, Kinofilme und TV-Termine deiner Favoriten auf einen Blick“ → „Neuer Reiter: erschienene Folgen, Kinofilme und TV-Termine deiner Favoriten“.
- `data/patchnotes/verpasst-link-mit-eigener-vorschau.yaml`: Untertitel „Adresse anime-kalender.de/verpasst/ statt der Startseite“ → „Vorher erschien beim Teilen die Startseite; neue Adresse: anime-kalender.de/verpasst/“.
- `data/patchnotes/jojo-steel-ball-run-etappen-4-bis-6-im-kalender.yaml`: Text „JoJo Steel Ball Run 4–6 mit Teaser“ → „JoJo Steel Ball Run 4–6: Teaser und Handlung“.
- `data/patchnotes/vorrat/jojo-steel-ball-run-etappen-4-bis-6-handlung.yaml`: gelöscht, im Eintrag darüber aufgegangen. Wortlaut des Vorrats: „JoJo Steel Ball Run: Etappen 4–6 mit Handlung“ / „Bisher stand dort die Handlung der Etappen 2 und 3“. Wortlaut des Tageseintrags vorher: „JoJo Steel Ball Run 4–6 mit Teaser“ / „Netflix-Start am 25.06.2027, deutsche Fassung noch offen“. Begründung und Belege stehen in PR 6290; die Live-Behauptungen dieses Commits habe ich heute nicht neu geprüft.

## Vorrat (auf main 3, mit diesem PR 2)

- bleibt: `tv-folgennummern-aus-adn` (seit 04.12.). Probe nicht erfüllt: `public/data/releases.json` enthält weder „Götterbote“ noch „Halbzeit für die Bats“.
- bleibt: `deutsche-sprachausgabe-erkannt` (seit 03.12.). Probe wie am Vortag nicht nachmessbar: in `data/proposals/anime2you.json` (377 Meldungen) fand meine Suche eine Meldung mit dem Sprachmuster, sie trägt `dub: ja`; die fünf Meldungen vom 01.12. aus der Probe fand ich nicht.

## Merges des Tages (24 PRs seit 07.12. 23:59 Berlin)

- 6279, 6317: bringen ihren Eintrag mit.
- 6288, 6313, 6316, 6281, 6282, 6283: zu Recht keiner. Alle sechs ändern nur Sammler, Bau-Prüfungen oder das Mängelregister; keiner berührt `web/src/`, `shared/`, `data/` oder `public/data/` (Pfade je Merge-Commit gelesen), und die PR-Texte nennen keine geänderte Anzeige.
- 6285: zu Recht keiner, weil nur ein Kommentar.
- übrige 15 (Tests, Doku, Zugbetrieb, Messwerkzeuge): zu Recht keiner, keiner berührt die vier Ordner oben.
- Sammelläufe: `public/data/releases.json` hat gegenüber dem Stand von gestern 23:07 UTC keinen Termin mehr und keinen weniger (nach `id` verglichen). Geänderte Felder bestehender Termine habe ich nicht verglichen.

## Befunde

- Der Skill `menschlich-schreiben` liegt weiter nicht im Repo; gelesen wurden `patchnotes-autor` und `kurze-texte-fuer-nutzer`.
- Der Hinweis am Prime-Link erscheint als Zusatztext der Zeile (`title`), nicht als sichtbare Zeile. Am Handy ohne Zeiger dürfte er nicht erreichbar sein; nicht nachgemessen.

## Geprüft

Neun `pipeline/check-patchnotes*.ts` Exit 0, `npx tsc --noEmit -p .` Exit 0, `pipeline/patchnotes-vorrat.ts liste`: 2 im Vorrat, 0 länger als 7 Tage. `check:vor-commit` nicht gefahren, die PR-Kette fährt ihn.
