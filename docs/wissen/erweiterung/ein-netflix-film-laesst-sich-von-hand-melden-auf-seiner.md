## Ein Netflix-Film lässt sich von Hand melden — auf seiner Titelseite (22.11.2026)

- Anlass: Daniel an „One Piece Fan Letter“ (81947352): Die Prüfliste zeigt „Film — öffnen und melden“, von Hand ließ er sich nicht melden; „Alles durchgehen“ öffnete den Player ~5 s und ging weiter.
- Ursache: Im Player zeichnet die Erweiterung nichts (`knopfZeigen()`, Daniel 30.08.2026), und auf der Titelseite lieferte `beschriftung(spuren)` mit gelesenen Tonspuren immer `text: null` → Knopf „Nichts zu melden“, abgeblendet. Ein Film hat keine Folge, an der man den Durchlauf von Hand ansetzt.
- Klasse (Stand `offene-netflix.js`, 22.11.2026): 2 von 76 offenen Netflix-Titeln sind Einzelfilme (`staffeln` = 1 Eintrag mit `film: true`), beide betroffen; Mischformen (Film plus Staffeln) gibt es 0.
- Fix: `extension/netflix-film-knopf.js` (`akNetflixFilmKnopf`) — nach dem Anschauen bietet der Knopf auf der Titelseite desselben Films „Film melden — Deutsch gehört / kein Deutsch“; gleiche Kennung in Adresse und Stand ist Pflicht (fremde Tonspuren nie). Im Player bleibt das Bild frei. Test: `extension/netflix-film-von-hand.test.cjs` (rot an origin/main, grün mit Fix).
- Verworfen: Knopf im Player (nur bei `kamAusListe`) — legt etwas über das Bild und widerspricht der Regel vom 30.08.2026, ein Fall wäre trotzdem der einzige Player-Knopf.
