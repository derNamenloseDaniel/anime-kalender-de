<!-- Fortsetzung von „Poster-Gestaltung: Kalender, Kopfleiste, Navigation (26.09.2026)“ (Teil 2 von 3), Teil 1: poster-gestaltung-kalender-kopfleiste-navigation-26-09-2026.md -->
- **Navigation: Kalender (Woche ⇄ Monat) · Datenbank · News.** Agenda, Favoriten und „Wo sehen?“
  sind entfallen: die Woche ist schon eine Tagesliste, „Nur Favoriten“ und die Anbieter-Chips im
  Filter beantworten die beiden anderen. Alte Adressen (`#/agenda`, `#/favoriten`, `#/wo`) leiten in
  `lib/router.ts` weiter und werden in der Leiste umgeschrieben (`ALTE_ANSICHTEN`); Push-Nachrichten
  führen seitdem auf `#/woche?fav=1`.
- **Umzüge:** „gesehen bis Folge N“ steht im Detail-Panel eines Favoriten (`detail/fortschritt.tsx`,
  unter dem Antwortkasten). „N neu“ steht nur an der Kachel der neuesten **erschienenen** Folge
  (`neuesteErschienen()`, ohne Fernsehen, das eigene Nummern zählt; Zusicherung „Neu: …“). Der
  Push-Schalter sitzt im Abo-Menü, das Nachführen der Favoriten beim
  Push-Dienst in `App` (`usePushNachfuehren`, vorher nur bei geöffneter Favoriten-Ansicht).
- **Kopfleiste** klebt oben: Logo (das Favicon-Symbol), Suche (gilt für Kalender und Datenbank,
  von anderen Seiten führt sie in die Datenbank), Hell/Dunkel (ab md),
  Burger-Menü (Kalender-Abo, Newsletter, Push, App, Einstellungen; seit 27.10.2026 statt Glocke und
  Zahnrad). Auf dem Handy unter dem Logo Kalender · Datenbank · News · Saison · Entdecken; Hell/Dunkel
  im Einstellungsdialog, sonst passte der Name nicht in die Kopfleiste.
- **Woche:** je Tag eine Zeile — Tag, Cover-Raster (`repeat(auto-fill, minmax(128px, 1fr))`, auf
  dem Handy genau zwei Spalten, immer in Zeitreihenfolge — `grid-flow-dense` würfelte sie durcheinander,
  eine Lücke vor einer breiten Kachel wird hingenommen), darunter **„Im Handel“** als kompakte Liste
  (Titel + „DVD / Blu-ray“), rechts „Im Fernsehen“. **Disc-Termine sind seit dem 30.09.2026 kein
  Poster im Raster mehr** (Daniels Wahl nach zwei Prototypen): Sie sind zu viele und zu wenig
  interessant, und als Liste kämpfen sie nicht mit dem Fernseh-Kasten um Platz. Der TV-Kasten füllt
  die Zeilenhöhe (`h-full` im absolut positionierten Rahmen) und scrollt darin; wächst die
  Mittelspalte durch den Disc-Kasten, wächst er mit. Ein Klick auf einen Titel öffnet das Panel mit
  dem Stream/Disc-Umschalter auf **„Disc"** (`detail/disc-start.ts`, 30.09.2026; Datei seit 05.10.2026 gelöscht, Commit `3526929247` „Stufe 1d“, laut Commit-Text merken sich Disc-Klicks seither `disc=1` in der Adresse; im heutigen `web/src` ohne Treffer auf `disc=1`, der Ersatzweg ist ungeklärt); der Umschalter
  selbst liegt in `detail/umschalter.tsx`. Bilder: `docs/woche-im-handel*.png`.
- **Staffelstart und Staffelfinale** nehmen zwei Spalten ein, das Cover füllt die Breite, der Text
  steht wie bei jeder Kachel darunter (Daniel: kein geteiltes Cover/Text). `istStaffelfinale()`:
  wöchentlich, nicht TV, nicht `available-from`, `episode === episodeCount`, kein
  `episodeCountAssumed`. Zusicherungen: `check:logic`, „Staffelstart: …“, „Staffelfinale: …“.
  **Nur mit belegtem Ende (26.10.2026):** Zusätzlich braucht das Release `schedule.episodeCount` (ohne sie zählt `expandEvents` „Folge 1/1“; The Ramparts of Ice Staffel 2 stand so als Start und Finale), und eine Sichtung (`tvLetzteSichtung`) endet nur mit `lastEpisodeDate`. Anlass: Beyblade X Staffel 3 bei RTL+ stand als „Folge 122/122, Staffelfinale“; 122 war die letzte gesehene deutsche Folge, japanisch gibt es 128. `rtlplusWochentermine` setzt die Zahl jetzt als `episodeCountAssumed`. Wächter: `check-finale-bestand.ts` (`check:bestand`, Regel in `lib/finale-wache.ts`) ist rot mit Titel-Marke bei einem Finale ohne Folgenzahl oder aus einer Sichtung (das darf die Regel nie erzeugen) und gibt nur eine Zeile „⚠ WARNUNG“ aus, wenn japanisch mehr Folgen erschienen sind (`folgen/zaehlung.json`, erste Zahl) als das Release endet: Das kann ein echtes Teilfinale sein (Disney+ liefert Naruto in Paketen); freigegeben wird mit `lastEpisodeDate` am Release. Klasse am 26.10.2026: 2 von 211 Finale-Terminen (Beyblade X, Ramparts of Ice), 0 sonst (die anderen 209 enden bei oder nach der japanischen Zählung und dem Werk, Skript im PR). Die 22 stammt nicht aus PR 2133, sondern aus dem RTL+-Erzeuger vom 19.09.2026 (letzte gesehene Nummer minus erste plus 1); PR 2133 betrifft die Folgenbereiche eines Wegs und berührt weder Zahl noch Finale. Kein Wächter fragte vorher, ob eine Zahl ein Ende belegt, und der Finale-Test lief nur mit Fixtures ohne `schedule.episodeCount`. Offen: Die Kachel zeigt weiter „Folge 122/≈122“, weil `Marken.tsx` die Annahme als „≈“ ausgibt.
