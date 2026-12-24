## Ein zitierter Artikel ist keine Messung: nurArtikel, artikel@ (24.12.2026, Heidi)

Die Anime2You-Automatik schreibt Handbelege („Aussage des Artikels; Seite des Anbieters nicht geprüft“). Der Bau gab ihnen `hand@<Datum>`, das Panel sagte „Von Hand geprüft“, und alle Prüfungen zählten sie als Messung.

- **Feld statt Notizmuster:** `nurArtikel: true` in `data/dub-confirmed.yaml`. `belegZeilen` (`synchro-beleg-auswahl.ts`) setzt es, `dubChecksAusTerminen` ebenso. Leser fragen das Feld, nie die Notiz: Ein Muster bräche bei der nächsten Umformulierung, und jede der rund zehn Lesestellen hätte ihr eigenes.
- **Verschmelzen:** Eine Zeile derselben Seite mit gelesenem Ja hebt das Feld auf, ebenso ein jüngeres Nein (`verschmelze`).
- **Am Weg:** `artikel@<Eintragstag>`, schwächer als jede gelesene Angabe. `dub: true` bleibt.
- **Keine Messung mehr für:** DD-58, `sagtEtwasZumTon` (Prüflisten Prime und Netflix), `gemessenAm` (Verdacht, Wiedervorlage), ungemessene Folgen, Rückkehr, Netflix-Filmlesung, `faellig-bestaetigung.ts` und `anbieter-stand.ts` (ein Artikel bestätigt keine Meldung eines Magazins).
- **Zählt weiter für:** das Ja selbst, „spätestens seit“, den Riegel der Automatik.
- **Wächter:** `check:handbelege` warnt, wo Feld und Notiz auseinandergehen (`pipeline/lib/nur-artikel.ts`).
