<!-- Fortsetzung von „Nach der Prüfkette nur die erzeugten Bilder zurücksetzen, nicht ganz docs/ (19.09.2026)“ (Teil 2 von 2), Teil 1: nach-der-pruefkette-nur-die-erzeugten-bilder-zuruecksetzen.md -->
### Ein Ziel ist erst erledigt, wenn jede seiner offenen Staffeln gemeldet ist (22.09.2026)

Der Worker (`?stand=1`) strich ein Ziel, sobald unter seiner Adresse nach `pruefstand.erzeugtAm`
**irgendetwas** gemeldet war. Dr. STONE verschwand nach der Meldung von Staffel 1 aus der
Prüfliste, obwohl Staffel 2 offen war, und die Automatik fand den Titel nicht mehr. Seitdem schickt
`tools/pruefstand.mjs` je Netflix-Ziel die offenen Staffeln mit (`staffeln: [1, 2]`, nur bei
Listen in Netflix-Zählung, wo `nr` = die Staffel, die der Player meldet), und der Worker streicht
erst, wenn `pruefung.staffel` jede davon enthält. Ziele ohne Staffelangabe bleiben bei der Adresse.

**Und den Prüfstand nicht lokal neu erzeugen, solange der Briefkasten Unübernommenes hält.**
`tools/pruefstand.mjs` setzt `erzeugtAm` auf jetzt; der Worker zählt nur Meldungen danach. Am
22.09.2026 standen dadurch Haikyu!! und Dr. STONE S1 wieder als offen, obwohl beide im Briefkasten
lagen — bis zur nächsten Übernahme. Wer die Datei lokal braucht, committet sie erst nach dem Datenlauf.
